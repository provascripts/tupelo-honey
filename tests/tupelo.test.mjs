// Own tests of tupelo.mjs, beside the acceptance suite:
//
//     node --test tupelo.test.mjs
//
// 1. The lexer against a reference: a generator assembles random fragments
//    from pieces whose classification it knows (code, closed strings, line
//    and block comments, multi-line strings), so the expected Line records
//    are built alongside the source text and need no second lexer.
// 2. Fault injection on the session memory: corrupt, unreadable and
//    unwritable state must still report findings, print nothing on stderr
//    and exit 0.
// 3. Robustness: generated garbage on stdin, and the dedupe/cap/memory rules
//    against a plain list-based model over several runs of one session.
// 4. CONTRACT against a header generator that knows which comment blocks
//    are contracts.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { lex } from "../hooks/lexer.mjs";

const testConfig = mkdtempSync(join(tmpdir(), "tupelo-test-config-"));
after(() => rmSync(testConfig, { recursive: true, force: true }));
const TUPELO = process.env.TUPELO || fileURLToPath(new URL("../hooks/tupelo.mjs", import.meta.url));

/* Run tupelo.mjs on `input` (object or raw string) with `env` added, assert
 * the process contract (exit 0, empty stderr, at most one JSON line) and
 * return the finding lines it printed. */
function lines(input, env = {}) {
  const result = spawnSync(process.execPath, [TUPELO], {
    input: typeof input === "string" ? input : JSON.stringify(input),
    encoding: "utf8",
    env: { ...process.env, CLAUDE_PLUGIN_DATA: "", CLAUDE_CONFIG_DIR: testConfig, ...env },
  });
  assert.equal(result.status, 0, "exit code");
  assert.equal(result.stderr, "", "stderr");
  if (result.stdout === "") return [];
  assert.match(result.stdout, /^[^\n]+\n$/, "one line of output");
  return JSON.parse(result.stdout).hookSpecificOutput.additionalContext.split("\n");
}

const write = (file_path, content, session_id = "s1") =>
  ({ hook_event_name: "PostToolUse", tool_name: "Write", session_id, tool_input: { file_path, content } });
const TODO_LINE = 'a.c: [TODO] TODO x -- use "shortcut: <limit>; <trigger>" or "FIXME: <defect>; <trigger>"';

/* Deterministic PRNG (mulberry32), so a failing seed can be replayed. */
function random(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.int = (n) => Math.floor(next() * n);
  next.pick = (list) => list[next.int(list.length)];
  return next;
}

// Code tokens hold no comment marker and no quote of any family.
const CODE_TOKENS = ["foo", "bar_1", "Baz9", "x", " ", "=", "(", ")", ";", "{", "}", "+", "1", "."];
// Comment words start with a letter (so cleaning keeps them whole), hold the
// other families' markers and quotes, and never contain a block closer.
const WORDS = ["alpha", "b'c", 'q"r', "x//y", "m#n", "a--b", "tick`", "p*q", "end;", "u/*v"];
const COMMENT_PREFIXES = ["", " ", "  ", " * ", "**"];

/* Generate one fragment for `extension` and return { source, expected },
 * where expected[i] is { comment, hasComment, code } of source line i. */
