---
name: craft-review
description: >-
  Use when reviewing a diff or branch, auditing code quality, pruning
  over-engineering, checking that comments still match the code, or harvesting
  technical debt. Reads the six deterministic check findings, audits symbol-to-comment
  sync with Grep, applies the antirez 9-kind comment filter (protects the 6
  positive kinds, deletes Trivial and Backup, validates shortcut:/FIXME:), and
  answers with a terse numbered delete-list. Extends honey-review and honey-debt.
license: MIT
---

# craft-review: numbered delete-list, comment filter, debt ledger

No preamble or compliments. Scripts supply bounded observations; semantic judgment comes from reading the code, without a mandatory second-model review loop.

## Phase 1: six deterministic checks, zero model requests
Read findings supplied by the edit event, or reproduce that event through
`node hooks/tupelo.mjs < event.json`. The contract is in docs/SPEC.md.
- **DEBT:** TODO, NO-CEILING and NO-TRIGGER check marker grammar.
- **BACKUP:** two consecutive standalone code-like comment lines; list items
  and a usage example after a line ending in `:` are prose.
- **DROPPED:** fewer comment lines and fewer comment words while
  whitespace-free code stays unchanged. In a `.h`, a contract moved out
  of the header (see CONTRACT) is a move, and stays unreported.
- **ORPHAN:** a structured name removed by the edit remains in its comments.
- **HEADER:** a Write of at least 20 code lines lacks an opening comment.
- **CONTRACT:** in a `.h`, a comment block sits right above a single
  prototype; it belongs above the definition in the `.c`. A block above a
  group of prototypes is a section title and stays.

The hook reads fragments, not the surrounding source. It reports observations
in the current turn, deduplicated and capped, and starts zero model turns.
Read the relevant source before turning an observation into a recommendation.
For a branch review, inspect the diff and grep changed symbols too: the hook
does not observe shell edits, historical changes or diagram correctness.

## Phase 2: symbol-to-comment sync
For every function, struct, field, constant, macro or parameter renamed, removed or changed in meaning by the diff:
- Grep the old name everywhere, comments included: `grep -rnw <old_name> .` (for generic names grep the qualified form, `Index.close`, `index_close`, scoped to the module directory, `grep -l` first).
- Check the declaration side too: headers, interfaces, `.pyi`, `.d.ts`, public docs, the module Design comment, coupled Checklist comments, `shortcut:` triggers.
- A stale Design, Teacher or Checklist comment is **P0 Comment Desync**: a wrong diagram is worse than none.

## Phase 3: the antirez 9-kind filter
This overrides honey-review's "redundant narration" rule for source comments.
- **Protect, never flag for deletion:** Function, Design, Why, Teacher (diagrams, math, numbered steps), Checklist, Guide.
- **Delete:** Trivial (the comment paraphrases its statement: `i++; // increment i`); Backup (commented-out code or debug prints). A Guide comment may title a single statement when it names the goal of the step ("Save the next pointer.").
- **Validate:** Debt. Only `shortcut: <quantified ceiling>; <revisit trigger>` and `FIXME: <defect>; <trigger condition>`. A bare `TODO`, or a marker without ceiling or trigger, gets a concrete rewrite.
- **Missing knowledge needs judgment too:** inspect branching functions for useful Guide comments, specialist transformations or contractual layouts for Teacher explanations, APIs for behavior and ownership contracts, and modules for the model a reader must learn first. A bug fix needs a Why comment when an obvious rewrite could break it. The six checks do not establish the presence or quality of these comments; read their context.

## Phase 4: Lever 1 cuts
Premature abstractions (interface with one implementation, factory for one product), dead code, single-caller helpers that draw no semantic boundary, own no resource, remove no duplication and are no test seam, hand-rolled standard library code and speculative parameters. Never flag input validation, error handling, security checks, accessibility, resource ownership or failure-path tests as over-engineering.

## Output: the delete-list
```text
DELETE / FIX LIST:
1. [net.c:42-68] Inline single-caller helper parseHeaderInternal (18 LOC) into parsePacket under one Guide comment. (-14 LOC)
2. [net.c:104-119] Delete Backup comment: commented-out legacy parser. (-16 LOC)
3. [net.c:130,145,162] Delete 3 Trivial comments restating assignments. (-3 LOC)
4. [sds.h:18] P0 Comment Desync: Teacher diagram names field free:1B, the struct field is alloc. Sync the diagram. (0 LOC)
5. [cache.c:210] Debt marker without trigger "TODO: optimize lookup" -> "shortcut: O(n) scan, <50us under 256 items; switch to binary search if n > 1024". (0 LOC)
Net: -33 LOC, 0 positive comments lost.
```
Order by severity: P0 desync and correctness first, then Backup, Trivial, Lever 1 cuts, debt rewrites. The last line always states the LOC delta and that no positive comment was lost.

## Large diffs
For a large diff, hive-craft-reviewer can inspect the same four phases and return a columnar JSON delete-list. Use only the delegation mechanism the host supplies and the user permits; delegation remains optional and costs a separate model invocation on hosts that launch a child. hive-craft-scout maps files, headers and symbols before deeper reading. On Pi these files are same-session prompt templates unless a separately installed subagent extension launches them.