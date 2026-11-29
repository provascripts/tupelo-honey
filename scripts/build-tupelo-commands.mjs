#!/usr/bin/env node
// We generate workspace skills and plugin bundles from the Claude Opah workflow
// and craft skills. Both mode names share one runner per bundle. Left out on
// purpose: hook and badge emulation on hosts without a native adapter.
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const craft = ["craft-design", "craft-code", "craft-review", "craft-verify"];
const plugin = "plugins/tupelo-honey";
const locations = {
  agents: ".agents/skills",
  cline: ".clinerules/skills",
  copilot: ".github/skills",
  cursor: ".cursor/skills",
  gemini: ".agents/skills",
  kiro: ".kiro/skills",
  qoder: ".qoder/skills",
  windsurf: ".windsurf/skills",
};
const read = path => readFileSync(join(root, path), "utf8").replaceAll("\r\n", "\n");

/* Read a craft skill and the references it opens relative to SKILL.md. */
function* skillFiles(source, target) {
  for (const entry of readdirSync(join(root, source), { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const from = `${source}/${entry.name}`, to = `${target}/${entry.name}`;
    if (entry.isDirectory()) yield* skillFiles(from, to);
    else if (entry.isFile()) yield [to, read(from)];
  }
}

/* Render the same command set at the host's documented discovery path.
 * Gemini also needs TOML entries to expose the three names as slash commands. */
function commandFiles(host, home = locations[host], commandsOnly = false) {
  // Opah's measuring loop stays in the canonical Claude skill.
  const files = new Map();
  const opah = read("tupelo-skills/opah/SKILL.md");
  const body = opah.slice(opah.indexOf("# opah:")).replace(
    "This command runs only when the user types it.",
    "Run this workflow only when the user explicitly invokes Opah. Do not start it merely because the skill is suggested or loaded."
  ).replace(": $ARGUMENTS", " in their request. If they did not name a target, ask before running anything.");
  if (!body.startsWith("# opah:") || body.includes("$ARGUMENTS") || !body.includes("explicitly invokes Opah"))
    throw new Error("Cannot render the portable Opah workflow from tupelo-skills/opah/SKILL.md");

  // Only the mode command loads the runner. Its absolute path comes from the
  // loaded skill, not the workspace or any words supplied by the user.
  const commands = new Map([["opah", ["Measure and optimize a named load, only on request.", body]]]);
  for (const name of ["tupelo", "honey"]) commands.set(name, ["Set the Honey project mode or default, only on request.", `# ${name}: set Honey's intensity

Run this only when the user explicitly invokes the command. Both names share
Honey's state. Accept one of \`lite\`, \`full\`, \`off\`, \`ultra\`, or \`default\`
followed by one of those modes, ignoring case and extra spaces. No words selects \`full\`.

Run Node with the absolute path of \`tupelo/scripts/tupelo-mode.mjs\` next to
these skills (the \`tupelo\` skill contains the runner). Use the current project's
working directory. Pass only the literal, validated mode words as separate
arguments; if using a shell, quote the runner path and each word for that shell.
Do not run anything for other input: show \`usage: /${name} [lite|full|off|ultra]\`
or \`/${name} default <mode>\` and leave state unchanged.

Report the command output or failure. For a project change, apply the selected
chat intensity in this conversation. A default change does not replace a
project override. The runner persists the same state as Claude Code and Pi;
without a host hook, a later conversation does not automatically read it.
At every setting, keep the writing profile and checks where the host loads them.
`]);

  // Keep commands user-invocable even on hosts that understand only part of
  // Agent Skills frontmatter. Codex uses its own explicit-invocation policy.
  for (const [name, [description, instructions]] of commands) {
    // These release mirrors already have upstream Honey. Do not shadow it.
    if (name === "honey" && (host === "hermes" || host === "openclaw")) continue;
    const directory = `${home}/${name}`;
    // Devin reads triggers in both its plugin and the shared workspace layout.
    const metadata = host === "agents" || host === "gemini" ? "triggers: [user]\n" :
      host === "hermes" ? `version: ${JSON.stringify(JSON.parse(read(".claude-plugin/plugin.json")).version)}\n` : "";
    files.set(`${directory}/SKILL.md`, `---\nname: ${name}\ndescription: ${description}\n${metadata}disable-model-invocation: true\n---\n\n${instructions}`);
    if (host === "agents" || host === "gemini")
      files.set(`${directory}/agents/openai.yaml`, "policy:\n  allow_implicit_invocation: false\n");
    if (host === "gemini") {
      const prompt = name === "opah" ? instructions :
        `The user invoked /${name}. Load .agents/skills/${name}/SKILL.md and follow it for the arguments below.`;
      // A template is data here, not a Gemini shell or file inclusion.
      if (/[!@]\{/.test(prompt)) throw new Error(`Gemini /${name} contains a shell or file inclusion`);
      files.set(`.gemini/commands/${name}.toml`,
        `description = ${JSON.stringify(description)}\nprompt = ${JSON.stringify(prompt + "\n\nUser arguments: {{args}}\n")}\n`);
    }
  }
  // A workspace can be an ES module package. Use .cjs so Node does not
  // reinterpret Honey's CommonJS state program under that package.json.
  const runner = read("hooks/tupelo-mode.mjs");
  if (!runner.includes('new URL("./honey-state.js", import.meta.url)'))
    throw new Error("The portable runner no longer finds Honey's state program");
  files.set(`${home}/tupelo/scripts/tupelo-mode.mjs`, runner.replace("./honey-state.js", "./honey-state.cjs"));
  files.set(`${home}/tupelo/scripts/honey-state.cjs`, read("hooks/honey-state.js"));
  // The runner is Honey's code and the craft skills quote antirez, so the
  // notices travel inside our own tupelo skill, never over the workspace's.
  for (const notice of ["LICENSE", "NOTICE"]) files.set(`${home}/tupelo/${notice}`, read(notice));
  if (!commandsOnly) {
    for (const name of craft) for (const entry of skillFiles(`tupelo-skills/${name}`, `${home}/${name}`))
      files.set(...entry);
  }
  return files;
}

/* Check or write the generated files. Before an install we refuse conflicts
 * across the whole command set so a collision does not leave half a bundle. */
function update(files, workspace, check, install) {
  const changed = [];
  for (const [path, contents] of files) {
    const target = join(workspace, path);
    let current;
    try { current = readFileSync(target, "utf8").replaceAll("\r\n", "\n"); }
    catch (error) { if (error.code !== "ENOENT") throw error; }
    if (current === contents) continue;
    if (install && current !== undefined) throw new Error(`Refusing to overwrite ${target}`);
    changed.push([path, target, contents]);
  }
  if (check && changed.length) throw new Error(`Out of sync; run node scripts/build-tupelo-commands.mjs:\n${changed.map(([path]) => path).join("\n")}`);
  for (const [, target, contents] of changed) {
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, contents, install ? { flag: "wx" } : undefined);
  }
}

const [option, host, destination, extra] = process.argv.slice(2);
if (option === "--install" && Object.hasOwn(locations, host) && destination && !extra) {
  const workspace = resolve(destination);
  if (!statSync(workspace).isDirectory()) throw new Error(`Not a workspace directory: ${workspace}`);
  update(commandFiles(host), workspace, false, true);
  console.log(`Tupelo commands ready for ${host} in ${workspace}`);
} else if (option === undefined || (option === "--check" && host === undefined)) {
  const files = commandFiles("agents", `${plugin}/skills`);
  // The checkout itself should work as a workspace without a setup step.
  const mirrors = {
    agents: locations.agents, cline: locations.cline, copilot: locations.copilot, cursor: locations.cursor,
    qoder: locations.qoder, windsurf: locations.windsurf,
    hermes: ".hermes/skills", openclaw: ".openclaw/skills",
  };
  for (const [host, home] of Object.entries(mirrors)) {
    for (const entry of commandFiles(host, home, true)) files.set(...entry);
  }
  // Plugin identities come from Claude; only the paths and host features differ.
  const { name, version, description, author, license, homepage, repository } = JSON.parse(read(".claude-plugin/plugin.json"));
  const manifest = { name, version, description, author, license, homepage, repository };
  const render = data => JSON.stringify(data, null, 2) + "\n";
  for (const host of ["codex", "antigravity", "claude", "devin", "kimi", "qoder"]) {
    files.set(`${plugin}/.${host}-plugin/plugin.json`, render({ ...manifest, skills: "./skills/" }));
    if (host === "claude") continue;
    const extra = host === "kimi" ? {
      interface: { displayName: "Tupelo Honey", shortDescription: "Opah, Honey modes and craft skills." },
      systemPromptPath: "./AGENTS.md",
    } : host === "qoder" ? { rules: "./.qoder/rules/" } : {};
    files.set(`.${host}-plugin/plugin.json`, render({ ...manifest, skills: `./${plugin}/skills/`, ...extra }));
  }
  files.set("gemini-extension.json", render({ name, version, description, contextFileName: "AGENTS.md" }));

  // Codex and Grok need the skill-only bundle; Claude needs its native hooks.
  for (const host of ["claude", "agents", "grok"]) {
    const path = `.${host === "agents" ? "agents/plugins" : host + "-plugin"}/marketplace.json`;
    const marketplace = JSON.parse(read(path));
    marketplace.name = author.name;
    if (marketplace.metadata) marketplace.metadata.version = version;
    (marketplace.metadata ?? marketplace).description = description;
    const entry = marketplace.plugins.find(entry => entry.name === name);
    entry.description = description;
    if (host === "claude") entry.version = version;
    marketplace.plugins = [entry, ...marketplace.plugins.filter(other => other !== entry)];
    files.set(path, render(marketplace));
  }
  const packageManifest = JSON.parse(read("package.json"));
  files.set("package.json", render({ ...packageManifest, description }));
  // Honey's skills also leave the root: plugins/honey for Codex, ./skills for
  // Grok's honey entry, and the OpenCode copy of skills/.
  for (const bundle of [plugin, "plugins/honey", "skills/honey"])
    for (const notice of ["LICENSE", "NOTICE"]) files.set(`${bundle}/${notice}`, read(notice));
  update(files, root, option === "--check", false);
} else {
  console.error(`Usage: node scripts/build-tupelo-commands.mjs [--check | --install <${Object.keys(locations).join("|")}> <workspace>]`);
  process.exitCode = 2;
}