function generate(r, extension) {
  const family = ["py", "sh"].includes(extension) ? "hash" : ["sql", "lua"].includes(extension) ? "dash" : "slash";
  const marker = { slash: "//", hash: "#", dash: "--" }[family];
  const quotes = family === "slash" ? ['"', "'", "`"] : ['"', "'"];
  const multilineQuotes = extension === "py" ? ['"""', "'''"] : family === "slash" ? ["`"] : [];
  const expected = [];
  let current = { source: "", code: "", comments: [] };

  const code = (text) => { current.source += text; current.code += text; };
  const comment = (text, words) => { current.source += text; current.comments.push(words); };
  const newline = () => { expected.push(current); current = { source: "", code: "", comments: [] }; };
  const words = () => Array.from({ length: 1 + r.int(3) }, () => r.pick(WORDS)).join(" ");
  // A string body: escapes of every kind, markers, and the quotes that do not
  // close this string. Never a newline, never an unescaped closer.
  const body = (quote) => {
    const pool = ["a", " ", "#", "//", "--", "/*", "*/", "\\\\", "\\n", "\\" + quote[0],
      ...quotes.filter((other) => other !== quote[0])];
    return Array.from({ length: r.int(5) }, () => r.pick(pool)).join("");
  };

  for (let lineCount = 1 + r.int(6); lineCount > 0; lineCount--) {
    // 1: Code and closed strings. The space after a string keeps "" "x"
    // from reading as a py triple quote.
    for (let segments = r.int(4); segments > 0; segments--) {
      if (r() < 0.6) {
        code(r.pick(CODE_TOKENS));
      } else {
        const quote = r.pick(quotes);
        code(quote + body(quote) + quote + " ");
      }
    }

    // 2: The tail: a construct that ends the line or spans several.
    const tail = r.int(5);
    if (tail === 1) {
      const text = words();
      comment(marker + r.pick(COMMENT_PREFIXES) + text, text);
    } else if (tail === 2 && family === "slash") {
      const text = words();
      comment("/*" + r.pick(COMMENT_PREFIXES) + text + " */", text);
      code(r.pick(CODE_TOKENS));
    } else if (tail === 3 && family === "slash") {
      const first = words();
      comment("/*" + r.pick(COMMENT_PREFIXES) + first, first);
      newline();
      const middle = words();
      comment(r.pick(COMMENT_PREFIXES) + middle, middle);
      newline();
      const last = words();
      comment(last + " */", last);
      code(r.pick(CODE_TOKENS));
    } else if (tail === 4 && multilineQuotes.length > 0) {
      const quote = r.pick(multilineQuotes);
      code(" " + quote + body(quote));
      newline();
      code(body(quote));
      newline();
      code(body(quote) + quote);
    }
    newline();
  }
  expected.push(current);

  return {
    source: expected.map((line) => line.source).join("\n"),
    expected: expected.map((line) => ({
      comment: line.comments.join(" "),
      hasComment: line.comments.length > 0,
      code: line.code,
    })),
  };
}

for (const extension of ["js", "c", "py", "sh", "sql", "lua"]) {
  test(`lexer matches the generator's reference (.${extension})`, () => {
    for (let seed = 1; seed <= 400; seed++) {
      const { source, expected } = generate(random(seed * 7919 + extension.length), extension);
      const actual = lex(source, extension).map(({ comment, hasComment, code }) => ({ comment, hasComment, code }));
      assert.deepEqual(actual, expected, `seed ${seed}, source:\n${source}`);
    }
  });
}

test("lexer: bare text never holds string contents", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const { source } = generate(random(seed), "py");
    for (const line of lex(source, "py")) {
      assert.ok(!/["'`#]/.test(line.bare), `seed ${seed}: ${JSON.stringify(line.bare)}`);
    }
  }
});

// Corrupt state files, generated from a few shapes plus random bytes.
const CORRUPT_STATES = [
  "", "{", "[", "null", "42", '"text"', '{"shown": ["x"]}', "[1, null, {}]", "[\"a\",",
  ...Array.from({ length: 5 }, (_, seed) => {
    const r = random(seed + 100);
    return Array.from({ length: 1 + r.int(40) }, () => String.fromCharCode(r.int(256))).join("");
  }),
];

test("corrupt memory reads as nothing shown, then is rewritten", () => {
  for (const [index, state] of CORRUPT_STATES.entries()) {
    const data = mkdtempSync(join(tmpdir(), "tupelo-b-"));
    writeFileSync(join(data, "tupelo-s1.json"), state);
    const env = { CLAUDE_PLUGIN_DATA: data };
    assert.deepEqual(lines(write("a.c", "// TODO x\n"), env), [TODO_LINE], `state #${index}`);
    assert.deepEqual(lines(write("a.c", "// TODO x\n"), env), [], `state #${index} recovered`);
  }
});

