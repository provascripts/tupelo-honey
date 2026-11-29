# Contributing

Use Node 22 or later for the writing layer. From the repository root, run:

```sh
node --test "tests/*.test.mjs"
npm ci --ignore-scripts
npm test
```

The first command tests our layer; the other commands install and test Honey.
Compare Honey's counts with the clean pinned baseline on the same platform.
Record existing environmental failures and POSIX-only skips instead of changing
upstream code to hide them.

## Ownership and changes

Honey's unchanged files stay upstream; [provenance](docs/provenance.md) lists
the 61 upstream files the fork changes and the 324 it removes, Honey's bench/
among them. Identity and installation files name
tupelo-honey and this repository: package.json (also the Pi key),
package-lock.json, install.sh, install.ps1, bin/install.js, INSTALL.md,
docs/platforms.md, the root Codex, Devin, Kimi, Qoder and Gemini manifests,
the Codex and Grok marketplaces and plugins/honey's Codex manifest. Merged
additions cover LICENSE (our copyright line), tests/versions.test.js and
tests/codex-plugin.test.js (the fork's version and identity),
.github/workflows/ci.yml (the layer job on Node 22), and the Codex, OpenClaw
and Hermes generators with their 24 `honey` mirrors (the explicit mode alias
and this repository as homepage).
Four files are fork-owned with merge=ours: .claude-plugin/plugin.json,
.claude-plugin/marketplace.json, README.md and CHANGELOG.md.
Our 67 added source files hold the writing layer and command adapters.
Craft skills and the original Opah instructions live in tupelo-skills/.
After a change to the skills, mode runner, LICENSE, NOTICE or Claude plugin version,
run `node scripts/build-tupelo-commands.mjs` to rebuild the workspace command
mirrors and the shared bundle in plugins/tupelo-honey. The layer suite checks
these copies for drift. Use `npm run build` for the upstream rules and the
OpenClaw and Hermes Honey mirrors.

Keep hooks/profile.txt, docs/SPEC.md and observable behavior synchronized.
Every behavior change brings a runnable test. The family table in
hooks/lexer.mjs owns extensions, comment markers and quotes.
The lexer returns one record per source line, including a trailing empty line.
Handle expected I/O failures at the fallible call; unexpected failures stay visible.

Preserve valid Function, Design, Why, Teacher, Checklist and Guide comments.
Delete only Trivial and Backup comments. Debt takes a ceiling or defect and a
revisit trigger on its first line. Use the full nine-kind
[writing reference](docs/writing-reference.md). Compare stateful behavior with
a simple reference and inject failures. Clean local fixtures in finally blocks.
Update [provenance](docs/provenance.md) and keep the original notice of every quotation in NOTICE.

## Monthly upstream merge

Configure the local merge driver in every new clone:

```sh
git config merge.ours.driver true
git fetch upstream
git merge upstream/main
```

1. On a conflict, take Honey's version and reapply the fork's change above.
   Keep the removed files removed (`git rm` them again); when Honey changes
   bench/pricing.json, copy it to hooks/pricing.json.
2. Check that `git diff --name-only --diff-filter=M upstream/main HEAD` lists
   the 61 changed files of the provenance list (24 of them generated
   mirrors), and run both test suites.
3. Read `git diff <previous-upstream> upstream/main -- .claude-plugin/plugin.json .claude-plugin/marketplace.json README.md CHANGELOG.md`.
   Bring needed upstream changes into the owned files by hand. A new Honey
   release also raises the fork version.
4. Record `Honey <version> (<commit>)` in CHANGELOG.md.

Public interfaces, storage/wire formats and irreversible changes need approval
beyond the already authorized work. End each change with what remains unverified.
