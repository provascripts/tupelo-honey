# Writing reference — Systems Craft + Honey (0.0.5)

Write less code and explain what remains, following antirez's small programs. hooks/profile.txt is the operational core; this reference explains its choices and the nine comment kinds. Follow the host's instruction hierarchy, project contracts and language conventions. Read only the sections pertinent to the task. Readability and semantic quality remain human judgments.

## 0. Scope, precedence and loading
- **Scope:** any language. Translate the examples to the language's idiomatic comment/doc syntax.
- **Precedence:** the host hierarchy and the project's contracts come first. The canonical writing profile is [hooks/profile.txt](../hooks/profile.txt); this reference adds examples, rather than another instruction layer.
- **Loading:** Claude Code loads the profile at SessionStart and SubagentStart, alongside Honey's own directive when active. Pi adds the profile to the `tupelo_honey` system-prompt section before each agent start. The four craft skills load on demand.
- **Size:** build requirements asked by the user and needed for correctness. Offer the most expensive requirement's cut before coding, and record inferred features under "Left out on purpose", three lines at most.
- **Defence:** handle expected failures at the fallible call, assert invariants and let unexpected failures reach the caller and tests.
- **Communication:** terse chat leaves source comments and documents at full strength.
- **Precedence over Honey:** these rules take precedence over Honey's levers. Honey's brevity governs chat; comments and documentation keep the full voice of rule 6 at every intensity. In every review, Honey's included, a redundant comment repeats its own line of code or holds commented-out code; Guide comments stay. On Claude Code and Pi, `/honey` and `/tupelo` share Honey's project intensity and `default <mode>` fallback. Pi registers both names natively and reads that state before each turn. Off leaves the writing profile and all seven checks active; a project override wins over the global default.
- **Hard boundaries for Honey:**
  - Never apply Lever 2 ("don't narrate code") or Lever 3 (compressed payloads) to code comments or docs: their reader is a human.
  - Never abbreviate prose words or identifiers: token counts for `config`, `implementation`, `request`, `response`, `function`, `authentication` and their short forms depend on the tokenizer and surrounding text. Any reported saving needs that measurement context; it does not establish readability or session cost. Terseness comes from dropping filler words, never from shortening words.
  - For Honey review commands, "redundant / narration comment" means **Trivial and Backup only** (§5). Never cut Function, Design, Why, Teacher, Checklist or Guide comments. Dispatched agents follow the same rule when delegation is permitted.
  - If `honey-compress` runs on this file, keep all 9 comment kinds distinct and code/ASCII blocks verbatim. (Without Honey installed, ignore Honey references.)

## 1. Lever 1 — Less Code, Deeper Modules
- **Simplicity is hard-won:** fight complexity at its two roots, unwillingness to make design sacrifices and accumulation of design errors. Prefer dropping a marginal requirement over complicating the core architecture (record sacrifices per §4). Pull complexity downward into deep modules with narrow public interfaces: one guard in the shared primitive beats one guard per call site, so grep all callers before patching.
- **Ladder first, then design:** needs to exist (YAGNI)? → existing code → stdlib → language native → installed dependency → one line → minimum deep module; stop at the first rung that works. When a real non-trivial design choice exists, compare 2–3 candidates on its deciding axes, choose one and explain why proportionately. Size and phase counts may prompt inspection, not a mandatory design ceremony. Proceed within the authorized scope; request approval for an additional public API, data/storage/wire format change or irreversible operation.
- **Data dominates (Pike):** choose and freeze explicit data structures before procedural logic. Prefer length-prefixed, binary-safe layouts over formats that need stateful parsers (djb).
- **Measured trade-offs only:** performance tricks (custom memory layouts, caches, manual pooling, concurrency, vectorization, native extensions, bit packing) need a benchmark, profiler output, memory measurement or explicit user constraint, recorded in the Why comment or commit message. Without evidence, use the simplest data structure.
- **Deep modules (Ousterhout):** a narrow interface owns the knowledge needed to maintain its invariant. A shallow entry point is a prompt to look for responsibilities to merge or hide, not a numeric gate. The test is a lower cognitive load (ΔL_cog < 0).
- **Cohesive functions, meaningful helpers:** keep sequential steps together when they share local state and form one transformation (e.g. `raxGenericInsert`); when such a function branches and nests, segment it with Guide comments anchored to a Teacher comment, while a flat sequence or a table reads top to bottom without them. Extract helpers when they create a semantic boundary, isolate resource ownership, remove duplication or enable independent tests; a single-caller helper with none of these benefits is inlined. The clearest case is a pass-through, whose one statement hands its parameters unchanged to another function.
- **Centralized cleanup:** a function acquiring ≥ 2 fallible resources or allocations tears down in one place: `goto cleanup`/`oom` in C, `defer`/`errdefer` in Go/Zig, `?`/`Drop` in Rust, `with`/`using`, `ExitStack` or a single `try/finally` in Python/TS/Java. Allocate everything a mutation needs before touching the structure, so a failure leaves it intact.
- **Bulk is generated, never typed:** generate repetitive fixtures, tables and cases in code. Similar-case counts are a prompt to notice repetition, not a numerical quota.
- **Dependencies:** use what the repo already has. Never add a heavy dependency without user approval.

