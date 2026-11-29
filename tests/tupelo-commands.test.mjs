/* A host can discover a skill whose runner cannot start. Exercise the same
 * package paths that hosts discover and run the generated code in a workspace. */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = fileURLToPath(new URL("../", import.meta.url));
const builder = join(root, "scripts/build-tupelo-commands.mjs");
const plugin = "plugins/tupelo-honey";
const commands = ["opah", "tupelo", "honey"];
const craft = ["craft-code", "craft-design", "craft-review", "craft-verify"];
const repository = "https://github.com/provascripts/tupelo-honey";
const hosts = {
  agents: ".agents/skills", gemini: ".agents/skills", cline: ".clinerules/skills",
  copilot: ".github/skills", cursor: ".cursor/skills", kiro: ".kiro/skills",
  qoder: ".qoder/skills", windsurf: ".windsurf/skills",
};
const read = path => readFileSync(path, "utf8").replaceAll("\r\n", "\n");
const run = (args, options) => spawnSync(process.execPath, args, { encoding: "utf8", ...options });

// Use a space so shell-independent callers must handle the path as one argument.
function workspace(t) {
  const path = mkdtempSync(join(tmpdir(), "tupelo commands "));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  return path;
}
for (const directory of [".agents", ".clinerules", ".cursor", ".github", ".qoder", ".windsurf", ".hermes", ".openclaw"]) {
  test(`${directory} ships the workspace commands, not just a rule or installer`, () => {
    const location = join(root, directory, "skills");
    for (const name of ["opah", "tupelo"])
      assert.match(read(join(location, name, "SKILL.md")), /^disable-model-invocation: true$/m);
    const honey = read(join(location, "honey/SKILL.md"));
    if (directory === ".hermes" || directory === ".openclaw") {
      assert.match(honey, /explicitly invokes `\/honey`/);
      assert.match(honey, /\.\.\/tupelo\/SKILL\.md/);
      assert.match(honey, /Write less code and say less about it/);
    } else
      assert.match(honey, /^disable-model-invocation: true$/m);
    for (const script of ["tupelo-mode.mjs", "honey-state.cjs"])
      assert.equal(read(join(location, "tupelo/scripts", script)),
        read(join(root, plugin, "skills/tupelo/scripts", script)));
  });
}


test("plugin manifests point to the generated skills and the fork's repository", () => {
  const checked = run([builder, "--check"]);
  assert.equal(checked.status, 0, checked.stderr);
  const marketplace = JSON.parse(read(join(root, ".agents/plugins/marketplace.json")));
  assert.equal(marketplace.plugins.find(entry => entry.name === "tupelo-honey").source.path, `./${plugin}`);
  const grok = JSON.parse(read(join(root, ".grok-plugin/marketplace.json")));
  assert.equal(grok.plugins.find(entry => entry.name === "tupelo-honey").source, `./${plugin}`);
  const claude = JSON.parse(read(join(root, ".claude-plugin/plugin.json")));
  assert.equal(claude.repository, repository);
  for (const host of ["codex", "antigravity", "claude", "devin", "kimi", "qoder"]) {
    const manifest = JSON.parse(read(join(root, plugin, `.${host}-plugin/plugin.json`)));
    assert.equal(manifest.name, "tupelo-honey");
    assert.equal(manifest.repository, repository);
    assert.equal(manifest.homepage, repository);
    assert.equal(manifest.skills, "./skills/");
  }
  for (const name of commands) {
    for (const location of [hosts.agents, `${plugin}/skills`])
      assert.match(read(join(root, location, name, "SKILL.md")), /^triggers: \[user\]$/m);
  }
  const original = read(join(root, "tupelo-skills/opah/SKILL.md"));
  const loop = original.slice(original.indexOf("## Before we touch the code"));
  const opah = read(join(root, plugin, "skills/opah/SKILL.md"));
  assert.ok(opah.endsWith(loop));
  assert.doesNotMatch(opah, /\$ARGUMENTS/);
});

test("all Tupelo distribution manifests use the exact release description", () => {
  const description = "Write less code and craft dense source files with antirez-style comments, deep modules (Ousterhout), Spartan simplicity (Pike/djb), and SQLite-grade verification (Hipp). Built on Honey's reflexive levers and enforced by zero-token hooks; zero chat waste, exact safety paths";
  const json = path => JSON.parse(read(join(root, path)));
  const claude = json(".claude-plugin/plugin.json");
  for (const host of ["claude", "antigravity", "codex", "devin", "kimi", "qoder"]) {
    for (const path of [`.${host}-plugin/plugin.json`, `${plugin}/.${host}-plugin/plugin.json`]) {
      const manifest = json(path);
      assert.equal(manifest.name, "tupelo-honey", path);
      assert.equal(manifest.version, claude.version, path);
      assert.equal(manifest.description, description, path);
      assert.equal(manifest.repository, repository, path);
      assert.deepEqual(manifest.author, claude.author, path);
      if (host !== "claude") {
        const skills = join(root, dirname(path), "..", manifest.skills);
        for (const name of commands) assert.ok(existsSync(join(skills, name, "SKILL.md")), path);
        assert.equal(manifest.hooks, undefined, path);
      }
    }
  }
  const gemini = json("gemini-extension.json");
  assert.equal(gemini.name, "tupelo-honey");
  assert.equal(gemini.version, claude.version);
  assert.equal(gemini.description, description);
  assert.ok(existsSync(join(root, gemini.contextFileName)));
  assert.equal(json("package.json").description, description);
  for (const path of [".claude-plugin/marketplace.json", ".agents/plugins/marketplace.json", ".grok-plugin/marketplace.json"]) {
    const market = json(path);
    assert.equal(market.name, "provascripts", path);
    assert.equal((market.metadata ?? market).description, description, path);
    const entry = market.plugins.find(function (plugin) { return plugin.name === "tupelo-honey"; });
    assert.equal(entry.description, description, path);
  }
});

