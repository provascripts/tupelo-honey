# Sources, composition and limits

## Honey fork base

The source is [Green-PT/honey-for-devs](https://github.com/Green-PT/honey-for-devs),
commit `cc82b7e7250a8295b4ba556e0aa291d78a9ed38a`, Honey for devs 1.4.0.
The complete upstream implementation remains in the fork, under [LICENSE](../LICENSE)
and [NOTICE](../NOTICE). hooks/eco.js and hooks/eco-models.json retain MPL-2.0.

Of the pinned revision's 464 files, the fork keeps 79 unchanged, changes 61
and removes 324.

- Removed: Honey's benchmark, bench/ (315 files), and what only served it:
  the honey-gain skill that read bench/results, with its three mirrors,
  docs/benchmark.md, the three tests of the bench apparatus and the npm
  development dependencies. bench/pricing.json moves to hooks/pricing.json,
  which bin/usage.js reads. assets/honey-banner.svg, which carried Honey's
  brand and which no file referenced, goes as well. Honey's benchmark and its
  results stay upstream at the pinned revision; the documents link there.
- Identity and installation name tupelo-honey 0.0.5 and this repository:
  package.json (also the Pi key) and package-lock.json; install.sh,
  install.ps1, bin/install.js, INSTALL.md and docs/platforms.md, which install
  `tupelo-honey@provascripts` and copy the checkout's OpenClaw and Hermes
  skills; the root Codex, Devin, Kimi, Qoder and Gemini manifests, which
  register Tupelo's shared skill bundle; .agents/plugins/marketplace.json and
  .grok-plugin/marketplace.json, which list the Tupelo entries; and
  plugins/honey/.codex-plugin/plugin.json, whose repository is this one.
- Merged additions: LICENSE (our copyright line), tests/versions.test.js and
  tests/codex-plugin.test.js (the fork's version and identity),
  .github/workflows/ci.yml (the layer job on Node 22, without the bench
  steps), and the Codex, Hermes and OpenClaw generators with their 24 Honey
  mirrors (a mode alias and this repository as homepage).
- Links into bench/ point upstream: NOTICE, .gitignore, bin/usage.js,
  scripts/eco-session.js, hooks/eco-config.json, tests/usage.test.js,
  docs/skills.md, docs/handoffs-and-big-input.md, docs/carbon-and-usage.md and
  eso/README.md.
- License labels: hooks/eco.js and hooks/eco-config.json name EcoLogits'
  license, MPL-2.0, where Honey wrote MIT; hooks/eco.js opens with the
  MPL-2.0 file notice, since that license applies to the whole file. NOTICE
  adds the layer's third-party notices after Honey's. The generator copies
  LICENSE and NOTICE into every bundle that leaves the repository root:
  plugins/tupelo-honey, plugins/honey, skills/honey and the tupelo skill of
  each command set.
- Fork-owned: .claude-plugin/plugin.json, .claude-plugin/marketplace.json,
  README.md and CHANGELOG.md.

Honey's authors keep their credit: LICENSE and NOTICE keep Green-PT's
copyright, the Hermes mirrors and plugins/honey name Honey's authors, and
plugins/honey keeps Honey's release, 1.4.0.
Other upstream files stay byte-identical to the pinned revision.

The added sources supply the writing profile, deterministic checks, craft
skills, command adapters, two read-only agents, Pi adapter, CLI, tests and
documents. The workspace command mirrors and plugins/tupelo-honey bundle
are generated from those sources and the repository's license and notices.

[hooks/profile.txt](../hooks/profile.txt) adapts Honey's minimum-code ladder
and preserves its reuse order and full protection list. It also states the
user's precedence: antirez-style rules govern the writing layer; Honey's
brevity governs chat, while human comments and documentation retain their
full voice. Honey itself owns its intensities and token levers.

The deterministic checks make zero model requests. Ordinary injected context
can still cost input tokens, so that property alone establishes neither cost
savings nor a causal style improvement.

## Pinned antirez excerpts

Attribution is repository-level, rather than a line-by-line authorship audit.
BSD-3-Clause applies to rax, sds and smallchat; BSD-2-Clause applies to kilo,
linenoise and dump1090. Their original notices are in [NOTICE](../NOTICE), separately from the fork's MIT license.
Ellipses or `[...]` mark gaps in quotations. The table lists original source
lines, rather than lines in this package's Markdown files.

| Project and revision | Source lines | Used for |
| --- | --- | --- |
| rax `1927550cb218ec3c3dda8b39d82d1d019bf0476d` | rax.c:78–80,144,184–187,257,265,269,323–332,846–847,855–899,1076–1077,1172–1173,1200–1201,1205,1753 | profile quotes (rule 6 labels: 269, 1205, 1753), voice models (Function and inner comments), defence and error-path moves |
| sds `5347739b1581fcba74fd5cab1fc21d2aef317d71` | sds.c:93–94,99–100,189–192,198–203,230,540–541; sds.h:45–74 | profile quote (one-line guard: 100), fallible call, voice models (Function and inner comments), overflow assertion and metadata ownership |
| kilo `323d93b29bd89a2cb446de90c4ed4fea1764176e` | kilo.c:186–196,536–537,737–738,836–837 | family table instead of selection branches; inner-comment voice models |
| linenoise `a473823d74b93eab2ba83480df16ed37617493f2` | linenoise.c:1–9,47–52,1298 | explicit scope and ignored write failure |
| smallchat `8fc6d387ceb9e1dab83182e7b89885e0f1b43f5a` | smallchat-server.c:140–143; chatlib.c:132–143 | accepted best-effort kernel buffering; allocator that stops a long-running program on out of memory |
| linenoise `e26268de5e56bfaad773786471844578fe9f7f4b` | linenoise.c:189–192,261–263 | voice models, from the last revision before commits co-authored by a model |
| dump1090 `0c3bb23eb447d4ae47c7013346fa6fa97482bb1d` | dump1090.c:394–399,686–688 | voice models, from the last revision before commits co-authored by a model |
| rax `cf2cf403b3f5bec963387ab8b24a03098eb9adf5` | rax.c:509 onward (raxGenericInsert, numbered split steps),886–899 (oom),raxShow; rax.h:32–117 (representation and node); rax-test.c:253–302 (fuzzTest) | retained C teaching and verification references; allocate-before-mutate move |
| sds `8a030c515c5fda1b433a7df87ae95869c45412cb` | sds.h:50–55 (sdshdr8); sds.c:84 onward (sdsnewlen),197 onward (sdsMakeRoomFor) | retained layout and ownership examples |

Original URLs use `https://github.com/antirez/<project>/blob/<revision>/<file>#L<line>`.
smallchat ships no license file and chatlib.c has no notice of its own; the
chatlib.c excerpt keeps the project's BSD-3-Clause notice, the one in
smallchat-server.c.
Historical references preserve the original excerpts and their trimming; they
teach resource ownership, rollback, invariants and reference-model verification,
rather than prescribing C layouts for Python or TypeScript.
Redis encoding facts in the retained encodings reference come from commit
`9da5a27` (2026-11-07), redis.conf and src/, and redis.io "Memory optimization".
Their thresholds are explicitly upstream defaults, rather than measurements
of an application using this package. The reference states the Redis facts
in its own words and quotes neither redis.io nor the Redis sources.

## Sources of the profile's method sentences

Besides the antirez code above, two profile sentences name a source. Both
were checked against the public texts listed here.

| Profile sentence | Source |
| --- | --- |
| a size fixed at creation takes one allocation for the header and the data, as sds does | sds.c sdsnewlen, one allocation for header and buffer (table above); [sds README](https://github.com/antirez/sds/blob/master/README.md), "single allocation has better cache locality" |
| only ENOENT from fopen means the file is absent, as djb warns | D. J. Bernstein, [Some thoughts on security after ten years of qmail 1.0](https://cr.yp.to/qmail/qmailsec-20071101.pdf) (2007): a failed stat() read as a missing file |

The profile paraphrases these sources and quotes none of them. The sentences
of rules 9 and 11 on undefined arguments name no author: they come from
measurements of generated tests, not from a source.

## Sources of the /opah command

`tupelo-skills/opah/SKILL.md` runs only when the user types `/opah`. It
paraphrases Pike's rules and its other sources. Redis
sources are tag [7.2.4](https://github.com/redis/redis/tree/7.2.4); SQLite
pages are on [sqlite.org](https://sqlite.org/).

| Skill sentence | Source |
| --- | --- |
| Pike's rules 1 to 5, paraphrased | Rob Pike, *Notes on Programming in C* (1989), "Complexity" |
| SQLite counts CPU cycles with cachegrind, repeatable to seven or more significant digits, wall time to about one; micro-optimizations of 0.1 percent | SQLite, [Measuring and reducing CPU usage](https://sqlite.org/cpu.html) |
| Redis keeps a small integer set sorted and searches it by halves | Redis `src/intset.c`, intsetSearch |
| raxFind passes no stack, so a lookup allocates nothing | Redis `src/rax.c`, raxFind and raxLowWalk |
| compact array up to a threshold, for memory; benchmarks and tests before raising it; new table built before the old array is freed | Redis [memory optimization](https://github.com/redis/redis-doc/blob/master/docs/management/optimization/memory-optimization.md) documentation and `src/t_set.c` |
| sds doubles below 1 MB, then adds 1 MB per step, and asserts against size overflow; sdsnewlen takes one block | Redis `src/sds.c`, _sdsMakeRoomFor and sdsnewlen; `src/sds.h`, SDS_MAX_PREALLOC |
| incremental rehash, one bucket per step, at most ten empty buckets per step | Redis `src/dict.c`, dictRehash |
| lazy free from 64 allocations up, because below that it is slower | Redis `src/lazyfree.c`, LAZYFREE_THRESHOLD |
| append-only writes gathered in a buffer before the reply; `always`, `everysec`, `no`; a truncated tail loaded and logged by default | Redis `src/aof.c`, the comment above flushAppendOnlyFile; `redis.conf`, appendfsync and aof-load-truncated |
| one flush per batch when the writes share one transaction | SQLite [FAQ](https://sqlite.org/faq.html#q19), question 19 |
| SQLite spends most of its time on disk I/O and keeps its page cache between transactions | SQLite, [Atomic Commit](https://sqlite.org/atomiccommit.html) |
| small blobs 35 percent faster than separate files | SQLite, [35% Faster Than The Filesystem](https://sqlite.org/fasterthanfs.html) |
| cdb: two disk accesses for a hit, one for a miss; fsync, checked close, rename | D. J. Bernstein, [cdb](https://cr.yp.to/cdb.html); cdb-0.75 `cdbmake.c` |
| log rewrite in a child process under a temporary name, new writes to a new segment | Redis `src/aof.c`, rewriteAppendOnlyFileBackground and openNewIncrAofForAppend |

## Runtime and host contracts

The runtime uses Node built-ins and an asserted one-record-per-line lexer.
Expected failure handling and fragment limits are defined by
[SPEC.md](SPEC.md), rather than by a silent catch-all.

The adapter fields were checked against Pi 1.5.2's installed
dist/core/tools/write.js, dist/core/tools/edit.js,
dist/core/extensions/types.d.ts and dist/core/session-manager.d.ts, and
again against Pi 1.7.0. Pi 1.7.0 resolves a tool path with resolveToCwd in
dist/core/tools/path-utils.js and dist/utils/paths.js: it drops a leading
`@`, turns Unicode spaces into spaces, rewrites a Git Bash drive path on
Windows, expands `~` and reads a file URL. The adapter resolves the same way
with Pi's regular expressions, whose MIT notice is in [NOTICE](../NOTICE).
Built-in write input is {path, content}; edit input is {path, edits}, with
{oldText, newText} per edit. before_agent_start exposes
systemPromptOptions.sections; tool_result exposes toolName, input, isError and
content. Session identity comes from sessionManager.getSessionId().
A partial content patch is scoped to those built-ins, which currently supply
no structuredContent; it is not a universal promise about custom tools.

The aliases reuse Honey's unchanged hooks/honey-state.js and its project/global
flags. Pi's registerCommand, getArgumentCompletions and sendMessage contracts
come from the same installed version's dist/core/extensions/types.d.ts and
extension documentation. A command message uses no triggerTurn, so changing
intensity itself starts no model request.

## Logo

provascripts generated assets/logo.jpg for this project with Google's
Gemini Omni Flash 1.2, and .claude-plugin/icon.png with Google's Gemini.

## What the evidence can establish

Software tests establish the specified transports and deterministic behavior,
not artistic quality or a causal style improvement. No blinded reader study
of the layer's style has been published.
