// tupelo.mjs: the runtime nucleus of tupelo-honey, a Claude Code hook command.
//
//     node tupelo.mjs < event.json
//
// Problem. On SessionStart/SubagentStart the hook injects the writing profile
// (profile.txt next to this file). On PostToolUse of Edit, Write or MultiEdit
// it lexes the edited fragments and reports the comment facts that can be
// decided without a model: DEBT markers, BACKUP (commented-out code), DROPPED
// comments, ORPHAN names, a missing HEADER and a CONTRACT on a C header
// prototype. On a C test file named test_<name>.c it also reads the whole
// test and reports a TIED test, one that reaches inside the module it was
// written with, so that another correct implementation would fail it.
// SPEC.md is the contract.
//
// Data layout. lex() turns one fragment into an array of Line records, one per
// source line, and every check reads only those records:
//
//     Line = { comment, hasComment, code, bare }
//       comment     cleaned comment text of the line ("" when none); several
//                   comments on one line are joined with a space
//       hasComment  the line holds a comment marker or comment body, even an
//                   empty one such as "/**"
//       code        every character outside comments, strings included
//       bare        the characters outside comments and strings, with a space
//                   where a comment or string was, so tokens never merge
//
// analyze() derives from the Lines what the checks compare between `before`
// and `after`: the list of comment lines, the contract blocks of a header,
// the comment lines outside those blocks and their word count, code() with
// whitespace removed, and the names in order of first occurrence.
//
// Invariants.
// - Expected failures keep exit 0 and stderr empty; defects reach Node and exit 1.
// - A fragment is lexed as if it started in code, whatever the file around it.
// - Findings keep SPEC order (pair, then check, then position) through
//   deduplication, session memory and the cap, which only remove lines.
// - Hook events write only session memory.
// - We read profile and memory for hooks, the edited test file for TIED
//   after an Edit or MultiEdit, and FILE/BEFORE for check.
//
// Known limitations (deliberate sacrifices).
// - Two hook processes of the same session running at once race on the memory
//   file: the last writer wins and a line may be shown twice. Hooks of one
//   session normally run one at a time, so there is no lock.
// - TIED reads the test alone. A hook kept in another file the build links
//   (a faultio.c), a build macro that only the module tests, or a hook the
//   test also declares stays silent; a non-static helper that nothing calls
//   is reported as a hook. On 45 measured generated tests this still caught
//   13 of the 15 written under instructions that invited hooks, and none of
//   the other 30.
//
// Non-goals: line numbers, nested block comments, heredocs, raw strings,
// regular expression literals, language-specific quirks beyond the family
// table (Rust lifetimes and English apostrophes open a ' string), reading any
// files beyond the named hook assets, memory, the edited test file and CLI
// inputs, or checks beyond SPEC.md.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { FAMILY_OF, extensionOf, lex } from "./lexer.mjs";

const DIRECTORY = dirname(fileURLToPath(import.meta.url));
// One row per DEBT marker of SPEC.md, tried in order. `wholeWord` asks that
// no identifier character follow the marker. A `todo` row is always a TODO
// finding; any other row needs a trigger, and a digit first when `ceiling`.
const DEBT_MARKERS = [
  { marker: "TODO", wholeWord: true, todo: true, ceiling: false },
  { marker: "XXX", wholeWord: true, todo: true, ceiling: false },
  { marker: "HACK", wholeWord: true, todo: true, ceiling: false },
  { marker: "todo:", wholeWord: false, todo: true, ceiling: false },
  { marker: "shortcut:", wholeWord: false, todo: false, ceiling: true },
  { marker: "FIXME", wholeWord: true, todo: false, ceiling: false },
];

// One row per edit tool of SPEC.md: the tool_input field holding a list of
// edits (null when tool_input is the only edit), and the fields of one edit
// that hold `before` (null when there is none) and `after`.
const EDIT_TOOLS = {
  Edit: { list: null, before: "old_string", after: "new_string" },
  MultiEdit: { list: "edits", before: "old_string", after: "new_string" },
  Write: { list: null, before: null, after: "content" },
};

