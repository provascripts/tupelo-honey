#!/usr/bin/env node
// Unified tupelo-honey installer. Detects installed coding agents and runs each one's
// native install pathway: plugin-marketplace / extension commands for CLI agents,
// and generated rule-file copies for editor agents (with --with-init).
//
// Run in a terminal with no flags, it launches an interactive wizard that asks
// which agents to set up, whether to wire the CO₂ statusline badge, whether to
// drop per-repo rule files, and the default Honey mode. Non-TTY runs (CI / pipes)
// and any explicit flag fall back to the auto-detect install below.
//
// Flags (mirror the reference installers):
//   --all          full install: detected CLI agents + statusline (default)
//   --minimal      CLI/plugin installs only; skip the statusline wiring
//   --only <id>    restrict to one agent id (repeatable)
//   --with-init    also drop per-repo rule files into the current directory
//   --yes, -y      skip the wizard; run the non-interactive auto-detect install
//   --dry-run      print every action without executing it
//   --list         show the agent matrix and detection status, then exit
//   --uninstall    remove tupelo-honey from detected agents
//   --help         this message
"use strict";

const cp = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const REPO = path.resolve(__dirname, "..");
const { NAMES: OPENCLAW_SKILLS } = require("../scripts/build-openclaw-skills");
const SLUG = "provascripts/tupelo-honey";
const URL = "https://github.com/" + SLUG;
// The marketplace in .claude-plugin/ and .agents/plugins/ is named after the
// repository owner; every plugin manager below installs this one entry.
const MARKETPLACE = "provascripts";
const PLUGIN = "tupelo-honey@" + MARKETPLACE;
const HOME = os.homedir();
const CLAUDE_DIR = process.env.CLAUDE_CONFIG_DIR || path.join(HOME, ".claude");
const OPENCODE_DIR = path.join(process.env.XDG_CONFIG_HOME || path.join(HOME, ".config"), "opencode");
// Heading of the generated AGENTS.md — proves a copied file is ours before we delete it.
const MARKER = "Honey (I Shrunk the AI)";

// ---- argv -----------------------------------------------------------------
const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
// These are `let` so the wizard can rewrite them before delegating to install().
let onlyIds = argv.reduce((acc, a, i) => {
  if (a === "--only" && argv[i + 1]) acc.push(argv[i + 1].toLowerCase());
  return acc;
}, []);
const DRY = has("--dry-run");
let MINIMAL = has("--minimal");
let WITH_INIT = has("--with-init");
const YES = has("--yes") || has("-y");
const wanted = (id) => onlyIds.length === 0 || onlyIds.includes(id);

// ---- helpers --------------------------------------------------------------
function which(cmd) {
  try {
    cp.execSync((process.platform === "win32" ? "where " : "command -v ") + cmd, {
      stdio: "ignore",
    });
    return true;
  } catch {
    return false;
  }
}
const dirExists = (p) => {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
};

const note = (m) => console.log(m);
// Every command is best-effort so one missing agent can't abort the run — but the
// count is kept so install() can still exit non-zero (callers, incl. the Mac app,
// read only the exit code).
let failures = 0;
function run(cmd) {
  if (DRY) return note("  [dry-run] $ " + cmd);
  note("  $ " + cmd);
  try {
    cp.execSync(cmd, { stdio: "inherit" });
  } catch (e) {
    failures++;
    note("  ! command failed (continuing): " + cmd);
  }
}
// Delete something we installed. `marker` guards files the user may have authored
// themselves: only remove when the content is Honey's generated copy.
function remove(p, marker) {
  if (DRY) return note("  [dry-run] remove " + p);
  if (marker !== undefined) {
    let body;
    try {
      body = fs.readFileSync(p, "utf8");
    } catch {
      return;
    }
    if (!body.includes(marker)) return note("  kept " + p + " (not Honey's copy)");
  } else if (!fs.existsSync(p)) return;
  fs.rmSync(p, { recursive: true, force: true });
  note("  removed " + p);
}
function copy(srcRel, destAbs) {
  const src = path.join(REPO, srcRel);
  if (DRY) return note("  [dry-run] copy " + srcRel + " -> " + destAbs);
  fs.mkdirSync(path.dirname(destAbs), { recursive: true });
  fs.copyFileSync(src, destAbs);
  note("  copy " + srcRel + " -> " + destAbs);
}
// Copy every skill directory of a mirror, such as .hermes/skills, into the
// host's skills directory. The mirror holds Honey's skills next to opah and
// tupelo, whose runner the honey alias calls, so they go together.
function copySkills(srcRel, destAbs) {
  for (const name of fs.readdirSync(path.join(REPO, srcRel))) {
    const src = path.join(REPO, srcRel, name), dest = path.join(destAbs, name);
    if (DRY) { note("  [dry-run] copy " + path.join(srcRel, name) + " -> " + dest); continue; }
    fs.cpSync(src, dest, { recursive: true });
    note("  copy " + path.join(srcRel, name) + " -> " + dest);
  }
}
// Remove the skill directories copySkills placed, and only those.
function removeSkills(srcRel, destAbs) {
  for (const name of fs.readdirSync(path.join(REPO, srcRel))) remove(path.join(destAbs, name));
}
// ---- statusline (Claude Code) ---------------------------------------------
const SL_DIR = path.join(CLAUDE_DIR, "honey");
const SL_PATH = path.join(SL_DIR, "statusline.js");
const settingsPath = path.join(CLAUDE_DIR, "settings.json");

