<p align="center">
  <img src="assets/logo.jpg" alt="tupelo-honey logo: a jar of honey" width="460" />
</p>

<h1 align="center">tupelo-honey 0.0.5</h1>

<p align="center"><strong>Write less code and craft dense source</strong></p>

<p align="center">
  <em>A systems software craft layer built on Honey for devs. Write antirez-style comments, build deep modules, and verify behavior with reference models and fault injection.</em>
</p>

<p align="center">
  <a href="#overview">0.0.5</a> ·
  <a href="#requirements">Node.js 22+</a> ·
  <a href="#hooks-and-checks">7 checks</a> ·
  <a href="#modes">4 modes</a> ·
  <a href="#license">MIT</a>
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#the-nine-comment-kinds">Comment kinds</a> ·
  <a href="#hooks-and-checks">Hooks</a> ·
  <a href="#opah">Opah</a> ·
  <a href="#tests">Tests</a>
</p>

---

## Overview

**tupelo-honey 0.0.5** ships [Green-PT's Honey for devs 1.4.0](https://github.com/Green-PT/honey-for-devs/tree/cc82b7e7250a8295b4ba556e0aa291d78a9ed38a) and adds its own writing profile, four craft skills, two read-only agents, `/opah`, and seven local checks. No separate Honey install is needed. Honey supplies chat brevity, reuse, and agent handoffs. Tupelo's writing profile takes precedence when writing source code, comments, documentation, and tests.

The writing profile draws on five systems programmers:

- **Salvatore Sanfilippo (antirez):** write comments that carry knowledge the reader cannot get from the code. Keep the loop and cases where the real work happens.
- **Rob Pike:** choose the data first. Measure before tuning.
- **John Ousterhout:** hide a substantial implementation behind a narrow interface.
- **D. Richard Hipp (SQLite):** compare against a simple reference, exercise boundaries, and inject failures instead of trusting the happy path.
- **Daniel J. Bernstein (djb):** report failures precisely. An operation failing is not proof that its input was absent.

**From 0.0.4:** the Python gate and its blocking Stop hook are not the 0.0.5 runtime. The new Node.js core reports findings after supported edits; it does not block the turn or install a Git pre-commit hook. **Claude Code and Pi run the automatic writing checks.** Other hosts can use the instructions and portable skills without gaining those hooks. See the [changelog](CHANGELOG.md#005) for the full comparison.

If you installed the 0.0.4 commit gate, locate it with `git rev-parse --git-path hooks` and inspect `pre-commit` there. Disable the old hook only if it is Tupelo's (`# tupelo-honey gate`) and still calls the removed `bin/craft-gate.py`. Update any CI step that calls the old gate as well.

## Install

### Requirements

- **Node.js 22 or later** for the full plugin, local checker, and installers. Check with `node --version`.
- Install the coding agent you want to use. Use Git for the clone instructions; the unified launchers can download an archive if Git is unavailable.
- No Python, pip packages, or `npm install` needed for the plugin runtime. Distribution is through Git, not npm.

### Claude Code

In Claude Code:

```text
/plugin marketplace add provascripts/tupelo-honey
/plugin install tupelo-honey@provascripts
```

Or from a terminal:

```sh
claude plugin marketplace add provascripts/tupelo-honey
claude plugin install tupelo-honey@provascripts
```

If you already have standalone Honey enabled in Claude Code, run `/plugin uninstall honey@greenpt` first to avoid loading it twice. Update the catalog with `/plugin marketplace update provascripts`, then let Claude Code pick up the new plugin version. To try a local checkout for one session, run `claude --plugin-dir "<path-to-checkout>"`.

Use `/tupelo lite`, `/honey lite`, or `/opah …`. If names collide, use `/tupelo-honey:tupelo`, `/tupelo-honey:honey`, and `/tupelo-honey:opah`. The marketplace install alone does not wire the optional statusline; the [unified installer](#unified-installer) can set it up.

### Pi

```sh
pi install git:https://github.com/provascripts/tupelo-honey
```

For a local checkout, use `pi install "<path-to-checkout>"`. Use `pi update` for Git installs and `/reload` in Pi after changing a local checkout. To try just the extension from the release root: `pi -e ./pi-extension.ts` (no package skills or prompt templates installed).

Pi registers `/honey`, `/tupelo`, and `/opah` as native commands, with completion for the two mode aliases. The footer shows the effective mode, such as `🍯 Tupelo:off`. The package also loads the four craft skills and the two craft agent files as same-session prompt templates, not autonomous Pi subagents. It does not load the full upstream Claude skill catalog into Pi. The two prompt templates are not child agents; child-process loading through pi-subagents has not been verified.

### Codex

```sh
codex plugin marketplace add https://github.com/provascripts/tupelo-honey
codex plugin add tupelo-honey@provascripts
```

Select `tupelo-honey`, not the separate upstream `honey` entry. Invoke `$opah`, `$tupelo lite`, or `$honey lite` as skills, not slash commands. For a single repository, use the [workspace installer](#workspace-skills-and-editor-rules) with the `agents` target instead of the plugin. Merge the release's `AGENTS.md` into the project's instructions if you want always-on rules.

### Google Antigravity

From a local copy of the release:

```sh
git clone https://github.com/provascripts/tupelo-honey
cd tupelo-honey
agy plugin install ./plugins/tupelo-honey
```

In the Antigravity App or interactive `agy`, select `/opah`, `/tupelo`, or `/honey`. The `agents` workspace target is an alternative. Install the bundle above rather than pointing `agy` at the whole multi-host checkout.

### Other native plugin managers

Run terminal commands in your shell and slash commands in the named host. Use the shared bundle under `plugins/tupelo-honey/` for the local plugin examples.

| Host | Install and use |
| :--- | :--- |
| **GitHub Copilot CLI** | `copilot plugin marketplace add provascripts/tupelo-honey`, then `copilot plugin install tupelo-honey@provascripts`. For the editor, see the workspace routes below. |
| **oh-my-pi (`omp`)** | `omp plugin marketplace add provascripts/tupelo-honey`, then `omp plugin install tupelo-honey@provascripts`. Use `/reload-plugins`. This is the marketplace route for omp, not the Pi extension route. |
| **Gemini CLI** | `gemini extensions install https://github.com/provascripts/tupelo-honey` installs the extension and its `AGENTS.md` context. Use the `gemini` workspace target for the three slash commands; the extension manifest alone does not register them. |
| **Kimi Code** | `/plugins install https://github.com/provascripts/tupelo-honey`, then `/reload`. Local alternative from the release root: `/plugins install ./`. Select `/skill:tupelo-honey:opah` or `/skill:tupelo-honey:tupelo lite`; workspace skills use `/skill:opah` and `/skill:tupelo`. |
| **Devin CLI** | `devin plugins install provascripts/tupelo-honey` or, from the checkout, `devin plugins install --local ./plugins/tupelo-honey`. Select `/tupelo-honey:opah` or `/tupelo-honey:tupelo lite`. |
| **Grok Build** | `grok plugin install provascripts/tupelo-honey --trust` (only if you trust the source); enable `tupelo-honey` under `/plugins`. Local alternative: `grok --plugin-dir ./plugins/tupelo-honey`. |
| **Qoder** | From the release root, `qodercli plugins install .` installs the root manifest (rules and skills); `qodercli plugins install ./plugins/tupelo-honey` installs the skills bundle alone. Run `/plugins reload` and find the skills in `/commands`. |
| **CodeBuddy** | The [platform guide](docs/platforms.md) documents `/plugin marketplace add provascripts/tupelo-honey`, then `/plugin install tupelo-honey@provascripts`. This is a compatibility route, not a guarantee of Claude Code's hook or statusline behavior. |

### OpenClaw, Hermes, and OpenCode

From the release root, choose the line for your agent:

```sh
node bin/install.js --only openclaw
node bin/install.js --only hermes
node bin/install.js --only opencode
```

| Host | What the installer copies | Manual alternative |
| :--- | :--- | :--- |
| **OpenClaw** | `.openclaw/skills/` to `~/.openclaw/skills/`, including `opah` and `tupelo`. | Copy the mirror to your workspace's `skills/`, or add it to `skills.load.extraDirs`. OpenClaw does not discover `.openclaw/skills/` just because it is in a checkout. |
| **Hermes Agent** | `.hermes/skills/` to `~/.hermes/skills/`, including `opah` and `tupelo`. | Copy the mirror yourself, or use it in a trusted Git checkout. For always-on project instructions, use `AGENTS.md`. |
| **OpenCode** | `AGENTS.md` and the upstream Honey skills to the OpenCode config directory (`~/.config/opencode/` by default). Check with `opencode debug skill`. | Copy the instructions and Honey skills to that config directory. Add Tupelo's commands and craft skills with the `agents` workspace target below. |

On OpenClaw and Hermes, keep `honey` and `tupelo` in the same skills directory so the mode alias finds its runner. If OpenClaw is using the release checkout itself as its workspace, its root `skills/honey` can take precedence over a managed copy.

### Unified installer

macOS, Linux, WSL, or Git Bash:

```sh
curl -fsSL https://raw.githubusercontent.com/provascripts/tupelo-honey/main/install.sh | bash
```

Windows PowerShell 5.1 or later:

```powershell
irm https://raw.githubusercontent.com/provascripts/tupelo-honey/main/install.ps1 | iex
```

These commands fetch and execute the launcher from `main`. To inspect it first, or to select exactly which files to install, use a clone:

```sh
git clone https://github.com/provascripts/tupelo-honey.git
cd tupelo-honey
node bin/install.js --list
node bin/install.js --dry-run --yes
node bin/install.js
```

The terminal wizard can pick detected agents, the Claude Code badge, repository rules, and the global chat default. For non-interactive installs and previews, use the cloned Node entry point with `--yes`. The Bash launcher can fail without a terminal in Git Bash. For the Windows wizard, use the cloned Node entry point in a terminal. Pi, Kimi, Devin, Grok, CodeBuddy, and the Antigravity plugin use their own install routes.

| Flag | Purpose |
| :--- | :--- |
| `--list` | Show the CLI detection and editor target matrix. |
| `--dry-run` | Preview commands and file copies without making them. |
| `--yes` or `-y` | Skip the wizard and install for detected agents. |
| `--all` | Use the full non-interactive route, including the Claude Code badge when applicable. |
| `--minimal` | Skip Claude Code statusline wiring. |
| `--only <id>` | Restrict the route; repeat to select more than one. CLI IDs: `claude`, `codex`, `omp`, `copilot`, `gemini`, `openclaw`, `hermes`, `opencode`. Editor IDs are in the next table. |
| `--with-init` | Copy editor rule files into the current working directory as well. Use from the target project, not from the plugin checkout. |
| `--uninstall` | Undo the unified install for the selected or detected CLI hosts. Does not remove per-project rule files. |

For a targeted Bash install, use `curl -fsSL https://raw.githubusercontent.com/provascripts/tupelo-honey/main/install.sh | bash -s -- --only hermes`. To preview without writing, use the cloned Node entry point: the network launchers refresh their local source cache before handing flags to Node. Back up local rules and settings before a real install; the unified installer can replace destination files.

### Workspace skills and editor rules

To install `/opah`, `/tupelo`, `/honey`, and the four craft skills into one existing workspace, run this from the release root and substitute the target and path:

```sh
node scripts/build-tupelo-commands.mjs --install agents "/path/to/workspace"
```

Choose `gemini` for Gemini CLI: it installs `.agents/skills/` and `.gemini/commands/`, so the three names can be run as slash commands. Use `agents` for other hosts that discover `.agents/skills/` (including Codex, Antigravity, Copilot CLI, Devin, Hermes, Kilo, Kimi, OpenClaw, and OpenCode). Use host-specific targets where appropriate:

| Host | Workspace target and destination | Honey rule file / unified installer ID |
| :--- | :--- | :--- |
| **Cursor** | `cursor` → `.cursor/skills/` | `.cursor/rules/honey.mdc` / `cursor` |
| **Windsurf** | `windsurf` → `.windsurf/skills/` | `.windsurf/rules/honey.md` / `windsurf` |
| **Cline** | `cline` → `.clinerules/skills/` | `.clinerules/honey.md` / `cline` |
| **GitHub Copilot editor** | `copilot` → `.github/skills/` | `.github/copilot-instructions.md` / `copilot-editor` |
| **Kiro** | `kiro` → `.kiro/skills/` | `.kiro/steering/honey.md` / `kiro` |
| **Kilo Code** | `agents` → `.agents/skills/` | `.kilo/rules/honey.md` / `kilo` |
| **Qoder** | `qoder` → `.qoder/skills/` | `.qoder/rules/honey.md` / `qoder` |
| **Antigravity** | `agents` → `.agents/skills/` | `.agents/rules/honey.md` / `antigravity` |
| **Aider, Zed, or another `AGENTS.md` reader** | Use the skill installer only if the host supports the corresponding discovery path. | `AGENTS.md` / `agents` |

Choose the target in the second column for skills. For rules only, merge or copy the file in the third column to the same relative path in your project, or run `node "/path/to/tupelo-honey/bin/install.js" --only cursor` from the project with the editor ID you want. The workspace skill installer leaves an existing different file untouched and reports the conflict. The release checkout also contains command mirrors for `.agents`, Cline, Cursor, GitHub Copilot, Qoder, Windsurf, Hermes, and OpenClaw. Use the installer for the complete portable bundle in a different workspace. Do not install both a plugin and a workspace copy of the same skills in one host.

Cursor and Gemini expose the slash names; Codex uses `$skill`; Kimi workspace skills use `/skill:name`. Other hosts use their skill picker or native invocation syntax. Enable and reload workspace skills where the host requires it. These bundles supply instructions and a mode runner, **not** Tupelo's edit hooks, automatic profile injection, or Pi's footer.

### Chat without a coding agent

For Claude Projects, web chats, or an API system prompt, paste the [Honey chat edition](skills/honey-chat/SKILL.md) into the system or custom instructions. Use the [compact edition](skills/honey-chat/COMPACT.md) where space is limited. Claude also supports uploading the zipped `honey-chat/` folder as a skill where that feature is available. This is chat style only: no coding-agent setup, checks, or model tools.

### Uninstall

```sh
node bin/install.js --dry-run --uninstall
node bin/install.js --uninstall
```

Prefer your host's plugin manager for a native install: for example `/plugin uninstall tupelo-honey@provascripts` in Claude Code, `pi remove git:https://github.com/provascripts/tupelo-honey` for the Pi Git package, or `codex plugin remove tupelo-honey@provascripts` for Codex. A local Pi install is removed by the same local path used to install it. Preview the broader unified cleanup when shared mode files or a marketplace matter to you. Remove workspace rules and skill copies separately, keeping any local edits you want to retain. See [INSTALL.md](INSTALL.md) and the [platform guide](docs/platforms.md) for more details.

## Modes

```text
/tupelo lite
/tupelo default full
/tupelo
/tupelo off
```

On Claude Code and Pi, `/honey` is the other mode command. With no argument, `/tupelo` selects `full`; `default <mode>` sets the fallback for projects without an override. The fallback is stored under `CLAUDE_CONFIG_DIR` (normally `~/.claude`); project settings override it. Installation by itself does not select an active mode. The portable skills call the same state runner if the host permits it; they do not make the host read that state on each turn.

| Mode | Chat | Writing profile and checks on Claude Code and Pi |
| :--- | :--- | :--- |
| `lite` | Full sentences; short but with enough room for a design discussion. | On |
| `full` | Answer first, fragments where clear, no filler. | On |
| `ultra` | Answer only unless correctness needs more. | On |
| `off` | Normal prose. | On |

**Chat compression never shortens comments or documentation.** Trade-offs, exact identifiers, failure paths, and instructions necessary for correctness keep their detail.

## The Nine Comment Kinds

The names and order are from antirez's [*Writing system software: code comments*](https://antirez.com/news/124). Tupelo adopts those categories and adds its own rules. Preserve the first six where they still tell the truth. Only **Trivial** and **Backup** count as redundant; **Debt** is checked against its contract, not deleted on sight.

| # | Kind | What the reader gets |
| :--- | :--- | :--- |
| 1 | **Function** | The API contract without reading the body: behavior, inputs and results, errors, ownership, mutation, and side effects. In C, Tupelo puts contracts above definitions and keeps prototypes bare. |
| 2 | **Design** | The problem, representation, invariant, assumptions, and what the module leaves out on purpose. Keep the design in one place at the module entry point, the `.h` in C. |
| 3 | **Why** | The reason for a choice the statements alone cannot explain. |
| 4 | **Teacher** | The knowledge needed to follow a specialist algorithm or protocol: number its cases and use exact diagrams where the layout matters. |
| 5 | **Checklist** | What must change together or in order when code or tests cannot enforce the coupling. Put the warning at each site that needs the other change. |
| 6 | **Guide** | A short label for a step or case. Match the case number to the Teacher comment when there is one. A Guide that helps the reader navigate is not redundant. |
| 7 | **Trivial** | No information beyond the line it describes. Delete it. |
| 8 | **Debt** | Put the ceiling and revisit trigger on the `shortcut:` line, or the concrete defect and its trigger on the `FIXME:` line: `shortcut: <limit>; <trigger>` or `FIXME: <defect>; <trigger>`. |
| 9 | **Backup** | Commented-out code or debug prints. Delete them; Git keeps earlier versions. Live logging behind a flag or log level is not Backup. |

The [writing reference](docs/writing-reference.md) shows the voice in practice. The four skills cover [design](tupelo-skills/craft-design/SKILL.md), [code](tupelo-skills/craft-code/SKILL.md), [review](tupelo-skills/craft-review/SKILL.md), and [verification](tupelo-skills/craft-verify/SKILL.md). Claude Code ships `hive-craft-scout` and `hive-craft-reviewer` for read-only work; Pi loads those files as same-session prompt templates.

## Hooks and Checks

Claude Code supplies the [writing profile](hooks/profile.txt) at session and subagent start; Tupelo checks `Edit`, `Write`, and `MultiEdit` after the tool runs. Pi supplies the profile before each agent turn and appends findings to the results of successful built-in `write` and `edit` calls. The checker makes **zero extra model calls**; the profile and any findings still take space in context.

| Check | Looks for |
| :--- | :--- |
| **DEBT** | `TODO`, `XXX`, `HACK`, or `todo:` at the start of a comment, or a `shortcut:` / `FIXME:` missing the required fields. The checker tests syntax, not whether a ceiling or trigger makes sense. |
| **BACKUP** | At least two consecutive standalone comments that look like code. List items and runs introduced as examples are excluded. |
| **DROPPED** | Fewer comment lines and words when the code text, stripped of comments and whitespace, is unchanged. In `.h` files, recognized contract blocks are excluded from the comparison. |
| **ORPHAN** | An identifier removed from an edit fragment but still named in a comment in that fragment. Only names of at least four characters with an underscore, digit, or capital after the first character qualify; `buffer` does not. |
| **HEADER** | A supported `Write`, including an overwrite, with at least 20 code lines and no standalone opening comment. In Python, an unprefixed triple-quote opener also counts; the checker does not parse the docstring. |
| **CONTRACT** | A standalone comment block immediately above a lone top-level prototype in a `.h` file. The checker looks at placement, not what the prose says. |
| **TIED** | In a whole `test_<name>.c` file, a quoted include of a `.c` file or a non-static function whose name occurs only at its definition, excluding common test entry points. An unused helper can look like a hook; the checker does not inspect the implementation to see what calls it. |

The hook deduplicates findings within an event and, when session memory is available, suppresses repeats across the session. If more than five findings remain, it shows four plus a count of the rest.

Use the [CLI contract](docs/SPEC.md) to inspect a file on demand:

```sh
node hooks/tupelo.mjs check path/to/source.c
node hooks/tupelo.mjs check path/to/source.c path/to/before.c
```

On POSIX shells, the equivalent wrapper is `./bin/tupelo-honey check FILE [BEFORE]`; Pi adds it to the shell tool's PATH. The CLI exposes six comment checks: `FILE` alone uses `Write` semantics and can report **HEADER**; supplying `BEFORE` enables **DROPPED** and **ORPHAN** instead. It prints all unique findings without the hook's cap or session memory. **TIED** runs only in the hook. Findings do not fail the command or block an edit; a file read error on a supported CLI input does fail the command.

### Known limits

- The checker uses a lexer, not a syntax tree or a repository-wide reference search. The comment checks see the supplied fragments and cannot tell whether a fragment begins inside a comment or string. The lexer does not parse nested comments, heredocs, raw strings, or regular expression literals.
- Only [listed source extensions](docs/SPEC.md#languages) are checked. JSON, YAML, and TOML are ignored. Changes made through shell commands or Git do not go through Tupelo's edit checks. Honey's separate Claude Code Bash hook compresses tool output; it does not check shell edits.
- After an edit, **TIED** rereads the whole C test. If the file cannot be read, the hook skips **TIED** and still reports the other findings. A clean result does not prove that the test works against an independent implementation.
- The checker cannot judge a comment's truth, a module's depth, or whether tests cover the contract. Review those with a person or a model. Honey's published benchmark measures upstream Honey, not the quality of Tupelo's comments.

## Opah

```text
/opah reduce index rebuild time, 100k entries, under 1 s
```

Opah is an **opt-in workflow for the agent**, not a built-in benchmark runner or an automatic rollback mechanism. Name the workload and goal, write down the contract, run the existing tests, and prepare a way to restore the files before editing. If the user has not supplied a workload, propose one and wait for approval.

Measure the baseline at least five times and report the median and spread, or the maximum when the goal is worst-case call time. Change one dominant cost behind the same interface, then alternate old and new runs with the same build and workload and rerun the tests. By default, the workflow tells the agent to keep the change only if the tests pass and the relevant measurement improves by at least **1.2×** and by more than the observed spread. Otherwise, restore the edited files. Smaller gains are kept only when explicitly requested. Changing a file format, adding a thread, or changing memory ownership requires approval first. See the [Opah workflow](tupelo-skills/opah/SKILL.md).

## The Honey Ecosystem

- **ESON** is the lossless structured format for compact agent handoffs. **CCR** samples large, repetitive tool output and caches the original rows locally for retrieval. Automatic Bash-output compression is a Claude Code integration (2.1.121 or later); `eson crush` can also be run explicitly.
- **PX** uses the external `pxpipe` tool to render large read-only inputs as images. Image reading can misread exact strings; use text for quotations, identifiers, and files you will edit. See [handoffs and big inputs](docs/handoffs-and-big-input.md).
- **`honey-usage`** reads local session data from Claude Code, Codex, and OpenCode, not Pi. The optional Claude Code statusline is separate from Pi's mode badge. The CO₂ figure is an estimate, not metered emissions, and the Claude statusline can fall back to mode only in this release. See [carbon and usage](docs/carbon-and-usage.md).
- **`honey-check`** is Honey's separate tool for checking memory files and compressed rewrites. It is not the Tupelo source checker. See the [command usage](bin/check.js).
- **Implementation:** the checker, Honey tools, and installer use JavaScript on Node.js; the Pi adapter is TypeScript. Bash/POSIX shell and PowerShell launchers are included. The optional EcoLogits tooling uses Python. C examples exercise the craft rules; C is not a dependency of the runtime.

## Tests

Run from the release root:

```sh
node --test "tests/*.test.mjs"      # Tupelo layer and packaging
npm ci --ignore-scripts
npm test                            # Honey tests and generated rules
```

The layer tests exercise the hook protocol, the shared lexer, generated fixtures, and the Pi adapter and portable packages. Craft verification uses randomized comparisons against a simple oracle and deterministic fault injection for resource-owning code. See [CONTRIBUTING.md](CONTRIBUTING.md), the [changelog](CHANGELOG.md), and [source provenance](docs/provenance.md).

## License

The project's own code is MIT, copyright © 2026 Green-PT and provascripts. [LICENSE](LICENSE) includes the MIT text, the third-party copyright and license notices, and the full MPL-2.0 text. [NOTICE](NOTICE) identifies which material each license covers.

The `rax` and `sds` excerpts quoted in the craft skills retain their original **BSD-3-Clause** license. The original copyright notices credit Salvatore Sanfilippo for `rax`, and Salvatore Sanfilippo, Oran Agra, and Redis Labs, Inc. for `sds`.

The `smallchat` excerpts also retain BSD-3-Clause; `kilo`, `linenoise`, and `dump1090` excerpts retain BSD-2-Clause. The EcoLogits-derived files `hooks/eco.js` and `hooks/eco-models.json` retain MPL-2.0. The path resolution reused from Pi retains Earendil Inc.'s MIT notice. The [source provenance](docs/provenance.md) gives source revisions and excerpt locations.