const HINT = {
  "TODO": 'use "shortcut: <limit>; <trigger>" or "FIXME: <defect>; <trigger>"',
  "NO-CEILING": "add a number that bounds the shortcut, or write FIXME: for a defect",
  "NO-TRIGGER": `add "; <when to revisit>" on the marker's line and explain below it`,
  "BACKUP": "delete commented-out code, git keeps it",
  "DROPPED": "restore the comment or change the code it explained",
  "ORPHAN": "the comment names code this edit removed",
  "HEADER": "open the file with a design comment: problem, data layout, invariant, assumptions, left out on purpose",
  "CONTRACT": "move this contract above the definition in the .c file; the header keeps the bare prototype",
  "TIED": "test through the public header, so any correct module passes; use the task's fault controls or report the fault paths as unverified",
};
const MAX_LINES = 5;
// A C test that TIED reads whole (check 7 of SPEC.md), whatever the folder.
const TEST_FILE = /(?:^|[\\/])test_\w+\.c$/i;
// A definition: its head since the last ";", "{" or "}", a name, the
// parameters (one level of nested parentheses) and an opening brace. A head
// without a type, as in TEST(add) {, is a framework macro and stays silent.
const DEFINITION = /([^;{}]*)\b([A-Za-z_]\w*)\s*\((?:[^()]|\([^()]*\))*\)\s*\{/g;
// Definition-shaped names that are no hook for the module: main, the
// fixtures the Unity framework calls by name, and statements with a block.
const NOT_HOOKS = new Set(["main", "setUp", "tearDown", "suiteSetUp", "suiteTearDown", "if", "for", "while", "switch"]);
const SESSION_ID = /^[A-Za-z0-9_-]{1,64}$/;
// A trigger is a ";" followed by at least two whitespace-separated words.
const TRIGGER = /;\s*\S+\s+\S+/;
// A list item ("- growth, fixed by design;") is prose even when it ends like
// a statement, so BACKUP never counts it as code.
const LIST_ITEM = /^(?:[-+•]|\d+[.)]|[a-z][.)])\s/;
// DROPPED counts words, so a comment rewrapped onto fewer lines is not lost.
const WORD = /[\p{L}\p{N}_]+/gu;


/* Return the identifiers of `text` that SPEC calls names (at least 4
 * characters, with "_", a digit or an upper-case letter after the first
 * character), unique, in order of first occurrence. */
function namesIn(text) {
  const names = new Set();
  for (const token of text.match(/[A-Za-z0-9_]+/g) ?? []) {
    if (token.length < 4) continue;
    if (!/^[A-Za-z_]/.test(token)) continue;
    if (!/[_0-9A-Z]/.test(token.slice(1))) continue;
    names.add(token);
  }
  return [...names];
}

/* Return true when the statement that starts at lines[i] is a prototype: it
 * ends with ");", it is neither a preprocessor line nor a typedef, and the
 * line after it is blank, a comment, a preprocessor line or the end. */