## 2. Terse chat, rich source comments
- **Chat and reports:** answer first; omit filler, rather than shortening names or prose words.
- **Carve-out:** terse chat leaves human-readable comments and documents complete. Code shows how; comments explain knowledge the statements cannot convey.
- **Voice:** write full sentences in the present tense, one programmer explaining the code to another. Use "we" for what the code does and put the reason first: because, so, since, if, to.
- **Decision rule:** name the reader's question before writing a comment: the contract, the reason for an order, or the admitted simplification. A comment earns its place by answering that question.

## 3. Verification & Testing Discipline
- Every behavior change ships with a runnable test, or a 1-line explanation in chat if untestable. Bulk fixtures and cases are generated by code, never hand-typed.
- **Stateful logic** (data structures, caches, state machines, parsers): seeded randomized/property-based workloads against a trivially correct reference model (Hypothesis, fast-check, proptest, QuickCheck, `go test -fuzz`, libFuzzer). `rax-test.c` compares against a plain hash table.
- **Failure paths are code paths:** if code handles allocation, I/O, network, timeout or partial-write failures, inject those faults deterministically (fail the k-th call, k = 1..N). After each fault check the logical state against the oracle (size, lookups, order; the internal shape may change), count leaks after teardown, and assert that at least one fault fired. Test both sides of every limit (SQLite `testcase()`).
- Never claim tests pass without executing them. State unverified paths in one closing chat line.

## 4. Where Knowledge Lives (Single Source of Truth)
- **Module design**, invariants, data layout, concurrency rules, sacrifices → **one** Design comment per module at its entry point: C/C++ public header; Python module docstring or package `__init__.py`; Go `doc.go`; Rust `//!` in `lib.rs`/`mod.rs`; Java `package-info.java`; JS/TS header of the main/index file. Other files carry a pointer (`See design notes in <file>.`).
- **API contract** → the language's doc-comment form (docstring, JSDoc/TSDoc, rustdoc `///`, Javadoc, godoc, C comment above the definition), in one place only, following repo convention.
- **Local deliberate simplification** with a known ceiling → `shortcut:` at the code site. **Module-shaping sacrifice** → Design comment "Known limitations" plus a local `shortcut:` pointing to it.
- **Known defect / unhandled concrete edge case** → `FIXME:` at the code site.
- **Speculative ideas / future optimizations** → never in code, never implemented (YAGNI): one line in `TODO.md`/`DESIGN.md` if present, else mention once in chat and drop.

## 5. The 9 Comment Kinds
### Positive kinds (write and maintain)
1. **Function** — inline API reference that spares callers the body: behavior; parameters and return values (skip types already expressed by the type system); errors, exceptions and error codes; **resource ownership and lifecycle** (who frees/closes/releases memory, files, connections, locks); mutation of arguments or shared state; side effects (I/O, globals, thread-safety). 1–2 lines for trivial internal helpers, a full contract for core/public APIs. Expected on the exported API and wherever the caller inherits something to release (returned memory, an open handle, a held lock); elsewhere, when a caller would otherwise have to read the body:
   ```c
   /* Seek the greatest key in the subtree at the current node. Return 0 on
    * out of memory, otherwise 1. */
   ```
   ```python
   def load_index(path: Path) -> Index:
       """Load the on-disk index at `path`, rebuilding it if the checksum fails.

       Raises IndexCorrupt if the rebuild also fails. The returned Index owns an
       open file handle: callers must call close() or use it as a context manager.
       """
   ```
