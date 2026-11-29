// We load the JavaScript subset as .mjs to exercise the same adapter on Node
// 22 before its TypeScript loader is available. Pi loads the original via jiti.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { existsSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";

const root = fileURLToPath(new URL("../", import.meta.url));
const directory = mkdtempSync(join(root, "tests/.adapter-"));
const id = randomUUID();
const originalPath = process.env.PATH;
const originalConfig = process.env.CLAUDE_CONFIG_DIR;
// We register cleanup before loading, so a defective adapter cannot strand its fixture.
after(() => {
  rmSync(directory, { recursive: true, force: true });
  rmSync(join(tmpdir(), "tupelo-pi-" + id + ".json"), { force: true });
  process.env.PATH = originalPath;
  if (originalConfig === undefined) delete process.env.CLAUDE_CONFIG_DIR; else process.env.CLAUDE_CONFIG_DIR = originalConfig;
});
cpSync(join(root, "hooks"), join(directory, "hooks"), { recursive: true });
cpSync(join(root, "tupelo-skills/opah"), join(directory, "tupelo-skills/opah"), { recursive: true });
cpSync(join(root, "pi-extension.ts"), join(directory, "adapter.mjs"));
const { default: register } = await import(pathToFileURL(join(directory, "adapter.mjs")));
const handlers = new Map();
process.env.CLAUDE_CONFIG_DIR = directory;
const commands = new Map(), messages = [], prompts = [];
register({
  on: (name, handler) => handlers.set(name, handler),
  registerCommand: (name, command) => commands.set(name, command),
  sendMessage: message => messages.push(message),
  sendUserMessage: message => prompts.push(message),
});
const ctx = { cwd: directory, hasUI: false, sessionManager: { getSessionId: () => id } };

test("adapter registers exactly three handlers", () => {
  assert.deepEqual([...handlers.keys()], ["session_start", "before_agent_start", "tool_result"]);
});
test("adapter shows the Tupelo badge only with a UI", () => {
  handlers.get("session_start")({}, ctx);
  const calls = [];
  handlers.get("session_start")({}, { ...ctx, hasUI: true, ui: { setStatus: (...args) => calls.push(args) } });
  assert.deepEqual(calls, [["tupelo-honey", "🍯 Tupelo:off"]]);
});
test("adapter fills the named system prompt section", () => {
  const event = { systemPromptOptions: { sections: { original: "keep" } } };
  handlers.get("before_agent_start")(event, ctx);
  assert.equal(event.systemPromptOptions.sections.original, "keep");
  assert.ok(event.systemPromptOptions.sections.tupelo_honey.startsWith(
    readFileSync(join(root, "hooks/profile.txt"), "utf8").trimEnd() + "\n\n"));
  assert.match(event.systemPromptOptions.sections.tupelo_honey, /Honey mode: off\./);
});
test("adapter preserves old text: removing only a comment reports DROPPED", () => {
  const content = [{ type: "text", text: "edited" }];
  const event = { toolName: "edit", isError: false, content,
    input: { path: "drop.c", edits: [
      { oldText: "// We keep the cache valid.\nint cache_size;", newText: "int cache_size;" },
      { oldText: "// cache_size owns the count.\nint cache_size;", newText: "// cache_size owns the count.\nint count;" },
    ] } };
  const patch = handlers.get("tool_result")(event, ctx);
  assert.equal(patch.content[0], content[0]);
  assert.match(patch.content[1].text, /\[DROPPED\]/);
  assert.match(patch.content[1].text, /\[ORPHAN\]/);
  assert.deepEqual(Object.keys(patch), ["content"]);
  assert.equal(content.length, 1);
});
test("adapter passes write content and appends HEADER", () => {
  const content = [{ type: "text", text: "written" }, { type: "image", data: "image" }];
  const patch = handlers.get("tool_result")({ toolName: "write", isError: false, content,
    input: { path: "long.c", content: Array.from({ length: 20 }, (_, i) => "int x" + i + ";").join("\n") } }, ctx);
  assert.deepEqual(patch.content.slice(0, 2), content);
  assert.match(patch.content[2].text, /\[HEADER\]/);
});
// Why these paths: Pi drops a leading "@", expands "~" and, on Windows,
// rewrites a Git Bash drive path before it writes, while a plain resolve
// kept "@test_kv.c" as the name, so TIED never saw a test, and an Edit
// reread a file that does not exist.
test("adapter resolves paths as Pi does, so TIED sees the file Pi changed", () => {
  const tied = '#include "kv.h"\n#include "kv.c"\nint main(void) { return kv_count(0); }\n';
  const report = (toolName, input) =>
    handlers.get("tool_result")({ toolName, isError: false, content: [], input }, ctx)?.content.at(-1).text ?? "";
  const edit = path => ({ path, edits: [{ oldText: "kv_count(0)", newText: "kv_count(0)" }] });
  assert.match(report("write", { path: "@test_kv.c", content: tied }), /test_kv\.c: \[TIED\]/);
  writeFileSync(join(directory, "test_kw.c"), tied);
  assert.match(report("edit", edit("@test_kw.c")), /test_kw\.c: \[TIED\]/);
  const home = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE };
  process.env.HOME = process.env.USERPROFILE = directory;
  try {
    writeFileSync(join(directory, "test_kh.c"), tied);
    assert.match(report("edit", edit("~/test_kh.c")), /test_kh\.c: \[TIED\]/);
  } finally {
    for (const [name, value] of Object.entries(home)) if (value === undefined) delete process.env[name]; else process.env[name] = value;
  }
  if (process.platform === "win32") {
    writeFileSync(join(directory, "test_kd.c"), tied);
    const shellPath = "/" + directory[0].toLowerCase() + directory.slice(2).replaceAll("\\", "/") + "/test_kd.c";
    assert.match(report("edit", edit(shellPath)), /test_kd\.c: \[TIED\]/);
  }
});
test("adapter ignores failed and unrelated tools", () => {
  for (const event of [{ toolName: "write", isError: true }, { toolName: "bash", isError: false }]) {
    assert.equal(handlers.get("tool_result")(event, ctx), undefined);
  }
});