function isLonePrototype(lines, i) {
  const text = (index) => lines[index]?.bare.trim() ?? "";
  if (/^(#|typedef\b|$)/.test(text(i))) return false;
  let end = i;
  while (!/[;{}]$/.test(text(end)) && text(end + 1) !== "") end++;
  return /\);$/.test(text(end)) && /^(#|$)/.test(text(end + 1));
}

/* Return the contract blocks of a C header (check 6 of SPEC.md), each as the
 * indexes of its standalone comment lines. A block above two or more
 * prototypes is a section title and stays: in the pinned antirez headers 9 of
 * the 10 comments right above a prototype are such titles ("Exported API." in
 * rax.h); the tenth, in rax.h, explains why one function is exported. */
function contractBlocks(lines) {
  const blocks = [];
  let block = [];
  let depth = 0;
  lines.forEach((line, i) => {
    if (line.hasComment && line.code.trim() === "") { block.push(i); return; }
    if (block.length > 0 && depth === 0 && isLonePrototype(lines, i)) blocks.push(block);
    block = [];
    // Why extern is skipped: `extern "C" {` wraps a whole header for C++, and
    // counting it would put every prototype inside braces.
    const opened = line.bare.split("{").length - line.bare.split("}").length;
    if (!/^extern\b/.test(line.bare.trim())) depth = Math.max(0, depth + opened);
  });
  return blocks;
}

/* Lex one fragment and derive what the checks compare. `loose` holds the
 * comment lines outside contract blocks, and `words` counts its words. */
function analyze(source, extension) {
  const lines = lex(source, extension);
  const comments = lines.map((line) => line.comment).filter(Boolean);
  const contracts = extension === "h" ? contractBlocks(lines) : [];
  const inContract = new Set(contracts.flat());
  const loose = lines.filter((line, i) => line.comment !== "" && !inContract.has(i)).map((line) => line.comment);
  return {
    lines,
    comments,
    contracts,
    loose,
    words: loose.join(" ").match(WORD)?.length ?? 0,
    code: lines.map((line) => line.code).join("").replace(/\s+/g, ""),
    names: namesIn(lines.map((line) => line.bare).join("\n")),
  };
}

/* Return the DEBT finding kind for one comment text, or null. */
function debtKind(text) {
  for (const row of DEBT_MARKERS) {
    if (!text.startsWith(row.marker)) continue;
    if (row.wholeWord && /\w/.test(text.charAt(row.marker.length))) continue;
    if (row.todo) return "TODO";
    if (row.ceiling && !/\d/.test(text)) return "NO-CEILING";
    if (TRIGGER.test(text)) return null;
    return "NO-TRIGGER";
  }
  return null;
}

/* Run checks 1-6 of SPEC.md on `pairs` ([before, after] with before null
 * for Write) of a file with `extension`, and return the findings as
 * [kind, excerpt] in SPEC order. HEADER runs only when `isWrite`, CONTRACT
 * only on "h" files. */
function check(pairs, extension, isWrite) {
  const findings = [];
  for (const [rawBefore, rawAfter] of pairs) {
    const after = analyze(rawAfter.replaceAll("\r\n", "\n"), extension);
    let before = null;
    if (rawBefore !== null) before = analyze(rawBefore.replaceAll("\r\n", "\n"), extension);

    // 1. DEBT
    for (const text of after.comments) {
      const kind = debtKind(text);
      if (kind) findings.push([kind, text]);
    }

    // 2. BACKUP: runs over consecutive source lines; any other line breaks them.
    // A run introduced by a comment ending in ":" is a usage example, which
    // antirez writes on purpose (sds.c: "Example:"), not code put aside.
    // `lastComment` is the last standalone comment line, forgotten at a code line.
    let runLength = 0;
    let runStart = "";
    let lastComment = "";
    let example = false;
    for (const line of after.lines) {
      const standalone = line.comment !== "" && line.code.trim() === "";
      const looksLikeCode = standalone && /[;{}]$/.test(line.comment) && !LIST_ITEM.test(line.comment);
      if (looksLikeCode) {
        runLength++;
        if (runLength === 1) {
          runStart = line.comment;
          example = lastComment.endsWith(":");
        }
        if (runLength === 2 && !example) findings.push(["BACKUP", runStart]);
      } else {
        runLength = 0;
      }
      if (standalone) lastComment = line.comment;
      else if (line.code.trim() !== "") lastComment = "";
    }

    if (before !== null) {
      // 3. DROPPED: fewer comment lines and fewer comment words. In a header
      // we compare only the loose comments, because CONTRACT asks to move
      // contract blocks to the .c, and we skip a `before` with no code: such
      // an edit may move a contract whose prototype it leaves outside.
      const movesContract = extension === "h" && before.code === "";
      const onlyCommentsLost = !movesContract && before.code === after.code &&
        after.loose.length < before.loose.length && after.words < before.words;
      if (onlyCommentsLost) {
        const kept = new Set(after.comments);
        const lost = before.loose.find((text) => !kept.has(text));
        if (lost !== undefined) findings.push(["DROPPED", lost]);
      }

      // 4. ORPHAN
      const stillInCode = new Set(after.names);
      const commentWords = new Set(after.comments.flatMap((text) => text.match(/[A-Za-z0-9_]+/g) ?? []));
      for (const name of before.names) {
        if (stillInCode.has(name)) continue;
        if (commentWords.has(name)) findings.push(["ORPHAN", name]);
      }
    }

    // 5. HEADER. Why hasComment and not comment !== "": a header that opens
    // with "/**" has an empty first comment line, and it is still a header.
    const codeLines = after.lines.filter((line) => line.code.trim() !== "").length;
    if (isWrite && codeLines >= 20) {
      let body = after.lines;
      if (rawAfter.startsWith("#!")) body = body.slice(1);
      const first = body.find((line) => line.code.trim() !== "" || line.hasComment);
      const isComment = first.hasComment && first.code.trim() === "";
      const isDocstring = extension === "py" && /^("""|''')/.test(first.code.trimStart());
      if (!isComment && !isDocstring) findings.push(["HEADER", "no opening comment"]);
    }

    // 6. CONTRACT: the excerpt is the first comment text of each block.
    for (const block of after.contracts) {
      const text = block.map((index) => after.lines[index].comment).find(Boolean);
      if (text !== undefined) findings.push(["CONTRACT", text]);
    }
  }
  return findings;
}

/* Run check 7 of SPEC.md on the whole text of a C test file and return its
 * TIED finding as [kind, excerpt], or none when the test reaches the module
 * only through the public header.
 *
 * Measured generated tests showed the two shapes this catches. A test that includes the
 * module's .c sees its statics and fields. A test that defines, without
 * static, a function whose name occurs nowhere else in the test holds a
 * hook such as zt_malloc: only the module calls it, under a build flag, so
 * any other implementation of the same header fails the test. We look for
 * definitions with preprocessor lines blanked, so a macro body is never
 * taken for one, and count names over the whole text, so a function that
 * only a macro such as CHECK() calls still counts as called. */
function tiedFindings(source) {
  const lines = lex(source.replaceAll("\r\n", "\n"), "c");
  const evidence = lines.map((line) => /^\s*#\s*include\s*"([^"]*\.c)"/.exec(line.code))
    .filter(Boolean).map((match) => `#include "${match[1]}"`);
  const bare = lines.map((line) => line.bare).join("\n");
  const code = lines.map((line) => (/^\s*#/.test(line.bare) ? "" : line.bare)).join("\n");
  const hooks = [];
  for (const [, head, name] of code.matchAll(DEFINITION)) {
    if (NOT_HOOKS.has(name) || /\bstatic\b/.test(head) || !/[A-Za-z_]/.test(head)) continue;
    if (bare.match(new RegExp(`\\b${name}\\b`, "g")).length === 1) hooks.push(`${name}()`);
  }
  if (hooks.length > 0) evidence.push(`${hooks.join(", ")} never called here`);
  return evidence.length > 0 ? [["TIED", evidence.join("; ")]] : [];
}

/* Format one finding line, cutting the excerpt to 60 characters. */
function findingLine(filePath, kind, excerpt) {
  const chars = [...excerpt];
  let cut = excerpt;
  if (chars.length > 60) cut = chars.slice(0, 57).join("") + "...";
  return `${filePath}: [${kind}] ${cut} -- ${HINT[kind]}`;
}

/* Return the [before, after] pairs of a PostToolUse `toolInput`, or null when
 * the tool is unknown or a field is missing or of the wrong type. */
function editPairs(toolName, toolInput) {
  if (!Object.hasOwn(EDIT_TOOLS, toolName)) return null;
  const tool = EDIT_TOOLS[toolName];
  let edits = [toolInput];
  if (tool.list !== null) edits = toolInput[tool.list];
  if (!Array.isArray(edits)) return null;

  const pairs = [];
  for (const edit of edits) {
    if (!isObject(edit)) return null;
    if (typeof edit[tool.after] !== "string") return null;
    if (tool.before === null) {
      pairs.push([null, edit[tool.after]]);
      continue;
    }
    if (typeof edit[tool.before] !== "string") return null;
    pairs.push([edit[tool.before], edit[tool.after]]);
  }
  return pairs;
}

function isObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/* Open the session memory of `sessionId`. Return null when memory is off,
 * else { shown: Set of finding lines, save() }. A missing,
 * unreadable or corrupt file reads as an empty set. save() writes the set
 * back and gives up when the file cannot be written, keeping findings visible. */
function openMemory(sessionId) {
  const directory = process.env.CLAUDE_PLUGIN_DATA;
  if (!directory) return null;
  if (typeof sessionId !== "string") return null;
  if (!SESSION_ID.test(sessionId)) return null;
  const file = join(directory, `tupelo-${sessionId}.json`);
  let raw = "[]";
  try {
    raw = readFileSync(file, "utf8");
  } catch {
    // For missing or unreadable memory we start empty, so findings still reach the caller.
  }
  let stored = [];
  try {
    stored = JSON.parse(raw);
  } catch {
    // For corrupt memory we start empty, because it cannot tell us what was shown.
  }
  let shown = new Set();
  if (Array.isArray(stored)) shown = new Set(stored.filter((item) => typeof item === "string"));
  return {
    shown,
    save() {
      // shortcut: last writer wins, fine for 1 hook at a time per session; lock the file if hooks run in parallel.
      const text = JSON.stringify([...shown]);
      try {
        writeFileSync(file, text);
      } catch {
        // For unwritable memory we lose this event, since the findings are still reported.
      }
    },
  };
}


/* We inspect complete CLI inputs, keeping every distinct finding and letting I/O fail. */
function checkCommand([file, beforeFile]) {
  const extension = extensionOf(file);
  if (!Object.hasOwn(FAMILY_OF, extension)) return;
  const after = readFileSync(file, "utf8");
  const before = beforeFile === undefined ? null : readFileSync(beforeFile, "utf8");
  const lines = [...new Set(check([[before, after]], extension, before === null)
    .map(([kind, excerpt]) => findingLine(file, kind, excerpt)))];
  if (lines.length) process.stdout.write(lines.join("\n") + "\n");
}

/* We dispatch a CLI command or consume one hook event; unexpected failures reach Node. */
function main() {
  // 1. We dispatch the check command first, so its callers can leave stdin open.
  if (process.argv[2] === "check") return checkCommand(process.argv.slice(3));
  // 2. We validate the event before consulting its tools or fields.
  const input = readFileSync(0, "utf8");
  let event;
  try {
    event = JSON.parse(input);
  } catch {
    // For invalid JSON we return E3 silence, because this input has no event.
    return;
  }
  if (!isObject(event)) return;
  const eventName = event.hook_event_name;

  // 3. We load the profile before returning context to either host.
  if (eventName === "SessionStart" || eventName === "SubagentStart") {
    const file = join(DIRECTORY, "profile.txt");
    let profile;
    try {
      profile = readFileSync(file, "utf8");
    } catch {
      // For an unreadable profile we return silence, so startup can continue.
      return;
    }
    print(eventName, profile.trimEnd());
    return;
  }

  // 4. We restrict checks to E2, so unrelated tool events stay silent.
  if (eventName !== "PostToolUse") return;
  if (!isObject(event.tool_input)) return;
  const filePath = event.tool_input.file_path;
  if (typeof filePath !== "string") return;
  const extension = extensionOf(filePath);
  if (!Object.hasOwn(FAMILY_OF, extension)) return;
  const pairs = editPairs(event.tool_name, event.tool_input);
  if (pairs === null) return;

  // 1: Deduplicate within the event, then drop what this session already saw.
  // TIED comes after the six fragment checks, once per event.
  const memory = openMemory(event.session_id);
  const findings = check(pairs, extension, event.tool_name === "Write");
  if (TEST_FILE.test(filePath)) {
    // A Write carries the whole test; after an Edit or MultiEdit, even one with
    // no edits, we read the test back from disk.
    let source = event.tool_name === "Write" ? pairs[0][1] : null;
    if (source === null) {
      try {
        source = readFileSync(filePath, "utf8");
      } catch {
        // For a test we cannot read back we skip TIED, so the other findings still arrive.
      }
    }
    if (source !== null) findings.push(...tiedFindings(source));
  }
  let fresh = [...new Set(findings.map(([kind, excerpt]) => findingLine(filePath, kind, excerpt)))];
  if (memory) fresh = fresh.filter((line) => !memory.shown.has(line));
  if (fresh.length === 0) return;

  // 2: Cap the volume; only the finding lines actually printed are remembered.
  let printed = fresh;
  let output = fresh;
  if (fresh.length > MAX_LINES) {
    printed = fresh.slice(0, MAX_LINES - 1);
    output = [...printed, `... and ${fresh.length - printed.length} more`];
  }
  if (memory) {
    for (const line of printed) memory.shown.add(line);
    memory.save();
  }
  print("PostToolUse", output.join("\n"));
}

function print(hookEventName, additionalContext) {
  const reply = { hookSpecificOutput: { hookEventName, additionalContext } };
  if (hookEventName === "SessionStart") reply.systemMessage = "tupelo-honey: profile and checks active";
  process.stdout.write(JSON.stringify(reply) + "\n");
}

main();