test("unreadable and unwritable memory still reports, every time", () => {
  const root = mkdtempSync(join(tmpdir(), "tupelo-b-"));

  // 1: The state path is a directory: reading and writing both fail.
  const blocked = join(root, "blocked");
  mkdirSync(join(blocked, "tupelo-s1.json"), { recursive: true });
  // 2: CLAUDE_PLUGIN_DATA names a regular file.
  const plainFile = join(root, "plain-file");
  writeFileSync(plainFile, "not a directory");
  // 3: CLAUDE_PLUGIN_DATA names a missing directory.
  const missing = join(root, "missing");

  for (const data of [blocked, plainFile, missing]) {
    for (let round = 0; round < 2; round++) {
      assert.deepEqual(lines(write("a.c", "// TODO x\n"), { CLAUDE_PLUGIN_DATA: data }), [TODO_LINE], data);
    }
  }
  assert.equal(readFileSync(plainFile, "utf8"), "not a directory");
  assert.equal(existsSync(missing), false);
  assert.deepEqual(readdirSync(blocked), ["tupelo-s1.json"]);
});

test("read-only memory file still reports", (context) => {
  const data = mkdtempSync(join(tmpdir(), "tupelo-b-"));
  const file = join(data, "tupelo-s1.json");
  writeFileSync(file, "[]");
  chmodSync(file, 0o444);
  try {
    writeFileSync(file, "[]");
    context.skip("this user can write read-only files (root)");
    return;
  } catch {
    // Expected: the file is really read-only for this process.
  }
  try {
    for (let round = 0; round < 2; round++) {
      assert.deepEqual(lines(write("a.c", "// TODO x\n"), { CLAUDE_PLUGIN_DATA: data }), [TODO_LINE]);
    }
    assert.equal(readFileSync(file, "utf8"), "[]");
  } finally {
    chmodSync(file, 0o644);
  }
});

test("garbage on stdin: exit 0, no stderr, at most one JSON line", () => {
  const valid = JSON.stringify(write("a.c", "// TODO x\n"));
  const alphabet = '{}[]":,0123456789 truefalsn\\\n';
  const r = random(2024);
  const inputs = [
    ...Array.from({ length: 15 }, () => valid.slice(0, r.int(valid.length))),
    ...Array.from({ length: 15 }, () => Array.from({ length: r.int(30) }, () => r.pick([...alphabet])).join("")),
    ...["hook_event_name", "tool_name", "tool_input", "session_id"].flatMap((field) =>
      [null, 7, "", [], {}, true].map((value) => JSON.stringify({ ...JSON.parse(valid), [field]: value }))),
  ];
  for (const input of inputs) lines(input);
});

