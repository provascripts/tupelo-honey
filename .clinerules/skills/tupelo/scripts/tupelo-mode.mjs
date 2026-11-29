// The shared rule for accepting a Honey mode command. We accept
// nothing, which selects full, one of the four modes, or "default" followed
// by one of them, in any case and spacing. Anything else changes nothing:
// Honey's state program saves "full" for a mode it does not know, so a typo
// such as "of" would otherwise switch chat brevity on instead of off. The
// words reach that program as an argument array, never as shell text.
// Left out on purpose: a second mode store; Honey's file stays the only one.
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

// WARNING: CHAT in pi-extension.ts holds one sentence per mode; a new mode goes in both.
export const MODES = ["lite", "full", "off", "ultra"];
export const USAGE = "usage: /honey [lite|full|off|ultra] or /honey default <mode>; /tupelo accepts the same arguments";

/* Return the arguments for "honey-state.js set", or null when the text
 * forms no accepted command. */
export function modeArgs(text) {
  const words = String(text ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ["full"];
  if (words.length === 1 && MODES.includes(words[0])) return words;
  if (words.length === 2 && words[0] === "default" && MODES.includes(words[1])) return words;
  return null;
}

/* Run as a program, we set the mode and pass on Honey's answer and status.
 * A rejected command prints the usage line on stderr and exits 2, with the
 * state as it was. */
function main(words) {
  const args = modeArgs(words.join(" "));
  if (args === null) {
    process.stderr.write(USAGE + "\n");
    return 2;
  }
  const program = fileURLToPath(new URL("./honey-state.cjs", import.meta.url));
  const result = spawnSync(process.execPath, [program, "set", ...args], { stdio: "inherit" });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

// Pi imports this file for modeArgs, and then argv[1] names Pi's own program,
// or no file at all; only a match with this file means we are the program.
let self = false;
try { self = realpathSync(process.argv[1] ?? "") === realpathSync(fileURLToPath(import.meta.url)); }
catch { self = false; }
if (self) process.exitCode = main(process.argv.slice(2));