2. **Design** — module overview: problem, core algorithms and structures, data/memory layout, concurrency rules, invariants, rejected alternatives, known limitations (placed per §4). Use it for knowledge a reader must learn first: for example a module's data structure, binary layout, concurrency rules or interactions between public types. The number of types alone does not require a Design comment. **Observable design check:** count the exceptions to the invariant and the cases of the interface (an exhaustive enumeration of algorithmic cases is not an exception: rax's insertion walks five and passes). Use a growing exception count, an invariant that is hard to state, or repeated qualifications as signals to compare simpler alternatives. The deciding question is the knowledge required by the reader, not a numeric limit.
3. **Why** — why clear code must be written this exact way: ordering constraints, bug workarounds, protocol or API quirks, regressions ("moved before X due to bug Y; do not reorder"), so future cleanups or Honey simplifications cannot break it. Goes with a bug fix when the reason is not visible in the code.
4. **Teacher** — teaches the math, protocol, state machine or data-structure transformation so a generalist can maintain specialist code. Break multi-branch algorithms into numbered cases (`1.`, `2.`, `3a.`, `3b.`) and anchor each branch with a matching Guide comment. Use exact ASCII diagrams for pointer/tree structures, state transitions and relevant physical layouts. Prefer bracket strips, linear chains, small trees or byte-offset tables. Verify field order, size and padding against assertions in the compiler or tests. The runtime checks leave diagram correctness to this review.
   ```text
   Node "ANNIBALE" -> "SCO" -> [], inserting "ANNIENTARE".
   $SPLITPOS = 4 (first mismatch: 'B' in node, 'E' in key).
                 |B| -> "ALE" -> "SCO" -> []
       "ANNI" -> |-|
                 |E| -> (insertion continues) "NTARE" -> []
   ```
5. **Checklist** — coupled edits or strict step ordering. First enforce the coupling in code (single table, exhaustive `match`/`switch`, `static_assert`, a test that fails); if impossible, place the comment at both ends:
   ```python
   # WARNING: If you add a state here, update STATE_LABELS in ui/labels.py as well.
   ```
6. **Guide** — one short line titling the block of statements below it with their common goal, or a numbered step anchored to a Teacher comment (`// 1: Save next pointer.`):
   ```c
   /* Free the query buffer. */
   sdsfree(c->querybuf);
   sdsfree(c->pending_querybuf);
   c->querybuf = NULL;
   ```
   A Guide comment may title a single statement when it names the goal of the step ("Save the next pointer."). Trivial is only the comment that paraphrases its statement (`i++; /* increment i */`). Long multi-branch algorithms add a numbered step map with matching step headers. Never classify these as redundant narration.
### Negative kinds (avoid or control)
7. **Trivial** — a Guide comment whose reading cost ≥ the code it covers (antirez): one statement restated (`count += 1  # Increment count.`). Delete on sight; if 1–3 lines are unclear, rename instead. Only Trivial and Backup comments count as "redundant".
8. **Debt** — `shortcut:` and `FIXME:` only, never a bare `TODO`, `XXX` or `HACK`; ceiling and trigger on line 1, the trigger a condition (`; add an index past that`), not one word:
   ```python
   # shortcut: O(N) scan, fine under ~10k entries; add an index past that.
   ```
   ```go
   // FIXME: empty keys not handled; callers must reject them until fixed.
   ```
   A marker counts only inside a real comment recognized by the lexer, rather than a string literal. DEBT checks the format, not the truth of the explanation. Never invent issue IDs; delete resolved markers in the same diff.
9. **Backup** — commented-out code or debug prints: forbidden, git is the backup. Debug logging behind a flag, log level or compile-time switch is code, not backup: keep it.

