# tupelo-honey 0.0.5

One plugin: Honey for devs 1.4.0 (`cc82b7e7250a8295b4ba556e0aa291d78a9ed38a`)
plus the tupelo-honey writing layer. The Honey implementation stays upstream.

| Source | Components |
| --- | --- |
| Honey | Four intensities, token levers, 13 skills, three agents, tools and integrations. |
| tupelo-honey | The writing profile, six deterministic comment checks and one on C tests, four craft skills, two read-only agents and the `check` CLI. |

## Precedence

These rules take precedence over Honey's levers.
Honey's brevity governs chat; comments and documentation keep the full voice of rule 6 at every intensity.
In every review, Honey's included, a redundant comment repeats its own line of code or holds commented-out code; Guide comments stay.

The eleven rules live in [hooks/profile.txt](hooks/profile.txt). SessionStart and
SubagentStart always deliver that profile. After Edit, Write or MultiEdit, the
layer reports DEBT, BACKUP, DROPPED, ORPHAN, HEADER and CONTRACT in the same turn, with
zero extra model calls. These checks inspect supplied fragments, rather than
proving whole-program correctness.
See [the contract](docs/SPEC.md) and [writing reference](docs/writing-reference.md).

## Install on Claude Code

Two commands in Claude Code install the plugin from this repository's
marketplace:

```text
/plugin marketplace add provascripts/tupelo-honey
/plugin install tupelo-honey@provascripts
```

From a terminal the same two steps are
`claude plugin marketplace add provascripts/tupelo-honey` and
`claude plugin install tupelo-honey@provascripts`. Use Node 22 or later.
If upstream Honey is installed, run `/plugin uninstall honey@greenpt` first,
so that Honey is not loaded twice. `/plugin marketplace update provascripts`
fetches a new release.

Use either alias: `/honey full` or `/tupelo full`. Modes are `lite`, `full`,
`off`, and the existing Honey-compatible `ultra`. Invalid arguments show the
usage line and leave the state unchanged with `/tupelo`. Installation alone leaves
Honey inactive. `/honey default full` or `/tupelo default full` chooses the global
fallback; a project's own setting keeps precedence. The qualified names are
`/tupelo-honey:honey` and `/tupelo-honey:tupelo`; short names depend on the host's
unique-name resolution. The writing profile and checks remain active at `off`.

To optimize, type `/opah <what to speed up> [load] [goal]` (qualified
`/tupelo-honey:opah`). It runs only when you type it: it measures the load,
changes the part that dominates, measures again, and keeps the change only if
the tests pass and the same load shows that it pays.
Keep this fork as the single plugin, rather than loading Honey a second time.

For a local session, use `claude --plugin-dir "<plugin-directory>"`.

## Install on other hosts

| Host | Commands |
| --- | --- |
| Pi | `pi install git:https://github.com/provascripts/tupelo-honey` |
| Codex | `codex plugin marketplace add provascripts/tupelo-honey`, then `codex plugin add tupelo-honey@provascripts` |
| GitHub Copilot CLI | `copilot plugin marketplace add provascripts/tupelo-honey`, then `copilot plugin install tupelo-honey@provascripts` |
| oh-my-pi (`omp`) | `omp plugin marketplace add provascripts/tupelo-honey`, then `omp plugin install tupelo-honey@provascripts` |
| Gemini CLI | `gemini extensions install https://github.com/provascripts/tupelo-honey` |
| Kimi Code | `/plugins install https://github.com/provascripts/tupelo-honey`, then `/reload` |
| Devin CLI | `devin plugins install provascripts/tupelo-honey` |
| Grok Build | `grok plugin install provascripts/tupelo-honey --trust` |
| OpenClaw, Hermes or OpenCode (macOS, Linux, WSL, Git Bash) | `curl -fsSL https://raw.githubusercontent.com/provascripts/tupelo-honey/main/install.sh \| bash -s -- --only openclaw` (or `hermes`, `opencode`) |
| OpenClaw, Hermes or OpenCode (Windows) | `git clone https://github.com/provascripts/tupelo-honey`, then `node tupelo-honey/bin/install.js --only openclaw` (or `hermes`, `opencode`) |
| Every detected agent | `curl -fsSL https://raw.githubusercontent.com/provascripts/tupelo-honey/main/install.sh \| bash`, or on Windows `irm https://raw.githubusercontent.com/provascripts/tupelo-honey/main/install.ps1 \| iex` |

The sections below give each host's details; [INSTALL.md](INSTALL.md) has the
installer's flags and uninstall, and [docs/platforms.md](docs/platforms.md)
the editor hosts.

## Install on Pi