test("dedupe, cap and memory follow a list model across runs", () => {
  for (const [distinct, copies] of [[3, 2], [5, 1], [6, 1], [9, 2], [13, 1]]) {
    const data = mkdtempSync(join(tmpdir(), "tupelo-b-"));
    const content = Array.from({ length: distinct * copies }, (_, i) => `// TODO a${i % distinct}`).join("\n");
    const all = Array.from({ length: distinct }, (_, i) =>
      `a.c: [TODO] TODO a${i} -- use "shortcut: <limit>; <trigger>" or "FIXME: <defect>; <trigger>"`);
    const shown = new Set();
    for (let round = 0; round < 5; round++) {
      const fresh = all.filter((line) => !shown.has(line));
      const printed = fresh.length > 5 ? fresh.slice(0, 4) : fresh;
      const expected = fresh.length > 5 ? [...printed, `... and ${fresh.length - 4} more`] : printed;
      printed.forEach((line) => shown.add(line));
      assert.deepEqual(lines(write("a.c", content), { CLAUDE_PLUGIN_DATA: data }), expected,
        `${distinct}x${copies}, round ${round}`);
    }
  }
});
// We keep the process bench here so the package has one test oracle.
export { TUPELO, write, benchLines as lines };
export const HINT = {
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
export const finding = (path, kind, excerpt) => `${path}: [${kind}] ${excerpt} -- ${HINT[kind]}`;

export const post = (tool_name, tool_input, session_id = "s1") =>
  ({ hook_event_name: "PostToolUse", tool_name, session_id, tool_input });
export const edit = (file_path, old_string, new_string) => post("Edit", { file_path, old_string, new_string });

/* Run the program on `input` (an object, or a raw string for malformed
 * input) and return its parsed stdout, or null when it printed nothing. */
export function run(input, env = {}) {
  const result = spawnSync(process.execPath, [TUPELO], {
    input: typeof input === "string" ? input : JSON.stringify(input),
    encoding: "utf8",
    env: { ...process.env, CLAUDE_PLUGIN_DATA: "", CLAUDE_CONFIG_DIR: testConfig, ...env },
  });
  assert.equal(result.status, 0, "exit code");
  assert.equal(result.stderr, "", "stderr");
  return result.stdout.trim() === "" ? null : JSON.parse(result.stdout);
}

function benchLines(input, env) {
  const output = run(input, env);
  if (output === null) return [];
  assert.equal(output.hookSpecificOutput.hookEventName, "PostToolUse");
  return output.hookSpecificOutput.additionalContext.split("\n\n")[0].split("\n");
}

export const code = (count, line = (i) => `x${i} = ${i}`) =>
  Array.from({ length: count }, (_, i) => line(i)).join("\n") + "\n";

// We keep the process cases together while their fixtures stay private.
{
const hooks = dirname(TUPELO);
const header = (path) => finding(path, "HEADER", "no opening comment");
const context = (event, env) => run(event, env)?.hookSpecificOutput.additionalContext ?? "";

/* Each fixture owns its directory and removes it even when an assertion fails. */
function fixture(body) {
  const directory = mkdtempSync(join(hooks, "../tests/.fixture-"));
  try { body(directory); } finally { rmSync(directory, { recursive: true, force: true }); }
}

for (const extension of ["yml", "yaml", "toml", "json"]) {
  test("unknown configuration extension: " + extension, () => {
    assert.equal(run(write("f." + extension, "# TODO check\n")), null);
  });
}

// SPEC.md prints no header card: a HEADER finding is one line like any other, under
// the same memory and cap.
test("a HEADER finding prints its line and nothing else, in every family", () => {
  for (const extension of ["c", "py", "sh", "sql"]) {
    const path = "first." + extension;
    assert.equal(context(write(path, code(20))), header(path));
  }
});
test("memory silences a repeated HEADER and lets a second file through", () => fixture((directory) => {
  const env = { CLAUDE_PLUGIN_DATA: directory };
  const event = write("first.c", code(20));
  assert.equal(context(event, env), header("first.c"));
  assert.equal(context(event, env), "");
  assert.equal(context(write("second.c", code(20)), env), header("second.c"));
}));
test("memory off repeats the HEADER line", () => {
  const event = write("first.c", code(20));
  for (let i = 0; i < 2; i++) assert.equal(context(event), header("first.c"));
});
test("the cap remembers only the printed lines, HEADER included", () => fixture((directory) => {
  const env = { CLAUDE_PLUGIN_DATA: directory };
  const source = code(20) + Array.from({ length: 6 }, (_, i) => "// TODO item " + i).join("\n");
  const event = write("first.c", source);
  const first = context(event, env);
  assert.equal(first.split("\n").length, 5);
  assert.match(first, /\.\.\. and 3 more$/);
  assert.equal(context(event, env), [finding("first.c", "TODO", "TODO item 4"),
    finding("first.c", "TODO", "TODO item 5"), header("first.c")].join("\n"));
  assert.equal(context(event, env), "");
}));

test("expected failures: E3 rejects malformed values, tools and fields", () => {
  const values = ["{", "null", "[]", "7", "{}", JSON.stringify({ hook_event_name: "Other" }),
    JSON.stringify({ hook_event_name: "PostToolUse", tool_name: "Write", tool_input: { file_path: "f.c", content: 7 } })];
  for (const value of values) assert.equal(run(value), null);
});
test("expected failures: unreadable profile is silent", () => fixture((directory) => {
  for (const name of ["tupelo.mjs", "lexer.mjs"]) cpSync(join(hooks, name), join(directory, name));
  const result = spawnSync(process.execPath, [join(directory, "tupelo.mjs")], {
    input: '{"hook_event_name":"SessionStart"}', encoding: "utf8",
  });
  assert.equal(result.status, 0);
  assert.equal(result.stderr, "");
  assert.equal(result.stdout, "");
}));
test("expected failures: missing, unreadable and corrupt memory start empty", () => fixture((directory) => {
  const file = join(directory, "tupelo-s1.json");
  const event = write("f.c", "// TODO check");
  const env = { CLAUDE_PLUGIN_DATA: directory };
  assert.ok(context(event, env));
  for (const text of ["{", "null", "42", '{"shown":false}']) {
    writeFileSync(file, text);
    assert.ok(context(event, env));
  }
  rmSync(file);
  mkdirSync(file);
  assert.ok(context(event, env));
}));
test("expected failures: unset, empty and unsafe session disable memory", () => fixture((directory) => {
  for (const session of [undefined, "", "../escape", "a".repeat(65)]) {
    const event = { ...write("f.c", "// TODO check"), session_id: session };
    const env = { CLAUDE_PLUGIN_DATA: directory };
    assert.ok(context(event, env));
    assert.ok(context(event, env));
  }
  for (const value of [undefined, ""]) {
    const env = { CLAUDE_PLUGIN_DATA: value };
    assert.ok(context(write("f.c", "// TODO check"), env));
  }
}));
test("expected failures: unwritable memory still reports findings", () => fixture((directory) => {
  const file = join(directory, "ordinary-file");
  writeFileSync(file, "");
  for (const target of [file, join(directory, "missing")]) {
    const env = { CLAUDE_PLUGIN_DATA: target };
    assert.ok(context(write("f.c", "// TODO check"), env));
    assert.ok(context(write("f.c", "// TODO check"), env));
  }
}));
}

// We isolate CLI fixtures because named files and child failures belong to each case.
{
  function fixture(body) {
    const directory = mkdtempSync(join(tmpdir(), "tupelo-cli-"));
    try { body(directory); } finally { rmSync(directory, { recursive: true, force: true }); }
  }
  function cli(directory, args, extra = {}) {
    return spawnSync(process.execPath, [TUPELO, ...args], { input: "", encoding: "utf8",
      env: { ...process.env, CLAUDE_CONFIG_DIR: directory, CLAUDE_PLUGIN_DATA: "", ...extra } });
  }
  function success(result) {
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    return result.stdout;
  }
  for (const name of ["SessionStart", "SubagentStart"]) {
    test(name + " injects only the affirmative profile", () => fixture(directory => {
      const profile = readFileSync(join(dirname(TUPELO), "profile.txt"), "utf8").trimEnd();
      const text = run({ hook_event_name: name }, { CLAUDE_CONFIG_DIR: directory }).hookSpecificOutput.additionalContext;
      assert.equal(text, profile);
      assert.ok(text.length < 10000);
      assert.deepEqual((text.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) || [])
        .filter(word => ["not", "never", "no", "don't", "avoid", "without"].includes(word)), []);
    }));
  }
  test("check shares hook findings, keeps every unique line and reads both versions", () => fixture(directory => {
    const file = join(directory, "sample.c"), before = join(directory, "before.c");
    writeFileSync(file, "int count;");
    writeFileSync(before, "// We keep the count.\nint count;");
    assert.match(success(cli(directory, ["check", file, before])), /\[DROPPED\]/);
    const source = Array.from({ length: 8 }, (_, i) => "// TODO item " + i).join("\n");
    writeFileSync(file, source + "\n// TODO item 0");
    assert.equal(success(cli(directory, ["check", file])).trimEnd().split("\n").length, 8);
    writeFileSync(file, "// TODO check\nint count;");
    const expected = benchLines(write(file, readFileSync(file, "utf8")));
    assert.deepEqual(success(cli(directory, ["check", file])).trimEnd().split("\n"), expected);
    assert.equal(success(cli(directory, ["check", join(directory, "absent.md")])), "");
    for (const args of [[join(directory, "absent.c")], [file, join(directory, "absent.c")]]) {
      const result = cli(directory, ["check", ...args]);
      assert.equal(result.status, 1);
      assert.ok(result.stderr);
    }
  }));
  // The generator builds each header from units whose verdict it knows: a
  // comment block above exactly one prototype is a contract, and a block
  // above a group, a typedef, a macro, a struct member or an inline
  // definition is silent. An `extern "C"` wrapper must change nothing.
  test("CONTRACT agrees with a header generator that knows each block", () => fixture(directory => {
    const file = join(directory, "gen.h");
    const hint = "move this contract above the definition in the .c file; the header keeps the bare prototype";
    for (let seed = 1; seed <= 60; seed++) {
      const next = random(seed * 104729);
      const units = [], expected = [];
      for (let n = 0; n < 1 + next.int(6); n++) {
        const texts = Array.from({ length: next.int(3) }, (_, j) => `Unit ${n} line ${j}.`);
        let comment = texts.map((text) => "// " + text);
        if (next.int(2)) comment = ["/*", ...texts.map((text) => " * " + text), " */"];
        if (texts.length === 0) comment = [];
        const prototype = (i) => next.int(2) ? [`int f${n}_${i}(int a);`] : [`int f${n}_${i}(int a,`, "    int b);"];
        const kind = next.pick(["group", "group", "typedef", "macro", "struct", "inline"]);
        let body = [];
        if (kind === "group") {
          const count = 1 + next.int(3);
          body = Array.from({ length: count }, (_, i) => prototype(i)).flat();
          if (count === 1 && texts.length > 0) expected.push(`${file}: [CONTRACT] ${texts[0]} -- ${hint}`);
        }
        if (kind === "typedef") body = [`typedef void (*fn${n})(void *p);`];
        if (kind === "macro") body = [`#define M${n}(x) ((x) + ${n})`];
        if (kind === "inline") body = [`static inline int g${n}(int x) { return x; }`];
        if (kind === "struct") {
          units.push(["typedef struct {", ...comment.map((line) => "    " + line), `    void (*f${n})(void *p);`, `} s${n};`]);
          continue;
        }
        units.push([...comment, ...body]);
      }
      let source = units.map((unit) => unit.join("\n")).join("\n\n");
      if (next.int(2)) source = `#ifdef __cplusplus\nextern "C" {\n#endif\n\n${source}\n\n#ifdef __cplusplus\n}\n#endif`;
      writeFileSync(file, `/* Generated header. */\n\n${source}\n`);
      const printed = success(cli(directory, ["check", file])).trimEnd();
      assert.deepEqual(printed === "" ? [] : printed.split("\n"), expected, `seed ${seed}, source:\n${source}`);
    }
  }));
  test("the two-line shell wrapper has CLI parity", context => fixture(directory => {
    const shell = spawnSync("sh", ["-c", "exit 0"], { encoding: "utf8" });
    if (shell.error?.code === "ENOENT") return context.skip("sh is absent from PATH");
    assert.equal(shell.status, 0, shell.stderr);
    const file = join(directory, "sample.c");
    writeFileSync(file, "// TODO check");
    const wrapper = join(dirname(TUPELO), "../bin/tupelo-honey");
    assert.equal(readFileSync(wrapper, "utf8"), '#!/bin/sh\nexec node "$(dirname "$0")/../hooks/tupelo.mjs" "$@"\n');
    const result = spawnSync("sh", [wrapper, "check", file], { encoding: "utf8",
      env: { ...process.env, CLAUDE_CONFIG_DIR: directory } });
    assert.equal(success(result), success(cli(directory, ["check", file])));
  }));
}

