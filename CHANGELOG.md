# Changelog

## 0.0.5

This release replaces the standalone Python craft gate in 0.0.4 with a
Tupelo writing layer on top of **Honey for devs 1.4.0**, pinned at
[`cc82b7e7250a8295b4ba556e0aa291d78a9ed38a`](https://github.com/Green-PT/honey-for-devs/tree/cc82b7e7250a8295b4ba556e0aa291d78a9ed38a).
The writing profile and checks are Tupelo's; the brevity engine, compression,
usage tooling and general-purpose Honey skills are inherited. This entry
compares the release tree with the published
[`v0.0.4`](https://github.com/provascripts/tupelo-honey/tree/v0.0.4), not with
Honey upstream or an intermediate Tupelo build.

### Breaking changes and migration

- The 0.0.4 Claude Code `Stop` gate, startup Git snapshot and deferred
  `UserPromptSubmit` review signals are gone. The new writing hook reports
  findings immediately after supported edits; it does not block the end of a
  turn. There is no staged or repository-wide replacement. Remove or update
  any locally configured hook or CI step that still calls `craft-gate.py`,
  `scripts/install-git-hook.sh` or `scripts/replay-history.py`.
- The Python scanner, comment-sync and metrics commands, their shared lexer,
  the shell mode wrapper, `tests/test-bin.py` and the old gate fixtures are
  no longer shipped. Existing automations using `craft-debt-scan`,
  `craft-comment-sync` or `craft-metrics` must be updated explicitly; the new
  `tupelo-honey check FILE [BEFORE]` is a per-file diagnostic, not a drop-in
  replacement for the old gate, historical replay or metrics reports.
- Retired automatic analyses include TRIVIAL, the repository-wide ORPHAN
  pass, HELPER and the RHYTHM, VAGUE and NO-* review signals. DMOD, GRID and
  comment-density reports also no longer have the old metrics command.
  Comment quality, architecture and test adequacy still belong in craft
  review; the new checks do not try to enforce all of them.
- The generated `craft-standard` skill and its first-edit load are gone.
  The old `.agents/skills/craft-*` mirrors and
  `.cursor/rules/systems-craft.mdc` are removed; use the native Tupelo plugin
  or the new workspace installer. If upgrading a workspace where 0.0.4
  files were copied by hand, remove only the old plugin-owned copies you no
  longer need. The workspace command installer does not overwrite differing files.
- Use Node.js 22 or later for Tupelo hooks, the mode runner and workspace
  installer. Python is no longer required for writing checks. Distribution
  is via Git/plugin managers; the npm manifest is private. The
  [installation guide](INSTALL.md) covers host-specific setup.

### Writing profile and craft skills

- `hooks/profile.txt` supplies eleven rules directly: user scope first, data
  and invariants before control flow, deep modules, reuse before new code,
  one cohesive work function, full comments, explicit debt, deletion first,
  proportionate failure handling, protections kept at full strength, and
  same-turn verification. It puts function contracts above definitions and
  protects Guide comments. It draws on eight antirez programs; brevity applies
  to chat and handoffs, not to human comments or documentation. The root
  `AGENTS.md` and `CLAUDE.md` now serve the Honey-based distribution; the
  Tupelo profile is delivered by the supported hosts.
- Claude Code delivers the profile at `SessionStart` and `SubagentStart`;
  Pi supplies it before each agent turn. Honey's `off` setting leaves the
  writing profile and deterministic checks active on these hosts.
- The four revised skills move from `skills/` to `tupelo-skills/`:
  `craft-design` starts from representation, invariants and narrow contracts;
  `craft-code` uses cohesive work functions, short Guide labels and explicit
  resource ownership and cleanup; `craft-review` separates useful comments
  from Trivial and Backup comments and checks comment-to-code drift;
  `craft-verify` uses a simple oracle, deterministic fault injection,
  boundary cases and representation-threshold crossings. Language-specific
  examples remain on-demand, with pinned antirez sources and documented
  limitations in the [writing reference](docs/writing-reference.md) and
  [provenance notes](docs/provenance.md).
- The two existing read-only craft agents, `hive-craft-scout` and
  `hive-craft-reviewer`, use the new layer and compact handoffs. They are
  distinct from the three general Honey hive agents.

### Deterministic checks and CLI

Claude Code runs the Node checker after `Edit`, `Write` and `MultiEdit`.
Pi adapts its built-in `edit` and `write` events. The checker makes no model
request. Its scope is the tool event, not every mutation a shell or Git
command can make.

| Check | What changes in 0.0.5 |
| --- | --- |
| DEBT | The new grammar is case-sensitive. A `shortcut:` needs a numeric ceiling; `shortcut:` and `FIXME:` need `;` followed by at least two words. The checker reports `TODO`, `NO-CEILING` or `NO-TRIGGER`. Legacy `honey:` and lowercase `fixme:` are no longer recognized by this hook. |
| BACKUP | Uses a simpler heuristic: at least two consecutive, standalone code-shaped comment lines, with exemptions for lists and introduced examples. |
| DROPPED | New: looks for a reduction in both comment lines and words when the normalized code in an edit fragment is unchanged. |
| ORPHAN | Looks for structured references to removed names in the edited fragment, not through repository-wide `git grep`. |
| HEADER | Checks qualifying `Write` events with at least 20 lines of code for an opening Design comment. It is not limited to newly created files. |
| CONTRACT | Flags function-contract comments beside C header prototypes where the profile asks for a contract above the definition instead. |
| TIED | Scans qualifying `test_<name>.c` files for direct inclusion of the implementation `.c` or likely hook definitions that tie a test to that implementation. It is a heuristic, not proof of coupling. |

Hook output is deduplicated, capped at five lines including any overflow
summary, and optionally remembered per session when `CLAUDE_PLUGIN_DATA` is
available. `tupelo-honey check FILE [BEFORE]` runs the applicable comment
checks without the hook cap or session memory; supply `BEFORE` for edit
comparisons. The standalone CLI does not run TIED. See the
[checker specification](docs/SPEC.md) for exact matches, failure handling
and lexer limits.

### Commands and measured optimization

- `/honey` and `/tupelo` retain their command names but now use Honey's shared
  state. Supported modes are `lite`, `full`, `ultra` and `off`. A project
  override wins over the global default, and `default <mode>` changes the
  fallback rather than clearing the override. Before 0.0.5, a bare mode
  applied only to the session and the default lived in `.tupelo-honey-mode`.
  A bare mode now persists for the project; set your default again if
  migrating from the old file. `CLAUDE_CONFIG_DIR` or
  `~/.claude` locates the state. The Claude `/tupelo` skill, Pi aliases and
  portable runner share strict argument validation: no argument selects
  `full`, invalid arguments leave state unchanged, and the runner passes an
  argument array to the state process rather than constructing shell text.
  Previously an empty command restored the default for that session.
  The inherited Claude `/honey` skill still uses its own state command.
- `/opah` is new and explicitly requested, not part of normal writing or an
  automatic optimization hook. The skill establishes a workload and a
  correctness/ownership/durability contract, runs the tests, preserves a
  rollback point and takes at least five baseline measurements. It changes
  one representation at a time, then alternates old and new runs under the
  same build and load. The default keep rule is passing tests, at least a
  1.2× improvement in the chosen median or worst-call measure, and a gain
  beyond the observed spread; otherwise the agent restores its change. A
  smaller Cachegrind gain is opt-in. Changes to file format, threading or
  ownership require approval.
- Opah's on-demand [move catalogue](tupelo-skills/opah/SKILL.md#moves-each-for-one-cost)
  covers in-memory time and space, worst-case call latency and disk or
  database cost. The command guides an agent through a measurement routine;
  it is not itself a benchmark runner or a measured speedup for Tupelo.

### Hosts and installation

- **Claude Code:** installs as `tupelo-honey@provascripts`; the marketplace
  and plugin manifests carry the new identity and version. The package
  combines Honey and Tupelo hook registrations, both families of skills
  and both agent groups. `/tupelo-honey:opah` is the qualified Opah name.
  The marketplace address is unchanged from 0.0.4. Unlike the previous
  coexistence advice, the new README recommends uninstalling a separate
  upstream Honey plugin to avoid loading Honey twice.
- **Pi:** new Git-installable TypeScript extension and package registration.
  Loads the profile, four craft skills and two same-session prompt
  templates; adds the CLI to `PATH`; exposes `/honey`, `/tupelo` and native
  `/opah`; shows the effective mode as `🍯 Tupelo:<mode>`. Path handling
  follows Pi's tool paths, including leading `@`, `~`, file URLs and Windows
  shell drive paths. `pi -e ./pi-extension.ts` loads the adapter only, not
  the package's skills or prompts. The inherited Honey skill and agent
  catalogs are not added to the Pi package lists.
- **Codex and Antigravity:** a shared skill plugin in
  `plugins/tupelo-honey/` carries the three command skills and four craft
  skills. Codex offers the Tupelo marketplace entry and `$opah`; the
  separate legacy `honey` entry keeps version 1.4.0. Antigravity installs
  from the nested bundle, not the checkout root. Both also have a workspace
  route. Use one route per host to avoid duplicate skills.
- **Devin, Kimi, Qoder and Grok:** new native plugin metadata. Devin and
  Qoder can install the shared bundle directly, Kimi can install from the
  root, and Grok can use the marketplace or the shared bundle's compatible
  Claude manifest. Invocation and namespacing follow the host; the
  [README](README.md#commands-shipped-with-this-checkout) gives the commands.
- **Editor and workspace routes:** the command installer supports eight
  targets (`agents`, `gemini`, `cline`, `copilot`, `cursor`, `kiro`, `qoder`,
  `windsurf`). It installs the seven skills, ships a mode runner that also
  works in ES module workspaces, and refuses to replace differing files.
  The `gemini` target also generates native TOML commands; the Git-installed
  Gemini extension supplies context, not those workspace commands. The
  checkout carries command mirrors for `.agents`, Cline, Cursor, Copilot,
  Qoder, Windsurf, Hermes and OpenClaw. Separate generated Honey rule files
  cover nine rule locations, including Kiro, Kilo, Antigravity and generic
  `AGENTS.md` consumers.
- **Hermes, OpenClaw, OpenCode and oh-my-pi:** the installers add the
  corresponding native pathways and rules. Hermes and OpenClaw installers
  copy the checkout's skill mirrors, including Opah and Tupelo, rather than
  fetching a separate Honey copy; keep the `honey` and `tupelo` skills as
  siblings. OpenClaw does not autodiscover `.openclaw/skills/` by itself.
  OpenCode's global install supplies Honey rules and skills; use the
  `agents` workspace target for the Tupelo command and craft bundle.
  oh-my-pi is an inherited Honey install route, distinct from Pi's native
  Tupelo extension.
- **Universal installers:** Bash, PowerShell and Node entry points target
  this repository. They add discovery, a wizard where supported, target
  selection, dry run, uninstall, optional editor rules and Claude statusline
  wiring. Outside Claude Code and Pi, the portable Tupelo commands are
  model-mediated and do not add automatic Tupelo write checks, profile
  injection or the Pi badge. See [platforms](docs/platforms.md) for scope.

### Inherited Honey 1.4.0 features now shipped with Tupelo

- Honey's three levers cover smaller code, terse chat and compact handoffs.
  The shipped skills cover standalone chat, dense UI design, review, debt,
  project memory, memory-file compression, recurring-loop cost, eco
  reporting, large inputs, Superpowers integration and hive dispatch. The
  general hive adds `hive-scout`, `hive-reviewer` and `hive-builder`.
- On Claude Code, active Honey can inject a Git-tracked reuse map and
  separate worker/reviewer directives, and record session transcript paths
  for usage accounting. These inherited hooks are separate from Tupelo's
  always-delivered writing profile; `HONEY_MAP=0` disables the map.
- `eso` / `eson` and `eso/` add a lossless JSON-oriented wire format for
  structured handoffs. CCR (`eson crush` / `retrieve`) samples repetitive
  output and keeps recoverable detail; Claude's Bash hook can apply it
  automatically on Claude Code 2.1.121 or later. Array recovery gives back
  JSON records, not necessarily their original whitespace; use the printed
  `eson retrieve` command when the sentinel alone does not resolve. PX is
  separate: an external `pxpipe` workflow for read-only bulk input. Neither
  belongs to the deterministic comment checker.
- `honey-check memory` and `honey-check fidelity` check project-memory
  integrity and invariants across memory-file rewrites. `honey-usage`
  reports from local Claude Code, Codex and OpenCode logs, not Pi logs.
  Token totals come from the logs; cost, carbon and benchmark-based savings
  are estimates. Pricing is stored in `hooks/pricing.json`. The optional
  Claude statusline wiring is included, but in this build the CO₂ suffix
  can fall back to the mode-only badge. The reporting CLI is separate.
- The inherited Honey benchmark, its result-reading `honey-gain` skill,
  benchmark docs/tests and npm development dependencies are not part of
  this release. The old Tupelo replay results are also no longer shipped.
  [Upstream results](https://github.com/Green-PT/honey-for-devs/tree/cc82b7e7250a8295b4ba556e0aa291d78a9ed38a/bench)
  measure Honey, not the Tupelo profile or Opah; no new blinded reader
  study is claimed here.

### Verification, documentation and distribution

- Node 20 CI runs the inherited Honey tests and rule-mirror check. A
  separate Node 22 job runs the Tupelo `.test.mjs` layer without fetching
  a test dependency. The release adds hook, CLI, lexer, rule and bundle
  generation, installer, package, mode, Pi adapter and usage tests. Layer
  acceptance and hidden-case fixtures replace the old Python gate suite;
  they do not establish parity with its removed findings.
- New documentation covers installation, supported hosts, writing rules,
  exact diagnostic behavior, handoffs and large inputs, usage and carbon
  estimates, contribution and upstream merges. Source paths and excerpt
  revisions are recorded in [provenance](docs/provenance.md). The logo and
  Claude icon are byte-identical to 0.0.4.
- The root [LICENSE](LICENSE) retains MIT terms and credits the upstream
  and fork authors. [NOTICE](NOTICE) collects third-party notices,
  including the six antirez sources, Pi and EcoLogits, and is carried with
  the generated plugin bundles and supported installer copies. The files
  `hooks/eco.js` and `hooks/eco-models.json` are MPL-2.0; the config documents
  the engine's license. The craft references and Opah describe Redis and
  Pike's principles in their own words.

### File comparison

The published `v0.0.4` tree at `ca26e6a54fd04a72a2e3f9ff13d21b7b49f6aab3`
contains **129 files**; the 0.0.5 release tree contains **332**, excluding Git
metadata. Compared by path and bytes: **315 new paths, 112 absent old
paths, 15 changed paths and 2 unchanged paths**. A move or generated mirror
can count as both an old path removed and a new path added. Most new paths
are inherited Honey code, skills, tests or generated copies, not 315 new
Tupelo features.

The two unchanged files are `assets/logo.jpg` and `.claude-plugin/icon.png`.

<details>
<summary>Added (315)</summary>

```text
.agents/plugins/marketplace.json
.agents/rules/honey.md
.agents/skills/honey/agents/openai.yaml
.agents/skills/opah/SKILL.md
.agents/skills/opah/agents/openai.yaml
.agents/skills/tupelo/LICENSE
.agents/skills/tupelo/NOTICE
.agents/skills/tupelo/agents/openai.yaml
.agents/skills/tupelo/scripts/honey-state.cjs
.agents/skills/tupelo/scripts/tupelo-mode.mjs
.antigravity-plugin/plugin.json
.clinerules/honey.md
.clinerules/skills/honey/SKILL.md
.clinerules/skills/opah/SKILL.md
.clinerules/skills/tupelo/LICENSE
.clinerules/skills/tupelo/NOTICE
.clinerules/skills/tupelo/SKILL.md
.clinerules/skills/tupelo/scripts/honey-state.cjs
.clinerules/skills/tupelo/scripts/tupelo-mode.mjs
.codex-plugin/plugin.json
.cursor/rules/honey.mdc
.cursor/skills/honey/SKILL.md
.cursor/skills/opah/SKILL.md
.cursor/skills/tupelo/LICENSE
.cursor/skills/tupelo/NOTICE
.cursor/skills/tupelo/SKILL.md
.cursor/skills/tupelo/scripts/honey-state.cjs
.cursor/skills/tupelo/scripts/tupelo-mode.mjs
.devin-plugin/plugin.json
.gitattributes
.github/copilot-instructions.md
.github/skills/honey/SKILL.md
.github/skills/opah/SKILL.md
.github/skills/tupelo/LICENSE
.github/skills/tupelo/NOTICE
.github/skills/tupelo/SKILL.md
.github/skills/tupelo/scripts/honey-state.cjs
.github/skills/tupelo/scripts/tupelo-mode.mjs
.github/workflows/ci.yml
.grok-plugin/marketplace.json
.hermes/skills/honey-ccr/SKILL.md
.hermes/skills/honey-compress/SKILL.md
.hermes/skills/honey-debt/SKILL.md
.hermes/skills/honey-design/SKILL.md
.hermes/skills/honey-eco/SKILL.md
.hermes/skills/honey-hive/SKILL.md
.hermes/skills/honey-loop/SKILL.md
.hermes/skills/honey-memory/SKILL.md
.hermes/skills/honey-px/SKILL.md
.hermes/skills/honey-review/SKILL.md
.hermes/skills/honey-superpowers/SKILL.md
.hermes/skills/honey/SKILL.md
.hermes/skills/opah/SKILL.md
.hermes/skills/tupelo/LICENSE
.hermes/skills/tupelo/NOTICE
.hermes/skills/tupelo/SKILL.md
.hermes/skills/tupelo/scripts/honey-state.cjs
.hermes/skills/tupelo/scripts/tupelo-mode.mjs
.kilo/rules/honey.md
.kimi-plugin/plugin.json
.kiro/steering/honey.md
.openclaw/skills/honey-ccr/SKILL.md
.openclaw/skills/honey-compress/SKILL.md
.openclaw/skills/honey-debt/SKILL.md
.openclaw/skills/honey-design/SKILL.md
.openclaw/skills/honey-eco/SKILL.md
.openclaw/skills/honey-hive/SKILL.md
.openclaw/skills/honey-loop/SKILL.md
.openclaw/skills/honey-memory/SKILL.md
.openclaw/skills/honey-px/SKILL.md
.openclaw/skills/honey-review/SKILL.md
.openclaw/skills/honey-superpowers/SKILL.md
.openclaw/skills/honey/SKILL.md
.openclaw/skills/opah/SKILL.md
.openclaw/skills/tupelo/LICENSE
.openclaw/skills/tupelo/NOTICE
.openclaw/skills/tupelo/SKILL.md
.openclaw/skills/tupelo/scripts/honey-state.cjs
.openclaw/skills/tupelo/scripts/tupelo-mode.mjs
.qoder-plugin/plugin.json
.qoder/rules/honey.md
.qoder/skills/honey/SKILL.md
.qoder/skills/opah/SKILL.md
.qoder/skills/tupelo/LICENSE
.qoder/skills/tupelo/NOTICE
.qoder/skills/tupelo/SKILL.md
.qoder/skills/tupelo/scripts/honey-state.cjs
.qoder/skills/tupelo/scripts/tupelo-mode.mjs
.windsurf/rules/honey.md
.windsurf/skills/honey/SKILL.md
.windsurf/skills/opah/SKILL.md
.windsurf/skills/tupelo/LICENSE
.windsurf/skills/tupelo/NOTICE
.windsurf/skills/tupelo/SKILL.md
.windsurf/skills/tupelo/scripts/honey-state.cjs
.windsurf/skills/tupelo/scripts/tupelo-mode.mjs
INSTALL.md
NOTICE
agents/hive-builder.md
agents/hive-reviewer.md
agents/hive-scout.md
bin/check.js
bin/eso.js
bin/install.js
bin/tupelo-honey
bin/usage.js
docs/SPEC.md
docs/carbon-and-usage.md
docs/contributing.md
docs/handoffs-and-big-input.md
docs/platforms.md
docs/provenance.md
docs/skills.md
docs/writing-reference.md
eso/README.md
eso/SPEC.md
eso/ccr.js
eso/ccr.test.js
eso/index.js
eso/index.test.js
gemini-extension.json
hooks/eco-config.json
hooks/eco-models.json
hooks/eco.js
hooks/honey-session.js
hooks/honey-session.test.js
hooks/honey-state.js
hooks/honey-state.test.js
hooks/honey-subagent.js
hooks/honey-subagent.test.js
hooks/hooks-json.test.js
hooks/lexer.mjs
hooks/logcompress-hook-impl.js
hooks/logcompress-hook.js
hooks/logcompress-hook.test.js
hooks/logcompress.js
hooks/logcompress.test.js
hooks/precompress-cli.js
hooks/precompress.js
hooks/precompress.test.js
hooks/pricing.json
hooks/profile.txt
hooks/statusline.js
hooks/tupelo-hooks.json
hooks/tupelo-mode.mjs
hooks/tupelo.mjs
install.ps1
install.sh
package-lock.json
package.json
pi-extension.ts
plugins/honey/.codex-plugin/plugin.json
plugins/honey/LICENSE
plugins/honey/NOTICE
plugins/honey/skills/honey-ccr/SKILL.md
plugins/honey/skills/honey-chat/COMPACT.md
plugins/honey/skills/honey-chat/SKILL.md
plugins/honey/skills/honey-compress/SKILL.md
plugins/honey/skills/honey-debt/SKILL.md
plugins/honey/skills/honey-design/SKILL.md
plugins/honey/skills/honey-eco/SKILL.md
plugins/honey/skills/honey-hive/SKILL.md
plugins/honey/skills/honey-loop/SKILL.md
plugins/honey/skills/honey-memory/SKILL.md
plugins/honey/skills/honey-px/SKILL.md
plugins/honey/skills/honey-review/SKILL.md
plugins/honey/skills/honey-superpowers/SKILL.md
plugins/honey/skills/honey/LICENSE
plugins/honey/skills/honey/NOTICE
plugins/honey/skills/honey/SKILL.md
plugins/honey/skills/honey/cline-rule.md
plugins/tupelo-honey/.antigravity-plugin/plugin.json
plugins/tupelo-honey/.claude-plugin/plugin.json
plugins/tupelo-honey/.codex-plugin/plugin.json
plugins/tupelo-honey/.devin-plugin/plugin.json
plugins/tupelo-honey/.kimi-plugin/plugin.json
plugins/tupelo-honey/.qoder-plugin/plugin.json
plugins/tupelo-honey/LICENSE
plugins/tupelo-honey/NOTICE
plugins/tupelo-honey/README.md
plugins/tupelo-honey/skills/craft-code/SKILL.md
plugins/tupelo-honey/skills/craft-code/references/cleanup-c.md
plugins/tupelo-honey/skills/craft-code/references/cleanup-cpp.md
plugins/tupelo-honey/skills/craft-code/references/cleanup-go.md
plugins/tupelo-honey/skills/craft-code/references/cleanup-java.md
plugins/tupelo-honey/skills/craft-code/references/cleanup-python.md
plugins/tupelo-honey/skills/craft-code/references/cleanup-rust.md
plugins/tupelo-honey/skills/craft-code/references/cleanup-typescript.md
plugins/tupelo-honey/skills/craft-code/references/cleanup-zig.md
plugins/tupelo-honey/skills/craft-code/references/layout-c.md
plugins/tupelo-honey/skills/craft-code/references/layout-cpp.md
plugins/tupelo-honey/skills/craft-code/references/layout-csharp.md
plugins/tupelo-honey/skills/craft-code/references/layout-go.md
plugins/tupelo-honey/skills/craft-code/references/layout-python.md
plugins/tupelo-honey/skills/craft-code/references/layout-rust.md
plugins/tupelo-honey/skills/craft-code/references/layout-swift.md
plugins/tupelo-honey/skills/craft-code/references/layout-zig.md
plugins/tupelo-honey/skills/craft-code/references/rax-excerpts-c.md
plugins/tupelo-honey/skills/craft-design/SKILL.md
plugins/tupelo-honey/skills/craft-design/references/encodings.md
plugins/tupelo-honey/skills/craft-design/references/header-c.md
plugins/tupelo-honey/skills/craft-design/references/header-cpp.md
plugins/tupelo-honey/skills/craft-design/references/header-go.md
plugins/tupelo-honey/skills/craft-design/references/header-java.md
plugins/tupelo-honey/skills/craft-design/references/header-python.md
plugins/tupelo-honey/skills/craft-design/references/header-rust.md
plugins/tupelo-honey/skills/craft-design/references/header-typescript.md
plugins/tupelo-honey/skills/craft-design/references/header-zig.md
plugins/tupelo-honey/skills/craft-design/references/moves.md
plugins/tupelo-honey/skills/craft-review/SKILL.md
plugins/tupelo-honey/skills/craft-verify/SKILL.md
plugins/tupelo-honey/skills/craft-verify/references/boundaries-c.md
plugins/tupelo-honey/skills/craft-verify/references/differential-cpp.md
plugins/tupelo-honey/skills/craft-verify/references/differential-go.md
plugins/tupelo-honey/skills/craft-verify/references/differential-java.md
plugins/tupelo-honey/skills/craft-verify/references/differential-python.md
plugins/tupelo-honey/skills/craft-verify/references/differential-rust.md
plugins/tupelo-honey/skills/craft-verify/references/differential-typescript.md
plugins/tupelo-honey/skills/craft-verify/references/fault-injection-c.md
plugins/tupelo-honey/skills/craft-verify/references/fault-injection-python.md
plugins/tupelo-honey/skills/craft-verify/references/fault-injection-zig.md
plugins/tupelo-honey/skills/honey/SKILL.md
plugins/tupelo-honey/skills/honey/agents/openai.yaml
plugins/tupelo-honey/skills/opah/SKILL.md
plugins/tupelo-honey/skills/opah/agents/openai.yaml
plugins/tupelo-honey/skills/tupelo/LICENSE
plugins/tupelo-honey/skills/tupelo/NOTICE
plugins/tupelo-honey/skills/tupelo/SKILL.md
plugins/tupelo-honey/skills/tupelo/agents/openai.yaml
plugins/tupelo-honey/skills/tupelo/scripts/honey-state.cjs
plugins/tupelo-honey/skills/tupelo/scripts/tupelo-mode.mjs
scripts/build-codex-plugin.js
scripts/build-eco-models.py
scripts/build-hermes-skills.js
scripts/build-openclaw-skills.js
scripts/build-rules.js
scripts/build-tupelo-commands.mjs
scripts/eco-session.js
scripts/eco_report.py
skills/honey-ccr/SKILL.md
skills/honey-chat/COMPACT.md
skills/honey-chat/SKILL.md
skills/honey-compress/SKILL.md
skills/honey-debt/SKILL.md
skills/honey-design/SKILL.md
skills/honey-eco/SKILL.md
skills/honey-hive/SKILL.md
skills/honey-loop/SKILL.md
skills/honey-memory/SKILL.md
skills/honey-px/SKILL.md
skills/honey-review/SKILL.md
skills/honey-superpowers/SKILL.md
skills/honey/LICENSE
skills/honey/NOTICE
skills/honey/cline-rule.md
tests/acceptance.test.mjs
tests/check.test.js
tests/codex-plugin.test.js
tests/fixtures/usage/claude/projects/proj-a/s1.jsonl
tests/fixtures/usage/claude/projects/proj-b/s2.jsonl
tests/fixtures/usage/codex/sessions/2026/01/02/rollout-a.jsonl
tests/hermes-skills.test.js
tests/hidden.test.mjs
tests/honey-chat-compact.test.js
tests/install.test.js
tests/openclaw-skills.test.js
tests/package.test.mjs
tests/pi-extension.test.mjs
tests/tupelo-commands.test.mjs
tests/tupelo.test.mjs
tests/usage.test.js
tests/versions.test.js
tupelo-skills/craft-code/SKILL.md
tupelo-skills/craft-code/references/cleanup-c.md
tupelo-skills/craft-code/references/cleanup-cpp.md
tupelo-skills/craft-code/references/cleanup-go.md
tupelo-skills/craft-code/references/cleanup-java.md
tupelo-skills/craft-code/references/cleanup-python.md
tupelo-skills/craft-code/references/cleanup-rust.md
tupelo-skills/craft-code/references/cleanup-typescript.md
tupelo-skills/craft-code/references/cleanup-zig.md
tupelo-skills/craft-code/references/layout-c.md
tupelo-skills/craft-code/references/layout-cpp.md
tupelo-skills/craft-code/references/layout-csharp.md
tupelo-skills/craft-code/references/layout-go.md
tupelo-skills/craft-code/references/layout-python.md
tupelo-skills/craft-code/references/layout-rust.md
tupelo-skills/craft-code/references/layout-swift.md
tupelo-skills/craft-code/references/layout-zig.md
tupelo-skills/craft-code/references/rax-excerpts-c.md
tupelo-skills/craft-design/SKILL.md
tupelo-skills/craft-design/references/encodings.md
tupelo-skills/craft-design/references/header-c.md
tupelo-skills/craft-design/references/header-cpp.md
tupelo-skills/craft-design/references/header-go.md
tupelo-skills/craft-design/references/header-java.md
tupelo-skills/craft-design/references/header-python.md
tupelo-skills/craft-design/references/header-rust.md
tupelo-skills/craft-design/references/header-typescript.md
tupelo-skills/craft-design/references/header-zig.md
tupelo-skills/craft-design/references/moves.md
tupelo-skills/craft-review/SKILL.md
tupelo-skills/craft-verify/SKILL.md
tupelo-skills/craft-verify/references/boundaries-c.md
tupelo-skills/craft-verify/references/differential-cpp.md
tupelo-skills/craft-verify/references/differential-go.md
tupelo-skills/craft-verify/references/differential-java.md
tupelo-skills/craft-verify/references/differential-python.md
tupelo-skills/craft-verify/references/differential-rust.md
tupelo-skills/craft-verify/references/differential-typescript.md
tupelo-skills/craft-verify/references/fault-injection-c.md
tupelo-skills/craft-verify/references/fault-injection-python.md
tupelo-skills/craft-verify/references/fault-injection-zig.md
tupelo-skills/opah/SKILL.md
tupelo-skills/tupelo/SKILL.md
```

</details>

<details>
<summary>Removed at their old paths (112)</summary>

```text
.agents/skills/craft-code/SKILL.md
.agents/skills/craft-code/references/cleanup-c.md
.agents/skills/craft-code/references/cleanup-cpp.md
.agents/skills/craft-code/references/cleanup-go.md
.agents/skills/craft-code/references/cleanup-java.md
.agents/skills/craft-code/references/cleanup-python.md
.agents/skills/craft-code/references/cleanup-rust.md
.agents/skills/craft-code/references/cleanup-typescript.md
.agents/skills/craft-code/references/cleanup-zig.md
.agents/skills/craft-code/references/layout-c.md
.agents/skills/craft-code/references/layout-cpp.md
.agents/skills/craft-code/references/layout-csharp.md
.agents/skills/craft-code/references/layout-go.md
.agents/skills/craft-code/references/layout-python.md
.agents/skills/craft-code/references/layout-rust.md
.agents/skills/craft-code/references/layout-swift.md
.agents/skills/craft-code/references/layout-zig.md
.agents/skills/craft-code/references/rax-excerpts-c.md
.agents/skills/craft-design/SKILL.md
.agents/skills/craft-design/references/encodings.md
.agents/skills/craft-design/references/header-c.md
.agents/skills/craft-design/references/header-cpp.md
.agents/skills/craft-design/references/header-go.md
.agents/skills/craft-design/references/header-java.md
.agents/skills/craft-design/references/header-python.md
.agents/skills/craft-design/references/header-rust.md
.agents/skills/craft-design/references/header-typescript.md
.agents/skills/craft-design/references/header-zig.md
.agents/skills/craft-review/SKILL.md
.agents/skills/craft-verify/SKILL.md
.agents/skills/craft-verify/references/boundaries-c.md
.agents/skills/craft-verify/references/differential-cpp.md
.agents/skills/craft-verify/references/differential-go.md
.agents/skills/craft-verify/references/differential-java.md
.agents/skills/craft-verify/references/differential-python.md
.agents/skills/craft-verify/references/differential-rust.md
.agents/skills/craft-verify/references/differential-typescript.md
.agents/skills/craft-verify/references/fault-injection-c.md
.agents/skills/craft-verify/references/fault-injection-python.md
.agents/skills/craft-verify/references/fault-injection-zig.md
.cursor/rules/systems-craft.mdc
bench/corpus-v0.0.3.json
bench/corpus-v0.0.4.json
bench/replay-v0.0.3.json
bench/replay-v0.0.4.json
bench/report-0.0.4.md
bench/smoke-0.0.4.md
bin/craft-comment-sync.py
bin/craft-debt-scan.py
bin/craft-debt-scan.sh
bin/craft-gate.py
bin/craft-metrics.py
bin/craft-mode.sh
bin/craftlib.py
scripts/install-git-hook.sh
scripts/replay-history.py
scripts/sync-mirrors.sh
skills/craft-code/SKILL.md
skills/craft-code/references/cleanup-c.md
skills/craft-code/references/cleanup-cpp.md
skills/craft-code/references/cleanup-go.md
skills/craft-code/references/cleanup-java.md
skills/craft-code/references/cleanup-python.md
skills/craft-code/references/cleanup-rust.md
skills/craft-code/references/cleanup-typescript.md
skills/craft-code/references/cleanup-zig.md
skills/craft-code/references/layout-c.md
skills/craft-code/references/layout-cpp.md
skills/craft-code/references/layout-csharp.md
skills/craft-code/references/layout-go.md
skills/craft-code/references/layout-python.md
skills/craft-code/references/layout-rust.md
skills/craft-code/references/layout-swift.md
skills/craft-code/references/layout-zig.md
skills/craft-code/references/rax-excerpts-c.md
skills/craft-design/SKILL.md
skills/craft-design/references/encodings.md
skills/craft-design/references/header-c.md
skills/craft-design/references/header-cpp.md
skills/craft-design/references/header-go.md
skills/craft-design/references/header-java.md
skills/craft-design/references/header-python.md
skills/craft-design/references/header-rust.md
skills/craft-design/references/header-typescript.md
skills/craft-design/references/header-zig.md
skills/craft-review/SKILL.md
skills/craft-standard/SKILL.md
skills/craft-verify/SKILL.md
skills/craft-verify/references/boundaries-c.md
skills/craft-verify/references/differential-cpp.md
skills/craft-verify/references/differential-go.md
skills/craft-verify/references/differential-java.md
skills/craft-verify/references/differential-python.md
skills/craft-verify/references/differential-rust.md
skills/craft-verify/references/differential-typescript.md
skills/craft-verify/references/fault-injection-c.md
skills/craft-verify/references/fault-injection-python.md
skills/craft-verify/references/fault-injection-zig.md
skills/tupelo/SKILL.md
tests/fixtures/antirez-style.c
tests/fixtures/c-macros-ifdef.c
tests/fixtures/c-packed-bitfields.c
tests/fixtures/cpp-members.cpp
tests/fixtures/csharp-layout.cs
tests/fixtures/go-struct-tags.go
tests/fixtures/literals.py
tests/fixtures/python-ctypes.py
tests/fixtures/python-dataclass.py
tests/fixtures/rust-repr-lifetimes.rs
tests/fixtures/typescript-interface.ts
tests/fixtures/zig-packed.zig
tests/test-bin.py
```

</details>

<details>
<summary>Modified (15)</summary>

```text
.agents/skills/honey/SKILL.md
.agents/skills/tupelo/SKILL.md
.claude-plugin/marketplace.json
.claude-plugin/plugin.json
.gitignore
AGENTS.md
CHANGELOG.md
CLAUDE.md
CONTRIBUTING.md
LICENSE
README.md
agents/hive-craft-reviewer.md
agents/hive-craft-scout.md
hooks/hooks.json
skills/honey/SKILL.md
```

</details>

## 0.0.4

See the [published 0.0.4 changelog](https://github.com/provascripts/tupelo-honey/blob/v0.0.4/CHANGELOG.md)
for the original gate, replay and craft-skill changes. Earlier Honey releases
are recorded in the pinned
[upstream changelog](https://github.com/Green-PT/honey-for-devs/blob/cc82b7e7250a8295b4ba556e0aa291d78a9ed38a/CHANGELOG.md).
