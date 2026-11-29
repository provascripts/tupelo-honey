# tupelo-core specification

A Claude Code hook command that injects a writing profile at session start and
checks, after each file edit, a few facts about comments that can be decided
without a model, and whether a C test reaches inside the module it tests. It
is the runtime nucleus of the tupelo-honey plugin.

## Interface

    node tupelo.mjs < event.json

- Node 22 or later, built-in modules only. The entry file is `tupelo.mjs`.
- Reads one JSON value from stdin.
- Writes to stdout either nothing, or exactly one JSON object and a newline.
- On every input and environment this specification describes, the program
  exits with code 0 and stderr stays empty. Every other failure is a defect:
  the program stops with exit code 1 and the error message on stderr. Claude
  Code shows a hook error notice and the action goes on; Pi logs the error and
  the agent goes on.
- `profile.txt` sits next to `tupelo.mjs`.

- With the `check` subcommand, stdout is plain text and stdin is unused:
  `node tupelo.mjs check FILE [BEFORE]`. Other command names take the hook path.

## Command line (E6)
`check FILE [BEFORE]` selects the family by FILE, reads the two versions,
and runs checks 1-6 and the formatter of E2; check 7 (TIED) runs on the hook
path only, where it reaches the model in the turn that wrote the test. A single FILE is a Write;
BEFORE supplies the old side of an edit. It prints every unique finding
line, with a final newline when findings exist. Session memory and the cap
stay on the hook path. Unknown extensions print nothing, even when
the named file is absent. File read failures reach Node with exit 1.

## Host commands and shared Honey state

Pi registers `/honey` and `/tupelo` with the same handler. Each accepts one
mode (`lite`, `full`, `off`, or `ultra`) or `default <mode>`; empty input
selects `full`. Invalid input prints usage without changing state or starting
a model turn. A successful command reports both the changed setting and the
effective project mode. The handler exposes argument completion and updates
the UI status when a UI is available.

Both names launch the unchanged `hooks/honey-state.js set ...` program.
Pi passes its working directory as `CLAUDE_PROJECT_DIR`. The global fallback
is `$CLAUDE_CONFIG_DIR/.honey-active` (otherwise `~/.claude/.honey-active`);
nearest project flags in `honey-projects/` take precedence. `default off`
removes the global flag, while project `off` is stored to override an active
fallback. Write failures reach Pi; a failed default removal is checked even
though upstream ignores unlink errors.

Before each Pi agent turn, the adapter adds the unchanged E1 writing profile
and a separate chat-intensity instruction. Off keeps that profile and all
seven checks. Claude Code keeps Honey's existing `honey` skill and gains the
`tupelo` alias in `tupelo-skills/`; qualified names use `tupelo-honey:`.
Other integrations can call the shared state CLI; this contract makes no
claim that their native slash-command interfaces have been tested.

## Events

**E1. Profile.** When `hook_event_name` is `SessionStart` or `SubagentStart`, print

    {"hookSpecificOutput":{"hookEventName":"<same name>","additionalContext":"<profile>"}}

where `<profile>` is the content of `profile.txt` with trailing whitespace
removed. If the profile cannot be read, print nothing.

For `SessionStart` the object also carries, after `hookSpecificOutput`,

    "systemMessage":"tupelo-honey: profile and checks active"

so that the user sees at every session start that the hook ran. `SubagentStart`
carries no `systemMessage`.

**E2. Checks.** When `hook_event_name` is `PostToolUse`, `tool_name` is `Edit`,
`Write` or `MultiEdit`, and `tool_input.file_path` has a known extension, run
checks 1-6 below on the fragments of the edit. When the file name is
`test_<name>.c` (`<name>` of letters, digits and `_`, compared without case),
also run check 7 on the whole test: the content of a `Write`, or the file read
back from disk after an `Edit` or `MultiEdit`. If there are findings, print

    {"hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":"<lines>"}}

where `<lines>` is the finding lines joined by `\n`.

**E3. Anything else** prints nothing: invalid JSON, a JSON value that is not an
object, an unknown event or tool, an unknown extension, a missing field or a
field of the wrong type.

## Expected failures

Each failure is handled where the failing operation occurs.

| Failure | Where | Behavior |
|---|---|---|
| stdin holds invalid JSON, a value other than an object, or an event, tool, extension or field outside E1–E2 | main | empty stdout (E3) |
| `profile.txt` is unreadable | E1 | empty stdout |
| the memory file is missing, unreadable or corrupt | memory | empty set: every line counts as new |
| `CLAUDE_PLUGIN_DATA` is unset or empty, or `session_id` fails its pattern | memory | memory off, findings reported |
| the memory file is unwritable (directory missing, read-only, a file in its place) | memory | findings reported, memory of this event lost |
| the test file cannot be read back after an `Edit` or `MultiEdit` | check 7 | no TIED finding; the other findings reported |