Install from the published git repository, rather than npm:

```text
pi install git:https://github.com/provascripts/tupelo-honey
```

Pi loads the writing profile, checks, four craft skills, and the two named agent
files as same-session prompt templates. The extension adds `bin/` to PATH,
so Bash can run `tupelo-honey check FILE [BEFORE]`. A temporary extension-only
check uses `pi -e ./pi-extension.ts`; this does not install the skills or prompts.

The Pi footer shows the effective mode, for example `🍯 Tupelo:off`.
Pi registers `/opah <what to speed up> [load] [goal]` as a native command.
Run it only when you want the measurement workflow described above.
Pi registers `/honey` and `/tupelo` as native commands, including completion:
`/honey lite`, `/tupelo full`, `/honey off`, and
`/tupelo default full|off|lite|ultra` (choose one word after `default`).
Restart Pi or use `/reload` after updating this checkout. Empty arguments select
`full`; invalid arguments show usage and leave the state unchanged.

Both hosts share Honey's existing state under `CLAUDE_CONFIG_DIR` (otherwise
`~/.claude`): project flags in `honey-projects/` override the global
`.honey-active` fallback. Pi uses its working directory as the project.
A default change affects projects without an override, rather than replacing
the current project's choice. `off` changes chat brevity only: the antirez
profile and all seven checks stay active. The next agent turn reads the mode
again. Pi's extension has been loaded and its check CLI exercised on Pi 1.5.2
without a model request; its tool, event and command fields were checked
again against Pi 1.7.0, whose tools drop a leading `@` from a path.

Honey's other skills and three agents stay outside Pi's package lists; the Pi
adapter supplies the selected chat intensity directly. Child-process loading
through pi-subagents still needs a real-host check.

## Install on Codex

```sh
codex plugin marketplace add https://github.com/provascripts/tupelo-honey
codex plugin add tupelo-honey@provascripts
```

The marketplace is named `provascripts`. Choose `tupelo-honey`, not the
separate `honey` entry, which carries Honey's skills alone. Type `$opah`, `$tupelo` or `$honey` to select
the skill and give it arguments, for example `$tupelo lite`. Codex does not
register those names as slash commands.

## Install on Google Antigravity

From a checkout of this repository, install the same skill bundle with `agy`:

```sh
git clone https://github.com/provascripts/tupelo-honey
cd tupelo-honey
agy plugin install ./plugins/tupelo-honey
```

In the Antigravity App or interactive `agy`, invoke `/opah`, `/tupelo` or
`/honey` as skills. If names collide, select the skill supplied by
`tupelo-honey` in the picker. Alternatively install them in a single
workspace using the `agents` target below.

## Commands shipped with this checkout

| Host | Where the commands are loaded from |
| --- | --- |
| Claude Code | [`.claude-plugin/plugin.json`](.claude-plugin/plugin.json) registers the native Tupelo skills. |
| Pi | [`pi-extension.ts`](pi-extension.ts) registers the three native commands. |
| Cursor | [`.cursor/skills/`](.cursor/skills/): type `/opah`, `/tupelo` or `/honey`. The existing rule stays in `.cursor/rules/`. |
| Cline | [`.clinerules/skills/`](.clinerules/skills/): type `/` and select the enabled skill. |
| GitHub Copilot | [`.github/skills/`](.github/skills/): select the named skill; the exact UI depends on the Copilot client. |
| Qoder and Windsurf | [`.qoder/skills/`](.qoder/skills/) and [`.windsurf/skills/`](.windsurf/skills/): select or explicitly invoke the named skill. |
| Codex, Antigravity and Devin | [`.agents/skills/`](.agents/skills/) is the workspace route. Use that route or install the plugin, not both. |
| Kimi Code | [`.kimi-plugin/plugin.json`](.kimi-plugin/plugin.json) registers Tupelo from the release root. [`.agents/skills/`](.agents/skills/) is the workspace alternative. |
| Hermes | [`.hermes/skills/`](.hermes/skills/) in a trusted Git checkout, or copy the mirror into `~/.hermes/skills/`. |
| OpenClaw | Copy [`.openclaw/skills/`](.openclaw/skills/) into the destination workspace's `skills/` or add the mirror to `skills.load.extraDirs`. OpenClaw does not scan `.openclaw/skills/` itself; the checkout's existing root `skills/honey` takes precedence if the checkout is the workspace. |
| Grok Build | [`.grok-plugin/marketplace.json`](.grok-plugin/marketplace.json) lists the Tupelo plugin. The shared bundle also has a Grok-compatible Claude manifest for `grok --plugin-dir ./plugins/tupelo-honey`. |

