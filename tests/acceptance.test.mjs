// Acceptance tests of SPEC.md, black box: each case feeds one hook event to
// the program under test and compares the finding lines it prints.
//
//     TUPELO=/path/to/tupelo.mjs node --test acceptance.test.mjs
//
// Cases are rows of data: [name, event, expected finding lines]. The expected
// lines are built with finding(), so the wording of SPEC.md lives in tupelo.test.mjs.

import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { TUPELO, code, edit, finding, lines, post, run, write } from "./tupelo.test.mjs";

// One generated DEBT case per known extension, so the language table is covered.
const FAMILIES = {
  "//": "c h cc cpp hpp java js mjs cjs ts tsx jsx go rs swift kt cs zig php",
  "#": "py sh bash rb pl",
  "--": "sql lua hs",
};
const perExtension = Object.entries(FAMILIES).flatMap(([marker, extensions]) =>
  extensions.split(" ").map((extension) => [
    `DEBT in .${extension}`,
    write(`f.${extension}`, `${marker} TODO gen\n`),
    [finding(`f.${extension}`, "TODO", "TODO gen")],
  ]));

const CASES = [
  ...perExtension,

  // 1. DEBT
  ["trailing comment", write("a.c", "int x; // TODO fix this\n"),
    [finding("a.c", "TODO", "TODO fix this")]],
  ["bare markers", write("a.go", "// XXX one\n// HACK two\n// todo: three\n// TODO\n"),
    ["XXX one", "HACK two", "todo: three", "TODO"].map((text) => finding("a.go", "TODO", text))],
  ["marker must be a whole word", write("a.go", "// TODOS are tracked elsewhere\n// XXXL shirt\n"), []],
  ["marker must start the comment", write("a.go", "// see the TODO list in docs\n"), []],
  ["shortcut without a number", edit("a.py", "x = 1\n", "# shortcut: linear scan; add an index when slow\nx = 1\n"),
    [finding("a.py", "NO-CEILING", "shortcut: linear scan; add an index when slow")]],
  ["shortcut without a trigger", edit("a.py", "x = 1\n", "# shortcut: O(N) scan, fine under 10k entries\nx = 1\n"),
    [finding("a.py", "NO-TRIGGER", "shortcut: O(N) scan, fine under 10k entries")]],
  ["a one-word trigger is no trigger", write("a.py", "# shortcut: fine under 10k entries; later\n"),
    [finding("a.py", "NO-TRIGGER", "shortcut: fine under 10k entries; later")]],
  ["well-formed shortcut", write("a.py", "# shortcut: O(N) scan, fine under ~10k entries; add an index past that.\n"), []],
  ["FIXME without a trigger", write("a.go", "// FIXME: empty keys not handled\n"),
    [finding("a.go", "NO-TRIGGER", "FIXME: empty keys not handled")]],
  ["well-formed FIXME", write("a.go", "// FIXME: empty keys not handled; callers must reject them until fixed.\n"), []],
  ["block comment line", write("a.c", "/**\n * TODO: later\n */\nint x;\n"),
    [finding("a.c", "TODO", "TODO: later")]],
  ["marker inside a string, slash", write("a.js", 'const s = "// TODO not a comment";\n'), []],
  ["marker inside a string, hash", write("a.py", "s = '# TODO not a comment'\n"), []],
  ["escaped quote", write("a.js", 'const s = "a\\"// TODO x";\n'), []],
  ["triple-quoted string", write("a.py", 's = """\n# TODO not a comment\n"""\n'), []],
  ["backtick string", write("a.js", "const s = `\n// TODO not a comment\n`;\n"), []],
  ["unclosed string ends at its line", write("a.js", 'const s = "abc\n// TODO real\n'),
    [finding("a.js", "TODO", "TODO real")]],
  ["shebang is not a comment", write("a.sh", "#!/bin/sh\n# TODO x\n"),
    [finding("a.sh", "TODO", "TODO x")]],
  ["dash family", write("a.sql", "SELECT 1; -- TODO tune\n"),
    [finding("a.sql", "TODO", "TODO tune")]],
  ["upper-case extension", write("A.PY", "# TODO x\n"), [finding("A.PY", "TODO", "TODO x")]],
  ["carriage returns", write("a.c", "// TODO x\r\nfoo();\r\n"), [finding("a.c", "TODO", "TODO x")]],
  ["long excerpt", write("a.c", `// TODO ${"a".repeat(65)}\n`),
    [finding("a.c", "TODO", `TODO ${"a".repeat(52)}...`)]],

  // 2. BACKUP
  ["commented-out code", write("a.js", "// const x = compute();\n// return x;\nfoo();\n"),
    [finding("a.js", "BACKUP", "const x = compute();")]],
  ["one code-like line is not a run", write("a.js", "// const x = compute();\nfoo();\n"), []],
  ["prose is not code", write("a.js", "// Save the next pointer.\n// Then free the node.\nfoo();\n"), []],
  ["trailing comments are not standalone", write("a.js", "a(); // b();\nc(); // d();\n"), []],
  ["list items are prose", write("a.c",
    "/* We leave out\n *   - thread safety, which the caller provides with a lock;\n *   - growth, since a pool is fixed by design;\n */\nint x;\n"), []],
  ["numbered items are prose", write("a.c", "// 1. thread safety, left to the caller;\n// 2. growth, fixed by design;\nx();\n"), []],
  ["a usage example after a colon", write("a.c",
    "/* Example:\n *\n * s = sdsnew(\"foobar\");\n * s = sdstrim(s, \"o\");\n */\nx();\n"), []],
  ["a code line ends the example", write("a.c", "// Old version:\nx();\n// a();\n// b();\ny();\n"),
    [finding("a.c", "BACKUP", "a();")]],
  ["the last comment line before the run decides", write("a.c", "// Example:\n// a();\n\n// b();\n// c();\nx();\n"),
    [finding("a.c", "BACKUP", "b();")]],

  // 3. DROPPED
  ["comment deleted, code kept", edit("a.c", "/* Free the buffer. */\nfree(buf);\n", "free(buf);\n"),
    [finding("a.c", "DROPPED", "Free the buffer.")]],
  ["whitespace does not count as a code change",
    edit("a.c", "    // Save next pointer.\n    next = n->next;\n", "next = n->next;\n"),
    [finding("a.c", "DROPPED", "Save next pointer.")]],
  ["comment reworded", edit("a.c", "// Save next pointer.\nnext = n->next;\n",
    "// Keep the next pointer for the splice below.\nnext = n->next;\n"), []],
  ["comment deleted with its code", edit("a.c", "// Save next pointer.\nnext = n->next;\n", "next = n->prev;\n"), []],
  ["a rewrapped comment keeps its words", edit("a.c", "/* Free the buffer before\n * the next read. */\nfree(buf);\n",
    "/* Free the buffer before the next read. */\nfree(buf);\n"), []],
  ["a rewrap that loses words is a drop", edit("a.c", "/* Free the buffer before\n * the next read. */\nfree(buf);\n",
    "/* Free the buffer. */\nfree(buf);\n"), [finding("a.c", "DROPPED", "Free the buffer before")]],

  // 4. ORPHAN
  ["comment names a removed function",
    edit("a.py", "total = sum_items(rows)\n", "# sum_items skips empty rows\ntotal = add_rows(rows)\n"),
    [finding("a.py", "ORPHAN", "sum_items")]],
  ["camelCase name", edit("a.c", "raxInsert(t);\n", "// raxInsert handles the split\nraxAdd(t);\n"),
    [finding("a.c", "ORPHAN", "raxInsert")]],
  ["name still in the code",
    edit("a.py", "total = sum_items(rows)\n", "# sum_items skips empty rows\ntotal = sum_items(rows, 1)\n"), []],
  ["plain words are not names", edit("a.py", "count = rows\n", "# count the rows\nn = 1\n"), []],

  // 5. HEADER
  ["20 code lines, no opening comment", write("a.py", code(20)),
    [finding("a.py", "HEADER", "no opening comment")]],
  ["19 code lines", write("a.py", code(19)), []],
  ["opening line comment", write("a.py", "# Design notes.\n" + code(20)), []],
  ["opening docstring", write("a.py", '"""Design notes."""\n' + code(20)), []],
  ["opening block comment", write("a.js", "\n/* Design notes. */\n" + code(20, (i) => `f(${i});`)), []],
  ["shebang, then comment", write("a.py", "#!/usr/bin/env python3\n# Design notes.\n" + code(20)), []],
  ["shebang, then code", write("a.sh", "#!/bin/sh\n" + code(20, (i) => `echo ${i}`)),
    [finding("a.sh", "HEADER", "no opening comment")]],
  ["HEADER is for Write only", edit("a.py", "x = 0\n", code(20)), []],

  // DROPPED in a header: moving a contract (check 6) is not a loss.
  ["a contract moved out of a header", edit("a.h", "/* Return 1. */\nint f(void);\n", "int f(void);\n"), []],
  ["a header edit of comments alone", edit("a.h", "/* Return 1.\n * Never fails. */\n", ""), []],
  ["the same edit in a .c drops", edit("a.c", "/* Return 1. */\n", ""), [finding("a.c", "DROPPED", "Return 1.")]],
  ["a section title stays protected", edit("a.h", "/* Exported API. */\nint f(void);\nint g(void);\n",
    "int f(void);\nint g(void);\n"), [finding("a.h", "DROPPED", "Exported API.")]],
  ["a loose header comment stays protected", edit("a.h",
    "/* Layout. */\nstruct s;\n\n/* Return 1. */\nint f(void);\n", "struct s;\n\nint f(void);\n"),
    [finding("a.h", "DROPPED", "Layout.")]],

  // 6. CONTRACT
  ...[1, 2, 3, 4].map((count) => [`a comment above ${count} prototypes`,
    write("a.h", "/* Return 1. */\n" + code(count, (i) => `int f${i}(void);`)),
    count === 1 ? [finding("a.h", "CONTRACT", "Return 1.")] : []]),
  ["a block gives its first comment text", write("a.h",
    "/**\n * Create a pool.\n * Returns NULL on out of memory.\n */\nPool *pool_create(size_t n);\n"),
    [finding("a.h", "CONTRACT", "Create a pool.")]],
  ["a prototype on two lines", write("a.h", "// Join a and b.\nint join(int a,\n         int b);\n"),
    [finding("a.h", "CONTRACT", "Join a and b.")]],
  ["a prototype before #endif", write("a.h", "/* Free t. */\nvoid t_free(T *t);\n#endif\n"),
    [finding("a.h", "CONTRACT", "Free t.")]],
  ["a prototype inside extern C", write("a.h",
    "#ifdef __cplusplus\nextern \"C\" {\n#endif\n\n/* Free t. */\nvoid t_free(T *t);\n\n#ifdef __cplusplus\n}\n#endif\n"),
    [finding("a.h", "CONTRACT", "Free t.")]],
  ["an edit adds a contract", edit("a.h", "int f(void);\n", "/* Return 1. */\nint f(void);\n"),
    [finding("a.h", "CONTRACT", "Return 1.")]],
  ["two contracts in order", write("a.h", "/* One. */\nint f(void);\n/* Two. */\nint g(void);\n"),
    [finding("a.h", "CONTRACT", "One."), finding("a.h", "CONTRACT", "Two.")]],
  ["a blank line before the prototype", write("a.h", "/* Pool API. */\n\nint f(void);\n"), []],
  ["a trailing comment", write("a.h", "int f(void); /* Return 1. */\n"), []],
  ["a typedef", write("a.h", "/* Free callback. */\ntypedef void (*free_fn)(void *p);\n"), []],
  ["a macro", write("a.h", "/* Larger of a and b. */\n#define MAX(a, b) ((a) > (b) ? (a) : (b))\n"), []],
  ["a member of a struct", write("a.h", "typedef struct {\n    /* Called on free. */\n    void (*free)(void *p);\n} T;\n"), []],
  ["an inline definition", write("a.h", "/* Return x. */\nstatic inline int f(int x) { return x; }\n"), []],
  ["a statement in an inline body", write("a.h", "static inline int f(int x) {\n    /* Clamp. */\n    return g(x);\n}\n"), []],
  ["a .c prototype", write("a.c", "/* Return 1. */\nint f(void);\n"), []],
  ["a .hpp prototype", write("a.hpp", "/* Return 1. */\nint f(void);\n"), []],

  // 7. TIED
  ["a test that includes its module", write("test_kv.c", '#include "kv.c"\nint main(void) { return 0; }\n'),
    [finding("test_kv.c", "TIED", '#include "kv.c"')]],
  ["a test that defines a hook", write("dir/test_kv.c",
    "#include \"kv.h\"\nvoid *t_alloc(size_t n)\n{\n    return malloc(n);\n}\nint main(void) { return 0; }\n"),
    [finding("dir/test_kv.c", "TIED", "t_alloc() never called here")]],
  ["a test through the header", write("TEST_KV.C",
    "#include \"kv.h\"\n#define CHECK(c) check_at((c), __LINE__)\nvoid check_at(int ok, int line) { if (!ok) exit(line); }\n" +
    "static int one(void) { return 1; }\nvoid setUp(void) {}\nTEST(add) { CHECK(1); }\nint main(void) { CHECK(one()); return 0; }\n"), []],
  ["the same hook outside a test file", write("kv_test.c", "void *t_alloc(size_t n) { return malloc(n); }\n"), []],

  // Ordering, repetition, volume
  ["HEADER before CONTRACT", write("a.h", code(20, (i) => `int f${i}(void);`) + "\n/* Return 1. */\nint g(void);\n"),
    [finding("a.h", "HEADER", "no opening comment"), finding("a.h", "CONTRACT", "Return 1.")]],
  ["checks in order", write("a.py", code(20) + "# TODO z\n"),
    [finding("a.py", "TODO", "TODO z"), finding("a.py", "HEADER", "no opening comment")]],
  ["pairs in order", post("MultiEdit", { file_path: "a.c", edits: [
    { old_string: "a();", new_string: "// TODO one\na();" },
    { old_string: "b();", new_string: "// TODO two\nb();" }] }),
    [finding("a.c", "TODO", "TODO one"), finding("a.c", "TODO", "TODO two")]],
  ["identical lines once", write("a.c", "// TODO x\n// TODO x\n"), [finding("a.c", "TODO", "TODO x")]],
  ["exactly five findings", write("a.c", code(5, (i) => `// TODO a${i}`)),
    [0, 1, 2, 3, 4].map((i) => finding("a.c", "TODO", `TODO a${i}`))],
  ["seven findings are capped", write("a.c", code(7, (i) => `// TODO a${i}`)),
    [...[0, 1, 2, 3].map((i) => finding("a.c", "TODO", `TODO a${i}`)), "... and 3 more"]],

  // E3: silence
  ["unknown extension", write("notes.txt", "// TODO x\n"), []],
  ["no extension", write("Makefile", "# TODO x\n"), []],
  ["other tool", post("Bash", { file_path: "a.c", content: "// TODO x\n" }), []],
  ["other event", { hook_event_name: "Stop" }, []],
  ["missing new_string", post("Edit", { file_path: "a.c", old_string: "x" }), []],
  ["file_path of the wrong type", post("Write", { file_path: 7, content: "// TODO x\n" }), []],
  ["invalid JSON", "{not json", []],
  ["JSON array", "[1, 2]", []],
  ["empty input", "", []],
];

