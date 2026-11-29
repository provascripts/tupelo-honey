// See design notes in hooks/tupelo.mjs. To share the hook contract with Pi,
// we translate its two built-in editing tools and keep session memory in
// the temporary directory. Honey owns project overrides and global defaults;
// both command names use its existing state program and file format.
// We assume the Pi 1.7.0 event and tool schemas.
// Left out on purpose: other editing tools and a second mode store.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve, delimiter } from "node:path";
import { fileURLToPath } from "node:url";
import honey from "./hooks/honey-state.js";
import { modeArgs, USAGE } from "./hooks/tupelo-mode.mjs";

// WARNING: these keys are MODES in hooks/tupelo-mode.mjs; a new mode goes in both.
const CHAT = {
  lite: "Keep explanations and trade-offs. Answer first and preserve exact commands, names and errors.",
  full: "Answer first. Use terse fragments, drop filler and keep complete words. Give context when correctness needs it.",
  off: "Use ordinary detail in chat. Keep the antirez writing profile and all seven checks active.",
  ultra: "Give the answer with the minimum explanation needed for correctness and name the main edge case.",
};
function mode(cwd) {
  const value = honey.readMode(cwd) || "off";
  return Object.hasOwn(CHAT, value) ? value : "full";
}

/* To keep both hosts on the same checks and state, we run their programs
 * synchronously. We return event context or raw command output. Process
 * failures reach Pi as an Error; the child owns its files and Pi its reporting. */
function run(event, args = [], cwd) {
  const program = fileURLToPath(new URL(args.length ? "./hooks/honey-state.js" : "./hooks/tupelo.mjs", import.meta.url));
  const result = spawnSync(process.execPath, [program, ...args], {
    input: args.length ? undefined : JSON.stringify(event), cwd,
    encoding: "utf8",
    env: { ...process.env, CLAUDE_PLUGIN_DATA: tmpdir(), CLAUDE_PROJECT_DIR: cwd || process.cwd() },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.split("\n")[0] || "tupelo-honey: child process failed");
  if (args.length || result.stdout === "") return result.stdout;
  return JSON.parse(result.stdout).hookSpecificOutput.additionalContext;
}

/* Resolve a tool's path the way Pi does before it touches the file
 * (resolveToCwd in dist/core/tools/path-utils.js of Pi 1.7.0), so the checks
 * read the file Pi wrote and see its real name: with "@test_kv.c" a plain
 * resolve names a file "@test_kv.c", which is no test and does not exist. */
function piPath(path, cwd) {
  // 1: Unicode spaces become spaces, and a leading "@" goes.
  let name = path.replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, " ");
  if (name.startsWith("@")) name = name.slice(1);
  // 2: On Windows a Git Bash, MSYS, Cygwin or WSL drive path, /c/x, becomes C:\x.
  const drive = process.platform === "win32" && !name.includes("\\") &&
    name.match(/^\/(?:mnt\/|cygdrive\/)?([a-z])(?:\/(.*))?$/i);
  if (drive) name = drive[1].toUpperCase() + ":\\" + (drive[2] ?? "").replaceAll("/", "\\");
  // 3: "~" names the home directory, and a file URL names its file.
  if (name === "~") return homedir();
  if (name.startsWith("~/") || (process.platform === "win32" && name.startsWith("~\\")))
    return join(homedir(), name.slice(2));
  if (name.startsWith("file://")) name = fileURLToPath(name);
  return resolve(cwd, name);
}

export default function (pi) {
  // 1. We expose the check CLI and share Honey's state between both aliases.
  process.env.PATH = fileURLToPath(new URL("./bin", import.meta.url)) + delimiter + process.env.PATH;
  const updateStatus = ctx => {
    if (ctx.hasUI) ctx.ui.setStatus("tupelo-honey", `🍯 Tupelo:${mode(ctx.cwd)}`);
  };
  const handler = async (line, ctx) => {
    // The same rule as Claude's /tupelo: a rejected command changes nothing.
    const args = modeArgs(line);
    let text = USAGE;
    if (args !== null) {
      const changed = run(undefined, ["set", ...args], ctx.cwd).trim();
      // Since upstream ignores unlink failures, we verify default-off before reporting success.
      if (args[0] === "default" && args[1] === "off" && existsSync(honey.globalFlag()))
        throw new Error("tupelo-honey: the Honey default could not be cleared");
      text = "🍯 Honey " + changed + "; effective mode: " + mode(ctx.cwd) + ".";
      updateStatus(ctx);
    }
    pi.sendMessage({ customType: "tupelo-honey", content: text, display: true });
  };
  for (const name of ["honey", "tupelo"]) pi.registerCommand(name, {
    description: "Set this project's Honey intensity, or set the global default",
    getArgumentCompletions(prefix) {
      const choices = [...Object.keys(CHAT), "default", ...Object.keys(CHAT).map(value => "default " + value)]
        .filter(value => value.startsWith(prefix)).map(value => ({ value, label: value }));
      return choices.length ? choices : null;
    },
    handler,
  });
  pi.registerCommand("opah", {
    description: "Measure and optimize the code you name",
    async handler(line) {
      const request = line.trim();
      if (!request) {
        pi.sendMessage({ customType: "tupelo-honey", content: "usage: /opah <what to speed up> [load] [goal]", display: true });
        return;
      }
      // Claude expands its argument placeholder. Pi sends the workflow and the
      // request as one plain user message, so command-like input is not dispatched.
      const skill = readFileSync(new URL("./tupelo-skills/opah/SKILL.md", import.meta.url), "utf8");
      const body = skill.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "").trim();
      pi.sendUserMessage(body.replace("$ARGUMENTS", () => "\n\n" + request));
    },
  });
  // 2. We load the unchanged writing profile and the current chat intensity before each turn.
  pi.on("session_start", (_event, ctx) => updateStatus(ctx));
  pi.on("before_agent_start", (event, ctx) => {
    const selected = mode(ctx.cwd);
    event.systemPromptOptions.sections.tupelo_honey = run({ hook_event_name: "SessionStart" }) +
      "\n\nHoney mode: " + selected + ". " + CHAT[selected] +
      " This intensity governs chat; comments and documentation keep the full writing profile.";
  });
  // 3. We keep both edit sides, because dropped comments need the old text.
  pi.on("tool_result", (event, ctx) => {
    if (event.isError) return;
    if (event.toolName !== "write" && event.toolName !== "edit") return;
    const input = event.input;
    const tool_input = { file_path: piPath(input.path, ctx.cwd) };
    let tool_name = "Write";
    if (event.toolName === "write") {
      tool_input.content = input.content;
    } else {
      tool_name = "MultiEdit";
      tool_input.edits = input.edits.map((edit) => ({
        old_string: edit.oldText, new_string: edit.newText,
      }));
    }
    const text = run({
      hook_event_name: "PostToolUse", tool_name, tool_input,
      session_id: "pi-" + ctx.sessionManager.getSessionId(),
    });
    if (text) return { content: [...event.content, { type: "text", text }] };
  });
}