## Fragments

An edit is a list of pairs `(before, after)`:

| Tool | Pairs |
|---|---|
| `Edit` | one pair: `tool_input.old_string`, `tool_input.new_string` |
| `MultiEdit` | one pair per element of `tool_input.edits`, each with `old_string` and `new_string` |
| `Write` | one pair: no `before`, `after` is `tool_input.content` |

`\r\n` is read as `\n`. A fragment is lexed as if it started in code: the tool
cannot know that an edit begins in the middle of a comment or a string.

## Languages

The extension of `file_path` (the text after the last `.` of the file name,
compared in lower case) selects a family. Other extensions are unknown.

| Family | Extensions | Line comment | Block comment | Strings |
|---|---|---|---|---|
| slash | c h cc cpp hpp java js mjs cjs ts tsx jsx go rs swift kt cs zig php | `//` | `/* ... */` | `"` `'` and backtick |
| hash | py sh bash rb pl | `#` | none | `"` `'`, plus `"""` and `'''` for `py` only |
| dash | sql lua hs | `--` | none | `"` `'` |

Configuration formats (`yml`, `yaml`, `toml`, `json`) are unknown extensions:
the checks are about source files.

- A comment marker inside a string is not a comment. A backslash inside a string
  escapes the next character.
- A `"` or `'` string that is not closed ends at the end of its line. Backtick
  and triple-quoted strings may span lines.
- A `#!` at the very start of the fragment is a shebang line, not a comment.

The lexer returns one record for every source line of the fragment, including a
trailing empty line. The program asserts this invariant.

**Comment lines.** The lexer yields, for each source line that holds comment
text, that text: markers removed (`//`, `#`, `--`, `/*`, `*/`), then any leading
`*` characters and whitespace removed, then trimmed. A block comment that spans
three lines yields up to three comment lines; lines whose text is empty are
dropped. A comment line is *standalone* when its source line has no code
outside the comment. A *code line* is a source line with at least one
non-blank character outside comments (string contents count as code).

## Checks

Findings are ordered by pair, then by check in the order below, then by
position in the fragment. Check 7 reads the whole file, so its finding comes
last, once per event.

**1. DEBT** (on `after`). For each comment line whose text starts with a marker:

| Text starts with | Finding |
|---|---|
| `TODO`, `XXX` or `HACK` as a whole word, or `todo:` | `TODO` |
| `shortcut:` with no digit in the rest of the line | `NO-CEILING` |
| `shortcut:` with a digit but no trigger | `NO-TRIGGER` |
| `FIXME` as a whole word with no trigger | `NO-TRIGGER` |

A *trigger* is a `;` followed by at least two words, as in
`shortcut: O(N) scan, fine under ~10k entries; add an index past that.`
Markers are case sensitive. A marker that is not at the start of the comment
text is ignored. Excerpt: the comment text.

**2. BACKUP** (on `after`). A run of two or more consecutive standalone comment
lines, each of whose text ends with `;`, `{` or `}` and is not a list item, is
commented-out code: one finding per run. A *list item* starts with `-`, `+` or
`•`, a number followed by `.` or `)`, or a lower-case letter followed by `.` or
`)`, and then whitespace. A run is a usage example, with no finding, when the
last standalone comment line before it ends with `:` and no code line comes in
between. Excerpt: the text of the first line of the run.

**3. DROPPED** (pairs with a `before`). Let `code(x)` be `x` with comments
removed and then all whitespace removed, and let a *word* be a maximal run of
letters, digits and `_` in the comment lines. When `code(before) ==
code(after)` and `after` has both fewer comment lines and fewer words than
`before`, report one finding. Excerpt: the first comment text of `before` that
is not the text of any comment line of `after`; if there is none, no finding.
In an `h` file, DROPPED counts and excerpts only the comment lines of each side
that lie outside contract blocks (check 6), and it skips a pair whose `before`
holds no code: such an edit may move a contract whose prototype lies outside
the fragment.

**4. ORPHAN** (pairs with a `before`). A *name* is an identifier
(`[A-Za-z_][A-Za-z0-9_]*`) of at least 4 characters that contains an
underscore, a digit, or an upper-case letter after its first character, found
outside comments and strings. For each name that occurs in `before` and not in
`after`, and that occurs as a whole word in a comment line of `after`, report
one finding, in order of first occurrence in `before`. Excerpt: the name.

**5. HEADER** (`Write` only). When the content has at least 20 code lines and
its first non-blank line, after a shebang line if any, is not a standalone
comment line, report one finding. For `py`, a first line that starts with
`"""` or `'''` also counts as a header. Excerpt: `no opening comment`.