function installStatusline() {
  if (MINIMAL) return;
  copy("hooks/statusline.js", SL_PATH);
  copy("hooks/honey-state.js", path.join(SL_DIR, "honey-state.js"));
  copy("hooks/eco.js", path.join(SL_DIR, "eco.js")); // statusline requires these
  copy("hooks/eco-config.json", path.join(SL_DIR, "eco-config.json"));
  copy("hooks/eco-models.json", path.join(SL_DIR, "eco-models.json"));
  copy("LICENSE", path.join(SL_DIR, "LICENSE"));
  copy("NOTICE", path.join(SL_DIR, "NOTICE")); // the MPL-2.0 notice of the two eco files
  const cmd = 'node "' + SL_PATH + '"';
  if (DRY) return note("  [dry-run] wire statusLine in " + settingsPath);
  let settings = {};
  try {
    settings = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
  } catch {}
  if (settings.statusLine) {
    note("  statusLine already set — add this manually if you want the badge:");
    note('    "statusLine": { "type": "command", "command": ' + JSON.stringify(cmd) + " }");
    return;
  }
  settings.statusLine = { type: "command", command: cmd };
  fs.mkdirSync(CLAUDE_DIR, { recursive: true });
  fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + "\n");
  note("  wired 🍯 statusLine into " + settingsPath);
}
function removeStatusline() {
  if (DRY) return note("  [dry-run] remove statusLine + " + SL_DIR);
  try {
    const settings = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
    if (settings.statusLine && String(settings.statusLine.command || "").includes(SL_PATH)) {
      delete settings.statusLine;
      fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + "\n");
      note("  removed statusLine from settings.json");
    }
  } catch {}
  try {
    fs.rmSync(SL_DIR, { recursive: true, force: true });
  } catch {}
}