test("Kimi installs Tupelo directly from the release root", () => {
  const manifest = JSON.parse(read(join(root, ".kimi-plugin/plugin.json")));
  const nested = JSON.parse(read(join(root, plugin, ".kimi-plugin/plugin.json")));
  assert.equal(manifest.name, "tupelo-honey");
  assert.equal(manifest.version, nested.version);
  assert.equal(manifest.repository, repository);
  assert.equal(manifest.homepage, repository);
  assert.equal(manifest.interface.displayName, "Tupelo Honey");
  assert.equal(manifest.skills, `./${plugin}/skills/`);
  for (const name of commands)
    assert.equal(read(join(root, manifest.skills, name, "SKILL.md")),
      read(join(root, plugin, nested.skills, name, "SKILL.md")));
  assert.equal(manifest.systemPromptPath, "./AGENTS.md");
  assert.ok(existsSync(join(root, manifest.systemPromptPath)));
});

for (const [host, location] of Object.entries(hosts)) {
  test(`${host} gets explicit commands, their runner and the craft references`, t => {
    const path = workspace(t);
    const install = () => run([builder, "--install", host, path]);
    const first = install();
    assert.equal(first.status, 0, first.stderr);
    const second = install();
    assert.equal(second.status, 0, second.stderr);
    for (const command of commands) {
      const directory = join(path, location, command);
      assert.match(read(join(directory, "SKILL.md")), /^disable-model-invocation: true$/m);
      if (location === hosts.agents)
        assert.match(read(join(directory, "agents/openai.yaml")), /^  allow_implicit_invocation: false$/m);
      if (host === "gemini") {
        const toml = read(join(path, ".gemini/commands", `${command}.toml`));
        const prompt = JSON.parse(toml.match(/^prompt = (.*)$/m)[1]);
        assert.match(prompt, /\{\{args\}\}/);
        assert.doesNotMatch(prompt, /\$ARGUMENTS/);
      }
    }
    for (const name of craft) assert.ok(existsSync(join(path, location, name, "SKILL.md")));
    assert.equal(read(join(path, location, "craft-verify/references/fault-injection-c.md")),
      read(join(root, "tupelo-skills/craft-verify/references/fault-injection-c.md")));
    assert.ok(existsSync(join(path, location, "tupelo/scripts/tupelo-mode.mjs")));
    for (const notice of ["LICENSE", "NOTICE"])
      assert.equal(read(join(path, location, "tupelo", notice)), read(join(root, notice)));
  });
}

// OpenCode receives single SKILL.md files, not whole folders.
test("the OpenCode install brings LICENSE and NOTICE with Honey's skills", t => {
  const home = workspace(t), config = join(home, "config");
  mkdirSync(join(config, "opencode"), { recursive: true });
  const env = { ...process.env, HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: config,
    CLAUDE_CONFIG_DIR: join(home, "claude") };
  const result = run([join(root, "bin/install.js"), "--only", "opencode", "--yes"], { cwd: home, env });
  assert.equal(result.status, 0, result.stderr);
  for (const notice of ["LICENSE", "NOTICE"])
    assert.equal(read(join(config, "opencode/skills/honey", notice)), read(join(root, notice)));
});

// A copy that leaves the repository root keeps the license it is under.
test("every bundle and command set carries LICENSE and NOTICE", () => {
  const bundles = ["plugins/tupelo-honey", "plugins/honey", "skills/honey", "plugins/honey/skills/honey",
    ...[".agents", ".clinerules", ".cursor", ".github", ".qoder", ".windsurf", ".hermes", ".openclaw"]
      .map(home => `${home}/skills/tupelo`)];
  for (const bundle of bundles) for (const notice of ["LICENSE", "NOTICE"])
    assert.equal(read(join(root, bundle, notice)), read(join(root, notice)), `${bundle}/${notice}`);
});

test("the generated runner shares state in an ES module workspace and rejects invalid words", t => {
  const cwd = workspace(t);
  writeFileSync(join(cwd, "package.json"), '{"type":"module"}');
  const installed = run([builder, "--install", "agents", cwd]);
  assert.equal(installed.status, 0, installed.stderr);
  const config = join(cwd, "config home");
  const env = { ...process.env, CLAUDE_CONFIG_DIR: config };
  const runner = join(cwd, hosts.agents, "tupelo/scripts/tupelo-mode.mjs");
  const set = (...words) => run([runner, ...words], { cwd, env });
  const upstream = join(root, "hooks/honey-state.js");
  const mode = () => run([upstream, "get"], { cwd, env }).stdout.trim();
  const def = set("default", "ultra");
  assert.equal(def.status, 0, def.stderr);
  assert.equal(mode(), "ultra");
  const off = set("off");
  assert.equal(off.status, 0, off.stderr);
  assert.equal(mode(), "off");
  for (const words of [["of"], ["default", "invalid"], ["full", "extra"]]) {
    const rejected = set(...words);
    assert.equal(rejected.status, 2, rejected.stderr);
    assert.match(rejected.stderr, /usage:/);
    assert.equal(mode(), "off");
  }
});

test("a conflicting skill is preserved and the install writes no other command", t => {
  const path = workspace(t);
  const existing = join(path, hosts.agents, "honey/SKILL.md");
  mkdirSync(dirname(existing), { recursive: true });
  writeFileSync(existing, "Local Honey skill\n");
  const result = run([builder, "--install", "agents", path]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Refusing to overwrite/);
  assert.equal(read(existing), "Local Honey skill\n");
  assert.ok(!existsSync(join(path, hosts.agents, "opah")));
});