For Hermes and OpenClaw, keep `honey` and `tupelo` in the same skills directory
so the `/honey` mode alias can reach the runner.

Codex, Antigravity, Devin and Qoder also have native plugin manifests
in [`plugins/tupelo-honey/`](plugins/tupelo-honey/). The root
`.codex-plugin`, `.devin-plugin`, `.qoder-plugin`, `.kimi-plugin` and
`.antigravity-plugin` manifests name tupelo-honey 0.0.5 and point to the same
bundle; the commands below install the bundle directly.

```sh
devin plugins install --local ./plugins/tupelo-honey
qodercli plugins install ./plugins/tupelo-honey
```

Devin plugin skills are namespaced, for example `/tupelo-honey:opah`
and `/tupelo-honey:tupelo lite`. In Kimi, start from the release root and run
`/plugins install ./` and `/reload`, then use `/skill:tupelo-honey:opah` or
`/skill:tupelo-honey:tupelo lite`. In Qoder, run `/plugins reload` after
installation and use `/commands` to find the plugin skills. See the preceding
sections for Codex and Antigravity.

## Install commands in other workspaces

From this checkout, run the installer with your host's target and the path
to an existing workspace:

```sh
node scripts/build-tupelo-commands.mjs --install agents /path/to/workspace
```

| Target | Hosts and discovery location |
| --- | --- |
| `agents` | Antigravity, Codex, Copilot CLI, Devin CLI, Hermes, Kilo, Kimi Code CLI, OpenClaw and OpenCode: `.agents/skills/` |
| `gemini` | Gemini CLI: `.agents/skills/` and `.gemini/commands/` |
| `cline` | Cline: `.clinerules/skills/` |
| `copilot` | GitHub Copilot: `.github/skills/` |
| `cursor` | Cursor: `.cursor/skills/` |
| `kiro` | Kiro: `.kiro/skills/` |
| `qoder` | Qoder: `.qoder/skills/` |
| `windsurf` | Windsurf: `.windsurf/skills/` |


Use Node 22 or later for the mode runner and installer.
Enable or reload workspace skills where your host requires it. Gemini uses
`/opah`, `/tupelo` and `/honey`; Kimi uses `/skill:opah`, `/skill:tupelo`
and `/skill:honey`. On other hosts, select the named skill explicitly through
the host's skill picker or command syntax. Do not install both the plugin and
workspace copy in the same host. If a file already differs, the installer
reports the conflict without replacing the existing file.

These bundles include the four craft skills and the mode runner. Outside
Claude Code and Pi, skill invocation is model-mediated: the runner writes
Honey's shared state when the host allows the command, but the bundle does
not install write hooks, inject the profile each session, or show a badge.
To set the mode without a skill, run
`node /path/to/tupelo-honey/hooks/tupelo-mode.mjs lite` from the target project.

## Checks and tests

```sh
tupelo-honey check source.c
tupelo-honey check source.c before.c
node --test "tests/*.test.mjs"
npm ci --ignore-scripts
npm test
```

The CLI prints every unique finding, with neither session memory nor a
cap. Expected hook failures exit 0 with empty stderr; unexpected failures
exit 1 visibly. [CONTRIBUTING.md](CONTRIBUTING.md) describes fault tests and
the monthly upstream merge.

## Versions and known limits

`package.json` names the package `tupelo-honey` 0.0.5, and every fork
manifest carries the same version, so Pi displays tupelo-honey 0.0.5. The
separate `honey` entry in the Codex marketplace keeps Honey's release, 1.4.0,
because its skills are Honey's. Distribution is git-only; this fork is not
published to npm.

`install.sh`, `install.ps1` and `bin/install.js` install this repository;
[INSTALL.md](INSTALL.md) and [docs/platforms.md](docs/platforms.md) list every
host. The fork merges upstream monthly; each new Honey version also raises the
fork version.

Honey's benchmark stays upstream; its numbers measure Honey, not this
writing layer. No blinded reader study of the layer's style has been published.

## Licenses and upstream documentation

MIT: [LICENSE](LICENSE). [NOTICE](NOTICE) holds every third-party notice:
`hooks/eco.js` and `hooks/eco-models.json` retain EcoLogits' MPL-2.0, the antirez
excerpts their BSD terms, and the Pi adapter's path resolution Pi's MIT notice.
The [provenance reference](docs/provenance.md) gives revisions and lines.

[Honey README at the pinned revision](https://github.com/Green-PT/honey-for-devs/blob/cc82b7e7250a8295b4ba556e0aa291d78a9ed38a/README.md)
contains Honey's own installation, benchmark and platform documentation.