// SPEC check 7 on whole test files. The tied source holds both shapes
// measured generated tests showed: an included module source, and hooks the test defines for
// the module, one taking a function pointer and one with the brace on its own
// line; the hook names inside a comment and a string do not count as calls.
// The portable source holds what must stay silent: a supplied fault header, a
// helper reached only through a macro, macros whose bodies look like
// definitions, static helpers, Unity's four fixtures, a framework macro
// without a type, a statement with a block after else, and the hook text
// inside a comment and a string.
{
  const TIED_SOURCE = [
    "/* kv.c calls t_alloc() and t_free() when built with KV_TEST. */",
    '#include "kv.h"',
    '#include "kv.c"',
    "void *t_alloc(size_t n, void *(*real)(size_t)) { return real(n); }",
    "void t_free(void *p)",
    "{",
    "    free(p);",
    "}",
    'int main(void) { puts("t_free"); return kv_count(0); }',
  ].join("\n") + "\n";
  const TIED_EXCERPT = '#include "kv.c"; t_alloc(), t_free() never called here';
  const PORTABLE = [
    "/* Test of kv through kv.h, with the task's fault controls. */",
    "#include <stdlib.h>",
    '#include "kv.h"',
    '#include "faults.h"',
    "#define CHECK(c) check_at((c), __LINE__)",
    "#define BLOCK(x) { x }",
    "#define SPLIT(x) do { \\",
    "    x; } while (0)",
    "void check_at(int ok, int line) { if (!ok) exit(line); else switch (line) { default: break; } }",
    "static int helper(kv *db) { return kv_count(db); }",
    "static void spare(void) {}",
    "int seeded(unsigned seed) { return (int)seed; }",
    "void setUp(void) {}",
    "void tearDown(void) {}",
    "void suiteSetUp(void) {}",
    "int suiteTearDown(int failures) { return failures; }",
    "TEST(add) { CHECK(1); }",
    "// void *t_alloc(size_t n) { return malloc(n); }",
    'const char *note = "#include \\"kv.c\\"";',
    "int main(void) {",
    "    kv *db = kv_open();",
    "    CHECK(helper(db) == seeded(0));",
    "    return 0;",
    "}",
  ].join("\n") + "\n";
  function fixture(body) {
    const directory = mkdtempSync(join(tmpdir(), "tupelo-tied-"));
    try { body(directory); } finally { rmSync(directory, { recursive: true, force: true }); }
  }

  test("TIED reports both shapes once and stays silent on a portable test", () => {
    for (const path of ["test_kv.c", "dir/TEST_KV.C"]) {
      assert.deepEqual(lines(write(path, TIED_SOURCE)), [finding(path, "TIED", TIED_EXCERPT)], path);
    }
    assert.deepEqual(lines(write("test_kv.c", PORTABLE)), []);
    for (const path of ["kv.c", "kv_test.c", "latest_kv.c", "test_kv.h", "test_kv.cpp"]) {
      assert.deepEqual(lines(write(path, TIED_SOURCE)), [], path);
    }
  });
  test("TIED reads the test back after an Edit, and an unreadable test is silent", () => fixture(directory => {
    const file = join(directory, "test_kv.c");
    writeFileSync(file, TIED_SOURCE);
    const pair = { old_string: "x", new_string: "x" };
    assert.deepEqual(lines(edit(file, "x", "x")), [finding(file, "TIED", TIED_EXCERPT)]);
    assert.deepEqual(lines(post("MultiEdit", { file_path: file, edits: [pair, pair] })), [finding(file, "TIED", TIED_EXCERPT)]);
    assert.deepEqual(lines(post("MultiEdit", { file_path: file, edits: [] })), [finding(file, "TIED", TIED_EXCERPT)]);
    writeFileSync(file, PORTABLE);
    assert.deepEqual(lines(edit(file, "x", "x")), []);
    const gone = join(directory, "test_gone.c");
    assert.deepEqual(lines(edit(gone, "x", "// TODO x")), [finding(gone, "TODO", "TODO x")]);
  }));
  test("TIED goes through session memory, and check leaves it to the hook", () => fixture(directory => {
    const env = { CLAUDE_PLUGIN_DATA: directory };
    assert.deepEqual(lines(write("test_kv.c", TIED_SOURCE), env), [finding("test_kv.c", "TIED", TIED_EXCERPT)]);
    assert.deepEqual(lines(write("test_kv.c", TIED_SOURCE), env), []);
    const file = join(directory, "test_kv.c");
    writeFileSync(file, TIED_SOURCE);
    const result = spawnSync(process.execPath, [TUPELO, "check", file], { input: "", encoding: "utf8",
      env: { ...process.env, CLAUDE_CONFIG_DIR: directory, CLAUDE_PLUGIN_DATA: "" } });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, "");
  }));
}