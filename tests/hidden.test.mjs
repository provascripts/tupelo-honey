// Hidden acceptance tests of SPEC.md: the same rules as acceptance.test.mjs
// on inputs the builders never saw, plus injected faults on the session memory.
//
//     BENCH=/path/to/bench.mjs TUPELO=/path/to/tupelo.mjs node --test hidden.test.mjs

import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const { code, edit, finding, lines, post, write } = await import(process.env.BENCH ? pathToFileURL(process.env.BENCH).href : new URL("./tupelo.test.mjs", import.meta.url).href);

const CASES = [
  // DEBT
  ["char literal is not an open string", write("a.c", "char c = '\"'; // TODO q\n"),
    [finding("a.c", "TODO", "TODO q")]],
  ["escaped backslash closes the string", write("a.js", 'const s = "a\\\\"; // TODO z\n'),
    [finding("a.js", "TODO", "TODO z")]],
  ["apostrophe inside a double-quoted string", write("a.py", 'x = "it\'s" # TODO a\n'),
    [finding("a.py", "TODO", "TODO a")]],
  ["marker inside a string, dash", write("a.sql", "SELECT '-- TODO x';\n"), []],
  ["comment between code", write("a.c", "a(); /* TODO: x */ b();\n"),
    [finding("a.c", "TODO", "TODO: x")]],
  ["unterminated block comment", write("a.c", "/* TODO: a\n   b\n"),
    [finding("a.c", "TODO", "TODO: a")]],
  ["empty comment lines are dropped", write("a.rs", "//\n// TODO x\n"),
    [finding("a.rs", "TODO", "TODO x")]],
  ["FIXME must be a whole word", write("a.rb", "# FIXMEs are listed in the tracker\n"), []],
  ["bare FIXME", write("a.rb", "# FIXME\n"), [finding("a.rb", "NO-TRIGGER", "FIXME")]],
  ["digit after the semicolon still bounds the shortcut",
    write("a.lua", "-- shortcut: slow scan; revisit past 10k rows\n"), []],
  ["triple single quotes", write("a.py", "s = '''\n# TODO no\n'''\n# TODO yes\n"),
    [finding("a.py", "TODO", "TODO yes")]],
  ["non-ASCII text", write("a.py", "# TODO café ☕\n"), [finding("a.py", "TODO", "TODO café ☕")]],
  ["excerpt of exactly 60 characters", write("a.c", `// TODO ${"b".repeat(55)}\n`),
    [finding("a.c", "TODO", `TODO ${"b".repeat(55)}`)]],

  // BACKUP
  ["two runs", write("a.c", "// a();\n// b();\nx();\n// if (c) {\n// }\n// d();\ny();\n"),
    [finding("a.c", "BACKUP", "a();"), finding("a.c", "BACKUP", "if (c) {")]],
  ["a prose line breaks the run", write("a.c", "// a();\n// Then wait.\n// b();\nx();\n"), []],
  ["hash family", write("a.sh", "# rm -rf \"$dir\";\n# exit 1;\necho ok\n"),
    [finding("a.sh", "BACKUP", 'rm -rf "$dir";')]],

  // DROPPED
  ["first missing comment is quoted", edit("a.go",
    "// Keep the lock.\nmu.Lock()\n// Drain the queue.\ndrain()\n// Release.\nmu.Unlock()\n",
    "// Keep the lock.\nmu.Lock()\ndrain()\nmu.Unlock()\n"),
    [finding("a.go", "DROPPED", "Drain the queue.")]],
  ["a duplicate comment removed leaves no missing text",
    edit("a.go", "// Step.\na()\n// Step.\nb()\n", "// Step.\na()\nb()\n"), []],
  ["trailing comment dropped", edit("a.c", "x = 1; /* seconds */\n", "x = 1;\n"),
    [finding("a.c", "DROPPED", "seconds")]],

  // ORPHAN
  ["name only inside a string is not code",
    edit("a.py", 'log("old_name")\n', '# old_name was logged here\nlog("x")\n'), []],
  ["names in order of first occurrence, once each", edit("a.c",
    "second_step(first_step());\n",
    "// first_step feeds second_step; first_step never fails\nrun();\n"),
    [finding("a.c", "ORPHAN", "second_step"), finding("a.c", "ORPHAN", "first_step")]],
  ["a longer word is not a mention", edit("a.c", "buf_len = 1;\n", "// see buf_length below\nn = 1;\n"), []],
  ["name with a digit", edit("a.c", "crc32(p);\n", "// crc32 is slow here\nsum(p);\n"),
    [finding("a.c", "ORPHAN", "crc32")]],

  // HEADER
  ["triple single quote docstring", write("a.py", "'''Design notes.'''\n" + code(20)), []],
  ["blank lines, then code", write("a.ts", "\n\n" + code(20, (i) => `f(${i});`)),
    [finding("a.ts", "HEADER", "no opening comment")]],
  ["comment lines are not code lines", write("a.py", code(19) + "# one\n# two\n# three\n"), []],
  ["first line holds code and a comment", write("a.c", "int x; // counter\n" + code(20, (i) => `f(${i});`)),
    [finding("a.c", "HEADER", "no opening comment")]],

  // Volume and silence
  ["six findings", write("a.c", code(6, (i) => `// TODO c${i}`)),
    [...[0, 1, 2, 3].map((i) => finding("a.c", "TODO", `TODO c${i}`)), "... and 2 more"]],
  ["edits of the wrong type", post("MultiEdit", { file_path: "a.c", edits: "x" }), []],
  ["an edit without new_string", post("MultiEdit", { file_path: "a.c", edits: [{ old_string: "a" }] }), []],
  ["tool_input missing", { hook_event_name: "PostToolUse", tool_name: "Write" }, []],
  ["JSON null", "null", []],
  ["large input", write("a.c", "x();\n".repeat(40000) + "// TODO end\n"),
    [finding("a.c", "TODO", "TODO end"), finding("a.c", "HEADER", "no opening comment")]],
];