test("Pi puts the check launcher first in the shell PATH", () => {
  assert.equal(process.env.PATH.split(delimiter)[0], join(directory, "bin"));
});
test("Honey and Tupelo commands share modes, defaults, completions and persistent state", async () => {
  assert.deepEqual([...commands.keys()], ["honey", "tupelo", "opah"]);
  const honey = commands.get("honey"), tupelo = commands.get("tupelo");
  assert.equal(honey.handler, tupelo.handler);
  for (const command of [honey, tupelo]) {
    assert.deepEqual(command.getArgumentCompletions("default ").map(item => item.value),
      ["default lite", "default full", "default off", "default ultra"]);
    assert.deepEqual(command.getArgumentCompletions("f").map(item => item.value), ["full"]);
    assert.equal(command.getArgumentCompletions("xyz"), null);
  }
  const contextFor = cwd => {
    const event = { systemPromptOptions: { sections: {} } };
    handlers.get("before_agent_start")(event, { ...ctx, cwd });
    return event.systemPromptOptions.sections.tupelo_honey;
  };
  const reply = () => messages.at(-1);
  await honey.handler("default full", ctx);
  assert.equal(readFileSync(join(directory, ".honey-active"), "utf8"), "full\n");
  await tupelo.handler("lite", ctx);
  assert.match(contextFor(directory), /Honey mode: lite\./);
  // A child directory inherits the nearest override, so we use a separate project.
  const second = mkdtempSync(join(tmpdir(), "tupelo-project-"));
  try {
    assert.match(contextFor(second), /Honey mode: full\./);
    await honey.handler("off", { ...ctx, cwd: second });
    assert.match(contextFor(second), /Honey mode: off\./);
    assert.match(contextFor(directory), /Honey mode: lite\./);
    await tupelo.handler("default off", ctx);
    assert.equal(existsSync(join(directory, ".honey-active")), false);
    assert.match(contextFor(directory), /Honey mode: lite\./);
    await honey.handler(" full ", ctx);
    assert.match(contextFor(directory), /Honey mode: full\./);
    assert.ok(contextFor(directory).startsWith(readFileSync(join(root, "hooks/profile.txt"), "utf8").trimEnd()));
    const before = messages.length;
    for (const argument of ["xyz", "full off", "default", "default xyz", "default full extra", "of"]) {
      await honey.handler(argument, ctx);
      assert.match(reply().content, /^usage:/);
      assert.match(contextFor(directory), /Honey mode: full\./);
    }
    assert.equal(messages.length, before + 6);
    assert.equal(reply().customType, "tupelo-honey");
    assert.equal(reply().display, true);
    const status = [];
    await tupelo.handler("ultra", { ...ctx, hasUI: true, ui: { setStatus: (...args) => status.push(args) } });
    assert.deepEqual(status, [["tupelo-honey", "🍯 Tupelo:ultra"]]);
    assert.match(contextFor(directory), /Honey mode: ultra\./);
  } finally { rmSync(second, { recursive: true, force: true }); }
});
test("Opah starts a turn with the shared workflow only on explicit invocation", async () => {
  assert.deepEqual(prompts, []);
  const command = commands.get("opah");
  await command.handler(" ", ctx);
  assert.match(messages.at(-1).content, /^usage: \/opah/);
  assert.deepEqual(prompts, []);

  const request = 'Tune parse("$&") for 100k records\nGoal: under 1 s.';
  await command.handler(request, ctx);
  assert.equal(prompts.length, 1);
  assert.match(prompts[0], /Measure the code as it is\./);
  assert.match(prompts[0], /Keep the change only if the tests pass/);
  assert.ok(prompts[0].includes(request));
  assert.doesNotMatch(prompts[0], /disable-model-invocation|\$ARGUMENTS/);

  const event = { systemPromptOptions: { sections: {} } };
  handlers.get("before_agent_start")(event, ctx);
  assert.doesNotMatch(event.systemPromptOptions.sections.tupelo_honey, /opah|benchmark/i);
});
test("mode commands match a seeded project/default reference model", async () => {
  let seed = 521, project = "ultra", fallback = "off";
  const modes = ["lite", "full", "off"];
  const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0);
  for (let step = 0; step < 18; step++) {
    const global = (next() >>> 8) % 2 === 0, value = modes[next() % modes.length];
    await commands.get(step % 2 ? "honey" : "tupelo").handler((global ? "default " : "") + value, ctx);
    if (global) fallback = value; else project = value;
    const event = { systemPromptOptions: { sections: {} } };
    handlers.get("before_agent_start")(event, ctx);
    assert.ok(event.systemPromptOptions.sections.tupelo_honey.includes("Honey mode: " + project + "."));
    assert.equal(existsSync(join(directory, ".honey-active")) ? readFileSync(join(directory, ".honey-active"), "utf8").trim() : "off", fallback);
  }
});
test("a failed mode write reaches Pi and preserves the previous project mode", async () => {
  const config = process.env.CLAUDE_CONFIG_DIR;
  const blocked = join(directory, "blocked-config");
  writeFileSync(blocked, "a file blocks the configuration directory");
  process.env.CLAUDE_CONFIG_DIR = blocked;
  try {
    await assert.rejects(() => commands.get("honey").handler("full", ctx), /Error|ENOTDIR|EEXIST/);
    const failedDelete = join(directory, "failed-delete");
    mkdirSync(join(failedDelete, ".honey-active"), { recursive: true });
    process.env.CLAUDE_CONFIG_DIR = failedDelete;
    await assert.rejects(() => commands.get("tupelo").handler("default off", ctx), /could not be cleared/);
  } finally { process.env.CLAUDE_CONFIG_DIR = config; }
});

test("adapter turns child exit 1 into an Error with the first stderr line", () => {
  const file = join(directory, "hooks/tupelo.mjs");
  writeFileSync(file, 'throw new Error("injected defect");\n');
  const result = spawnSync(process.execPath, [file], { encoding: "utf8" });
  assert.equal(result.status, 1);
  const first = result.stderr.split("\n")[0];
  assert.throws(() => handlers.get("before_agent_start")({ systemPromptOptions: { sections: {} } }, ctx),
    (error) => error instanceof Error && error.message === first);
});