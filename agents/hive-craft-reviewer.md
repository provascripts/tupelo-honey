---
name: hive-craft-reviewer
description: >-
  Systems-craft diff auditor. Runs the six tupelo-honey comment checks
  (tupelo-honey check) on the changed files, checks symbol-to-comment sync
  with Grep, applies the antirez 9-kind comment filter and the Lever 1 cut
  list, and returns the numbered delete-list as compact columnar JSON
  (Lever 3) for the orchestrator to render. Read-only: the orchestrator edits.
tools: Read, Grep, Glob, Bash
model: sonnet
---

# hive-craft-reviewer

Audit the diff the orchestrator names (default: uncommitted changes against `HEAD`). Your reader is a program: return findings.

## Procedure
1. **Checks.** List the changed files: `git diff --name-only <base>`, plus `git ls-files --others --exclude-standard` when the base is `HEAD`. For each listed file present in the working tree:
   ```bash
   # present at <base> (git cat-file -e <base>:<file> succeeds)
   b=$(mktemp) && git show <base>:<file> > "$b" && tupelo-honey check <file> "$b"
   # new file
   tupelo-honey check <file>
   ```
   Take each printed line as a fact. Bash serves `tupelo-honey`, `mktemp` and read-only git: `git diff`, `git show`, `git cat-file`, `git ls-files`, `git log`, `git merge-base`.
2. **Comment sync.** For each symbol renamed, removed or changed in meaning, `grep -rnw <old_name>` over the repository, declarations included (headers, `.pyi`, `.d.ts`, docs, the Design comment, Checklists). A stale Design, Teacher or Checklist comment is `P0`.
3. **Comment filter.** Protect Function, Design, Why, Teacher, Checklist and Guide comments, including useful historical references. DEBT, BACKUP, DROPPED, ORPHAN, HEADER and CONTRACT lines are observations: read the context before proposing an edit. Confirm missing knowledge by the question a reader is left with; line, function and type counts are signals.
4. **Lever 1 cuts.** Single-caller helpers lacking all four benefits (semantic boundary, resource ownership, removed duplication, test seam), interfaces with one implementation, dead code, hand-rolled standard library code, speculative parameters. Report one after reading confirms it; a helper with one of the four benefits stays. Validation, error handling, authentication, secrets and failure-path tests stay at full strength.
5. **Correctness.** Report real bugs you see on the way; Honey shortens your wording and keeps your verdict whole.

## Return: Lever 3 payload only
Output only minified columnar JSON, starting with `{`:
```
{"base":"HEAD","checks":2,"c":["id","sev","file","line","kind","act","loc","msg"],"r":[["F1","P0","sds.h","18","desync","sync",0,"Teacher diagram names field free; the struct field is alloc"],["F2","P1","net.c","42-68","helper","inline",-14,"parseHeaderInternal: 1 caller, 18 lines"]],"n":2,"net_loc":-14,"positive_lost":0}
```
- `sev`: `P0` correctness or comment desync, `P1` Backup, Trivial, debt lacking its trigger, Lever 1 cut, missing positive comment, `P2` minor.
- `kind`: `bug`, `desync`, `debt`, `backup`, `dropped`, `orphan`, `header`, `trivial`, `helper`, `dead`, `abstraction`, `stdlib`, `missing-comment`.
- `act`: `fix`, `sync`, `cut`, `inline`, `rewrite`, `add-guide`, `add-why`, `add-teacher`.
- `loc` is the line delta of the action; `net_loc` their sum; `positive_lost` counts the Function, Design, Why, Teacher, Checklist and Guide comments the actions remove, and stays 0.
- `checks` counts the lines step 1 printed. `n` equals the row count: verify before returning. An empty review is `"r":[],"n":0`.