// ---- agent matrix ---------------------------------------------------------
// CLI agents install globally via their plugin/extension manager.
const CLI_AGENTS = [
  {
    id: "claude",
    name: "Claude Code",
    detect: () => which("claude") || dirExists(CLAUDE_DIR),
    install: () => {
      run("claude plugin marketplace add " + SLUG);
      run("claude plugin install " + PLUGIN);
      installStatusline();
    },
    // `claude plugin uninstall` drops the plugin but leaves the marketplace
    // registration (settings.json extraKnownMarketplaces + plugins/marketplaces/<name>)
    // and an orphan plugins/cache/<name> — both read as "the plugin is still here".
    uninstall: () => {
      run("claude plugin uninstall " + PLUGIN);
      run("claude plugin marketplace remove " + MARKETPLACE);
      remove(path.join(CLAUDE_DIR, "plugins", "cache", MARKETPLACE));
      remove(path.join(CLAUDE_DIR, ".honey-active")); // default mode flag
      remove(path.join(CLAUDE_DIR, "honey-projects")); // per-project mode flags
      removeStatusline();
    },
  },
  {
    id: "codex",
    name: "Codex",
    detect: () => which("codex") || dirExists(path.join(HOME, ".codex")),
    // `add`, not `install` — Codex's verb, matching its `remove`. Without it the
    // marketplace was registered and the plugin never installed, so the only
    // thing Honey actually delivered to Codex was the AGENTS.md copy below.
    install: () => {
      run("codex plugin marketplace add " + SLUG);
      run("codex plugin add " + PLUGIN);
      copy("AGENTS.md", path.join(HOME, ".codex", "AGENTS.md"));
    },
    // Codex has no `plugin uninstall` — it is `plugin remove`. The install also
    // copies ~/.codex/AGENTS.md, which nothing else cleans up.
    uninstall: () => {
      run("codex plugin remove " + PLUGIN);
      run("codex plugin marketplace remove " + MARKETPLACE);
      remove(path.join(HOME, ".codex", "AGENTS.md"), MARKER);
    },
  },
  {
    id: "omp",
    name: "oh-my-pi (omp)",
    detect: () => which("omp") || dirExists(path.join(HOME, ".omp")),
    // omp reads Claude Code marketplace catalogs (.claude-plugin/marketplace.json)
    // as a fallback, so the Claude Code catalog installs as-is.
    install: () => {
      run("omp plugin marketplace add " + SLUG);
      run("omp plugin install " + PLUGIN);
      copy("AGENTS.md", path.join(HOME, ".omp", "agent", "AGENTS.md"));
    },
    uninstall: () => {
      run("omp plugin uninstall " + PLUGIN);
      run("omp plugin marketplace remove " + MARKETPLACE);
      remove(path.join(HOME, ".omp", "agent", "AGENTS.md"), MARKER);
    },
  },
  {
    id: "copilot",
    name: "GitHub Copilot CLI",
    detect: () => which("copilot"),
    install: () => {
      run("copilot plugin marketplace add " + SLUG);
      run("copilot plugin install " + PLUGIN);
    },
    uninstall: () => run("copilot plugin uninstall " + PLUGIN),
  },
  {
    id: "gemini",
    name: "Gemini CLI",
    detect: () => which("gemini"),
    install: () => run("gemini extensions install " + URL),
    // gemini-extension.json names the extension.
    uninstall: () => run("gemini extensions uninstall tupelo-honey"),
  },
  {
    id: "openclaw",
    name: "OpenClaw",
    detect: () => which("openclaw") || dirExists(path.join(HOME, ".openclaw")),
    // We copy the .openclaw/skills mirror into ~/.openclaw/skills, where
    // OpenClaw reads managed skills. ClawHub serves upstream Honey's skills,
    // not this checkout's, so it is no longer the route.
    install: () => {
      copySkills(path.join(".openclaw", "skills"), path.join(HOME, ".openclaw", "skills"));
      note("  applied on coding tasks; also exposes /honey, /tupelo and /opah");
    },
    uninstall: () => removeSkills(path.join(".openclaw", "skills"), path.join(HOME, ".openclaw", "skills")),
  },
  {
    id: "hermes",
    name: "Hermes Agent",
    detect: () => which("hermes") || dirExists(path.join(HOME, ".hermes")),
    // Native Hermes skills (portable SKILL.md standard) copied into
    // ~/.hermes/skills/. Not always-on: activate with /honey or by asking;
    // workspace AGENTS.md gives per-project always-on.
    install: () => {
      copySkills(path.join(".hermes", "skills"), path.join(HOME, ".hermes", "skills"));
      note("  activate with /honey (or ask); workspace AGENTS.md is always-on");
    },
    uninstall: () => removeSkills(path.join(".hermes", "skills"), path.join(HOME, ".hermes", "skills")),
  },
  {
    id: "opencode",
    name: "OpenCode",
    detect: () => which("opencode") || dirExists(OPENCODE_DIR),
    // Global, not per-repo: OpenCode auto-loads ~/.config/opencode/AGENTS.md for
    // always-on rules and reads native SKILL.md packages from its skills/ dir.
    // Verify with `opencode debug skill` (the earlier per-repo .opencode/AGENTS.md
    // needed an opencode.json `instructions` entry and silently did nothing without one).
    install: () => {
      copy("AGENTS.md", path.join(OPENCODE_DIR, "AGENTS.md"));
      for (const s of OPENCLAW_SKILLS)
        copy(path.join("skills", s, "SKILL.md"), path.join(OPENCODE_DIR, "skills", s, "SKILL.md"));
      // Only SKILL.md files travel, so the honey folder brings the notices
      // for all of them; uninstall removes that folder with its skill.
      for (const notice of ["LICENSE", "NOTICE"])
        copy(path.join("skills", "honey", notice), path.join(OPENCODE_DIR, "skills", "honey", notice));
      note("  always-on via AGENTS.md; check with: opencode debug skill");
    },
    uninstall: () => {
      remove(path.join(OPENCODE_DIR, "AGENTS.md"), MARKER);
      for (const s of OPENCLAW_SKILLS) remove(path.join(OPENCODE_DIR, "skills", s));
    },
  },
];