for (const [name, event, expected] of CASES) {
  test(name, () => assert.deepEqual(lines(event), expected));
}

for (const hookEventName of ["SessionStart", "SubagentStart"]) {
  test(`${hookEventName} prints the profile`, () => {
    const profile = readFileSync(join(dirname(TUPELO), "profile.txt"), "utf8").trimEnd();
    const expected = { hookSpecificOutput: { hookEventName, additionalContext: profile } };
    if (hookEventName === "SessionStart") expected.systemMessage = "tupelo-honey: profile and checks active";
    assert.deepEqual(run({ hook_event_name: hookEventName, session_id: "s1" }), expected);
  });
}

test("session memory shows a line once per session", () => {
  const data = mkdtempSync(join(tmpdir(), "tupelo-"));
  const env = { CLAUDE_PLUGIN_DATA: data };
  const event = write("a.c", "// TODO x\n");
  assert.deepEqual(lines(event, env), [finding("a.c", "TODO", "TODO x")]);
  assert.deepEqual(lines(event, env), []);
  assert.deepEqual(lines({ ...event, session_id: "s2" }, env), [finding("a.c", "TODO", "TODO x")]);
  assert.deepEqual(readdirSync(data).sort(), ["tupelo-s1.json", "tupelo-s2.json"]);
});

test("an unsafe session_id disables the memory and writes no file", () => {
  const root = mkdtempSync(join(tmpdir(), "tupelo-"));
  const data = join(root, "data");
  mkdirSync(data);
  const event = { ...write("a.c", "// TODO x\n"), session_id: "../evil" };
  for (let round = 0; round < 2; round++) {
    assert.deepEqual(lines(event, { CLAUDE_PLUGIN_DATA: data }), [finding("a.c", "TODO", "TODO x")]);
  }
  assert.deepEqual(readdirSync(root), ["data"]);
  assert.deepEqual(readdirSync(data), []);
});