## 6. Comment Maintenance & Context Hygiene
- **Preserve** every comment that remains true. Never shorten, reword or compress valid comments to save tokens.
- **Update in the same diff** every comment your edit falsifies, including **outside the edited hunk**: doc comments at the definition *and* at every declaration (header, interface, `.pyi`/`.d.ts`, public docs), the Design comment, coupled Checklist comments, `shortcut:` triggers. Find them with `grep -rnw <symbol>`; for generic names (`get`, `close`, `parse`, `run`, `index`) grep the qualified form (`Index.close`, `index_close`) scoped to the module's directory, `grep -l` first. LSP "find references" does not search comments: it never replaces the grep. **Delete** comments that have become false.
- **Locate before reading:** Grep/Glob declarations first, then read relevant ranges; headers, Design and Function comments before bodies. Lossy image reads are unsuitable for files to edit or quote exactly.
- **Aggregate in code:** counts, sorts, dedups, diffs and line measurements come from a command or script, never from reasoning.
- **Big outputs:** a command that may print > 100 lines writes to a file; read its line count, head, tail and `grep` hits, never the whole output (Honey's `honey-ccr` automates this, if installed).
- **Agent-to-agent only (Lever 3):** subagent results are minified JSON, columnar when uniform (`{"c":[...],"r":[[...]],"n":N}`; ESON only when asked), records keyed by stable `id` (never position), with an `n` count checksum verified before use. Never show these payloads to the user: render them.

## 7. Plugin skills and hooks
- Load on match: `craft-design` (scope, representation, headers), `craft-code` (implementation and defence), `craft-review` (diff, comment sync and debt), `craft-verify` (differential fuzzing and fault injection).
- Honey owns `/honey` and its project/default intensities. The fork adds the four craft skills under `tupelo-skills/`, alongside Honey's unchanged `skills/`.
- hive-craft-scout maps headers and symbols; hive-craft-reviewer reads diffs, reproduces six checks and protects all positive comments. Claude Code loads them alongside Honey's three agents. Pi lists only these two named files as same-session prompt templates; a separately installed subagent extension must be checked for child extension loading. Both ask for columnar JSON, rendered for human readers.
- The table in hooks/lexer.mjs is the single list of supported extensions, comment delimiters and quotes. Unknown extensions, including YAML and TOML, stay silent.
- Six checks run on supplied write/edit fragments: **DEBT**, **BACKUP**, **DROPPED**, **ORPHAN**, **HEADER**, **CONTRACT** (a C header prototype carrying its contract). They inspect lexical evidence, not semantic correctness, historical diffs or repository-wide names. A seventh, **TIED**, runs on the hook path only and reads the whole C test `test_<name>.c` after the edit: it reports an included `.c` file and a non-static function that the test defines and never calls, which only the module could call. Either one ties the test to the module it was written with.
- The event prints at most five finding lines; if there are more, four findings and a summary. Session memory suppresses repeated lines, while unavailable memory leaves findings visible.

### Delivery and failure contracts
See [SPEC.md](SPEC.md) for the complete input/output and expected-failure table.
Claude Code uses the existing hook response; Pi appends text to the successful
built-in write/edit result. These tools currently supply no structuredContent;
the adapter's partial content patch is scoped to them.
There are zero extra model requests and zero scanner-driven continuations.
Expected failures exit 0 with empty stderr; unexpected defects exit 1 with a
message on stderr. Claude Code shows a hook error and Pi logs the extension
error, while the agent continues. Our layer leaves out Stop gates, Git scanners
and mirrored instructions; Honey's own components stay upstream. The
`check FILE [BEFORE]` subcommand shares the hook runtime and prints all unique findings,
outside session memory
and the hook cap. The two-line bin/tupelo-honey wrapper exposes that CLI.

## 8. Pre-Finish Checklist & Formatting
- **Formatting:** follow the language's doc conventions (PEP 257, JSDoc/TSDoc, rustdoc, Javadoc, godoc starting with the symbol name). Start doc comments with a one-line summary, since tooltips and generated docs show it alone. Write plain, warm, direct English, unless the repo's comments use another language.
- **Before finishing:**
  1. Find comments referencing changed symbols (scoped grep per §6) and ensure they remain true.
  2. Verify ASCII diagrams and API contracts (errors, ownership, mutation) match the code.
  3. Ensure zero Trivial/Backup comments, zero bare `TODO`s, and valid line-1 triggers on all `shortcut:`/`FIXME:` markers.
  4. Run tests and state any unverified paths in 1 line.

## 9. Correspondence with the writing core

| Profile rule | Knowledge here | Skill |
| --- | --- | --- |
| 1, scope | §0–1: required work and deliberate sacrifices | craft-design |
| 2–4, data and reuse | §1, §4: representation, invariant, narrow interface | craft-design |
| 5, two users and shared state | §1: helpers, ownership and cohesive functions | craft-code |
| 6, comment voice | §2, §4–6: six positive kinds and maintenance | craft-code; craft-review |
| 7, debt grammar | §5: ceiling, defect and trigger | craft-review |
| 8, delete first | §1: every addition prevents a named failure | craft-review |
| 9, defence | §3: visible faults, valid state and assertions | craft-code; craft-verify |
| 10, full protections | §0: human documents and essential checks remain complete | all four skills |
| 11, verification | §3, §8: reference models and unverified paths | craft-verify |

The tests verify the observable hook and adapter contracts. Calibrated style
measurements and reader judgments remain separate from those software tests.