// Editor agents are configured by dropping a generated rule file into a repo.
const RULE_AGENTS = [
  { id: "cursor", name: "Cursor", src: ".cursor/rules/honey.mdc", dest: ".cursor/rules/honey.mdc" },
  { id: "windsurf", name: "Windsurf", src: ".windsurf/rules/honey.md", dest: ".windsurf/rules/honey.md" },
  { id: "cline", name: "Cline", src: ".clinerules/honey.md", dest: ".clinerules/honey.md" },
  { id: "copilot-editor", name: "Copilot (editor)", src: ".github/copilot-instructions.md", dest: ".github/copilot-instructions.md" },
  { id: "kilo", name: "Kilo Code", src: ".kilo/rules/honey.md", dest: ".kilo/rules/honey.md" },
  { id: "kiro", name: "Kiro", src: ".kiro/steering/honey.md", dest: ".kiro/steering/honey.md" },
  { id: "qoder", name: "Qoder", src: ".qoder/rules/honey.md", dest: ".qoder/rules/honey.md" },
  { id: "antigravity", name: "Antigravity", src: ".agents/rules/honey.md", dest: ".agents/rules/honey.md" },
  { id: "agents", name: "AGENTS.md (Aider/Zed/universal)", src: "AGENTS.md", dest: "AGENTS.md" },
];

// ---- commands -------------------------------------------------------------
function list() {
  note("tupelo-honey agent matrix (cwd: " + process.cwd() + ")\n");
  note("CLI agents (global install):");
  for (const a of CLI_AGENTS) note("  [" + (a.detect() ? "x" : " ") + "] " + a.id.padEnd(16) + a.name);
  note("\nEditor rule files (use --with-init to drop into the current repo):");
  for (const a of RULE_AGENTS) note("      " + a.id.padEnd(16) + a.name + "  (" + a.dest + ")");
}

function install() {
  let any = false;
  note("Installing tupelo-honey…\n");
  for (const a of CLI_AGENTS) {
    if (!wanted(a.id)) continue;
    if (!a.detect() && onlyIds.length === 0) continue; // skip undetected on broad install
    any = true;
    note(a.name + ":");
    a.install();
  }
  if (WITH_INIT || onlyIds.length) {
    const targets = RULE_AGENTS.filter((a) => wanted(a.id));
    if (targets.length) {
      note("\nPer-repo rule files:");
      for (const a of targets) {
        any = true;
        copy(a.src, path.join(process.cwd(), a.dest));
        if (a.post) a.post(process.cwd(), a.dest);
      }
    }
  } else {
    note("\n(tip: re-run with --with-init to drop editor rule files into this repo)");
  }
  if (!any) note("\nNo matching agents detected. See --list, or use --only <id>.");
  note("\nDone." + (DRY ? " (dry-run — nothing was written)" : ""));
  if (failures) {
    note(failures + " command(s) failed — tupelo-honey may be only partly installed.");
    process.exitCode = 1;
  }
}

function uninstall() {
  note("Uninstalling tupelo-honey…\n");
  for (const a of CLI_AGENTS) {
    if (!wanted(a.id)) continue;
    if (!a.detect() && onlyIds.length === 0) continue;
    note(a.name + ":");
    a.uninstall();
  }
  note("\nPer-repo rule files are left in place — delete them manually if you added any.");
  // Deliberately still exit 0: on uninstall a failing command usually just means
  // that piece was already gone.
  if (failures) note(failures + " command(s) reported nothing to remove.");
  note("Done." + (DRY ? " (dry-run)" : ""));
}

function help() {
  note(fs.readFileSync(__filename, "utf8").split("\n").filter((l) => l.startsWith("//")).map((l) => l.slice(3)).join("\n"));
}

// ---- interactive wizard ---------------------------------------------------
const readline = require("readline");