for (const [name, event, expected] of CASES) {
  test(name, () => assert.deepEqual(lines(event), expected));
}

const todo = write("a.c", "// TODO x\n");
const shown = [finding("a.c", "TODO", "TODO x")];

test("fault: the data path is a regular file", () => {
  const file = join(mkdtempSync(join(tmpdir(), "tupelo-")), "plain");
  writeFileSync(file, "x");
  for (let round = 0; round < 2; round++) {
    assert.deepEqual(lines(todo, { CLAUDE_PLUGIN_DATA: file }), shown);
  }
});

test("fault: the data directory does not exist and is not created", () => {
  const missing = join(mkdtempSync(join(tmpdir(), "tupelo-")), "missing");
  assert.deepEqual(lines(todo, { CLAUDE_PLUGIN_DATA: missing }), shown);
  assert.equal(existsSync(missing), false);
});

test("fault: a corrupt memory file means nothing shown yet, then heals", () => {
  const data = mkdtempSync(join(tmpdir(), "tupelo-"));
  for (const garbage of ["{broken", "null", "42", '{"lines": 7}', ""]) {
    writeFileSync(join(data, "tupelo-s1.json"), garbage);
    assert.deepEqual(lines(todo, { CLAUDE_PLUGIN_DATA: data }), shown, garbage);
    assert.deepEqual(lines(todo, { CLAUDE_PLUGIN_DATA: data }), [], garbage);
  }
  assert.deepEqual(readdirSync(data), ["tupelo-s1.json"]);
});

test("only printed lines are remembered", () => {
  const env = { CLAUDE_PLUGIN_DATA: mkdtempSync(join(tmpdir(), "tupelo-")) };
  const event = write("a.c", code(7, (i) => `// TODO d${i}`));
  const all = [0, 1, 2, 3, 4, 5, 6].map((i) => finding("a.c", "TODO", `TODO d${i}`));
  assert.deepEqual(lines(event, env), [...all.slice(0, 4), "... and 3 more"]);
  assert.deepEqual(lines(event, env), all.slice(4));
  assert.deepEqual(lines(event, env), []);
});