**6. CONTRACT** (`h` only, on `after`). A *statement* starts at a code line and
runs to the first line whose text outside comments and strings ends with `;`,
`{` or `}`, or that is followed by a line blank outside comments and strings. A
*prototype* is a statement whose first line starts with neither `#` nor
`typedef`, whose last line ends with `);`, and whose next line is blank
outside comments and strings, starts with `#`, or does not exist. A *contract
block* is a run of standalone comment lines (and empty comment lines) directly
above a prototype at brace depth 0. From the start of the fragment, each line
adds its `{` to the brace depth and subtracts its `}` (outside comments and
strings), and the depth is raised back to 0 when it falls below. A line that
starts with `extern` leaves the depth as it is, so `extern "C" {` keeps it at 0. A
block above two or more statements is a section title and gives no finding.
Report one finding per contract block. Excerpt: its first comment text.

**7. TIED** (`test_<name>.c` only, on the whole test, after the edit). A test
that reaches inside the module it was written with fails on every other
correct implementation of the same header. In one measured set of 15
generated tests, 14 failed on a correct reference module, and 13 of those 14
reached inside their own module. Two shapes are reported:

- *Included source*: a line `#include "<file>.c"`, read with string contents.
- *Hook*: a definition whose name occurs once in the whole test, the
  definition itself, other than `main`, Unity's `setUp`, `tearDown`,
  `suiteSetUp` and `suiteTearDown`, and the statements `if`, `for`, `while`
  and `switch`. Only the module can call such a function, as zt_malloc under
  a build flag. A *definition* is a name, a parenthesized list with at most one
  level of nested parentheses, and then `{`, found in the test with every line
  that starts with `#` blanked; its *head*, the text after the previous `;`,
  `{` or `}`, holds an identifier, so a return type, and not the word
  `static`. A head without a type, as in `TEST(add) {`, is a framework macro.
  Names are counted outside comments and strings, preprocessor lines
  included, so a function that only a macro such as `CHECK()` calls counts as
  called.

Report one finding when either shape occurs. Excerpt: each included source as
`#include "<file>.c"`, then the hooks as `<name>()` joined by `, ` and followed
by ` never called here`, the two parts joined by `; `.

## Finding lines

    <file_path>: [<KIND>] <excerpt> -- <hint>

An excerpt longer than 60 characters is cut to its first 57 followed by `...`.

| KIND | Hint |
|---|---|
| `TODO` | `use "shortcut: <limit>; <trigger>" or "FIXME: <defect>; <trigger>"` |
| `NO-CEILING` | `add a number that bounds the shortcut, or write FIXME: for a defect` |
| `NO-TRIGGER` | `add "; <when to revisit>" on the marker's line and explain below it` |
| `BACKUP` | `delete commented-out code, git keeps it` |
| `DROPPED` | `restore the comment or change the code it explained` |
| `ORPHAN` | `the comment names code this edit removed` |
| `HEADER` | `open the file with a design comment: problem, data layout, invariant, assumptions, left out on purpose` |
| `CONTRACT` | `move this contract above the definition in the .c file; the header keeps the bare prototype` |
| `TIED` | `test through the public header, so any correct module passes; use the task's fault controls or report the fault paths as unverified` |

## Repetition and volume

1. Identical finding lines within one event are reported once.
2. **Session memory.** When the environment variable `CLAUDE_PLUGIN_DATA` names
   a directory and `session_id` matches `^[A-Za-z0-9_-]{1,64}$`, the lines
   already shown in this session are remembered in
   `<CLAUDE_PLUGIN_DATA>/tupelo-<session_id>.json` and never shown again. The
   format of that file is yours to choose. A missing, unreadable or corrupt
   file means "nothing shown yet". If the variable is unset or empty, or the directory is missing or not
   writable, or the `session_id` does not match, there is no memory and
   findings are still reported.
3. **Cap.** At most 5 lines are printed. With more than 5 findings left after
   rules 1 and 2, print the first 4 and then `... and <N> more`, where N counts
   the findings not printed. Only the finding lines actually printed are
   remembered.

## Not in scope

Line numbers, nested block comments, heredocs, raw strings, regular expression
literals, any check not listed above, changes made outside the three tools
(shell commands, git), a different profile per kind of agent, pruning of old
session memory files. For check 7: tests in other languages or with other file
names, a hook kept in another file the build links, a build macro only the
module tests, and a hook the test also declares, which counts as called; a
non-static helper that nothing calls is reported as a hook.

The Pi adapter (`pi-extension.ts`) is a separate file: it turns Pi editing events
into the JSON events above and runs this program. Its native intensity aliases
call Honey's unchanged state CLI, as defined in "Host commands and shared Honey state".