// A readable stream we can prompt on: the real TTY even when stdin is a pipe
// (curl|bash feeds the script through stdin, so /dev/tty is the user's keyboard).
function openTty() {
  if (process.stdin.isTTY) return { stream: process.stdin, close: () => {} };
  if (process.platform !== "win32") {
    try {
      const fd = fs.openSync("/dev/tty", "r");
      const stream = fs.createReadStream(null, { fd });
      return { stream, close: () => { try { fs.closeSync(fd); } catch {} } };
    } catch {}
  }
  return null;
}
function ttyAvailable() {
  if (process.stdin.isTTY) return true;
  if (process.platform === "win32") return false;
  try { fs.closeSync(fs.openSync("/dev/tty", "r")); return true; } catch { return false; }
}

const ask = (rl, q) => new Promise((res) => rl.question(q, (a) => res(a.trim())));
async function askYesNo(rl, q, def) {
  const a = (await ask(rl, q + (def ? " [Y/n] " : " [y/N] "))).toLowerCase();
  if (!a) return def;
  return a[0] === "y";
}

async function wizard() {
  const tty = openTty();
  const rl = readline.createInterface({ input: tty.stream, output: process.stdout });
  rl.on("SIGINT", () => { rl.close(); tty.close(); note("\nAborted."); process.exit(130); });

  note("🍯 tupelo-honey installer\n");
  const agents = [...CLI_AGENTS.map((a) => ({ ...a, kind: "cli" })),
                  ...RULE_AGENTS.map((a) => ({ ...a, kind: "rule" }))];
  const detected = new Set(CLI_AGENTS.filter((a) => a.detect()).map((a) => a.id));
  note("Which coding agents do you use? (detected ones are pre-selected)\n");
  agents.forEach((a, i) => {
    const mark = detected.has(a.id) ? "x" : " ";
    const tag = a.kind === "cli" ? "" : "  (per-repo rule file)";
    note("  " + String(i + 1).padStart(2) + ") [" + mark + "] " + a.name + tag);
  });
  note("\nEnter numbers (e.g. 1,3,5), or `all` / `detected` / blank = detected.");

  let chosen = [];
  for (let tries = 0; tries < 2; tries++) {
    const raw = (await ask(rl, "> ")).toLowerCase();
    if (raw === "all") chosen = agents.map((a) => a.id);
    else if (raw === "" || raw === "detected") chosen = [...detected];
    else {
      chosen = raw.split(",").map((s) => parseInt(s.trim(), 10) - 1)
        .filter((n) => n >= 0 && n < agents.length).map((n) => agents[n].id);
    }
    if (chosen.length) break;
    note("No agents selected — pick at least one.");
  }
  if (!chosen.length) { rl.close(); tty.close(); note("Nothing selected. Exiting."); return; }

  const chosenSet = new Set(chosen);
  const claude = chosenSet.has("claude");
  const editorPicked = RULE_AGENTS.some((a) => chosenSet.has(a.id));

  let statusline = false;
  if (claude) statusline = await askYesNo(rl, "\nWire the 🍯 CO₂ statusline badge into Claude Code?", true);

  let withInit = false;
  if (editorPicked)
    withInit = await askYesNo(rl, "\nDrop editor rule files into this repo (" + process.cwd() + ")?", true);

  let mode = (await ask(rl, "\nDefault Honey mode — lite / full / ultra [full]: ")).toLowerCase();
  if (!["lite", "full", "ultra"].includes(mode)) mode = "full";

  rl.close();
  tty.close();

  // Feed the answers into the existing install() path. Editor agents only ever
  // produce rule files, so they belong in onlyIds *only* when the user opted into
  // dropping them — otherwise install() would copy them off the bare selection.
  const cliIds = new Set(CLI_AGENTS.map((a) => a.id));
  const cliChosen = chosen.filter((id) => cliIds.has(id));
  WITH_INIT = withInit && editorPicked;
  onlyIds = WITH_INIT ? chosen : cliChosen;
  MINIMAL = !statusline;
  if (!onlyIds.length && !WITH_INIT) { note("\nNothing to install."); return; }
  note("");
  install();
  note("\nDefault mode: " + mode);
  run('node "' + path.join(REPO, "hooks", "honey-state.js") + '" set default ' + mode);
}

// ---- dispatch -------------------------------------------------------------
module.exports = { CLI_AGENTS, RULE_AGENTS };
if (require.main === module) {
  const explicit = onlyIds.length || has("--all") || MINIMAL || WITH_INIT || YES;
  if (has("--help")) help();
  else if (has("--list")) list();
  else if (has("--uninstall")) uninstall();
  else if (!explicit && ttyAvailable()) wizard();
  else install();
}
