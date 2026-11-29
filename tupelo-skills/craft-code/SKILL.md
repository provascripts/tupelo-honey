---
name: craft-code
description: >-
  Use when writing or substantially changing implementation code in any
  language. Favors deep cohesive functions over single-caller helpers, Guide
  comments that title blocks, Why and Checklist comments, one centralized
  cleanup path for >= 2 fallible resources, allocate-before-mutate, layout
  diagrams pinned by compile-time size/offset assertions, and a *Show/*Dump
  introspection primitive, with real raxGenericInsert and raxShow excerpts as
  models where relevant. Carries sixteen verbatim antirez comments as voice
  models, eight Function comments and eight inside bodies, and his failure
  policy: a library reports every failure, a long-running program may stop on
  out of memory through one allocator, and defence stays in proportion. The numbers are review signals, never quotas.
license: MIT AND BSD-3-Clause AND BSD-2-Clause
---

# craft-code: cohesive implementation, readable top to bottom

## Rules (LOC = non-blank, non-comment lines)
1. **Cohesive deep functions.** Keep an algorithm that shares local state (tree insertion, a state-machine step, packet decoding) in one function instead of 8 helpers passing 7 variables by reference. The function that does the module's real work holds the loop and the cases inside it, nested as the cases require, with a short comment above each block: this is how raxGenericInsert reads. Keep a helper only for a benefit you can name: semantic boundary, resource ownership, removed duplication, or test seam; otherwise inline it under a Guide comment.
2. **Guide rhythm.** A long function that branches or nests gets a Guide comment above every step and case. Most are labels of a few words, as rax.c writes them ("Fix parent link.", "Go up to parent."); where a block has a goal or a reason the code does not show, the comment grows into a sentence that says what we do and why ("We need to insert the missing nodes."). A Guide comment may title a single statement when it names the goal of the step ("Save the next pointer."). Trivial is only the comment that paraphrases the statement (`i++; /* increment i */`). Number the steps (`1.`, `2.`, `3a.`, `3b.`) only when a Teacher or Function comment above maps them, as rax.c does for the cases of insertion; the same numbers then head the matching blocks.
3. **Why comments** wherever the obvious rewrite would break something: ordering, timeouts, protocol quirks, regressions. A bug fix gets one when the reason is not visible in the code ("moved before X due to bug Y; do not reorder").
4. **Checklist comments** at both ends of a coupling the compiler cannot enforce (after trying a single table, an exhaustive `switch`/`match`, `static_assert`, or a failing test).
5. **One cleanup owner** for multiple fallible acquisitions: use the language's `with`, RAII, `defer`, `Drop`, or a single `try/finally`. In C, handles starting at NULL and one teardown label provide the same ownership boundary. Do not duplicate multi-line teardown across failure branches.
6. **Allocate before you mutate.** Acquire everything a structural change needs first; if any acquisition fails, release and return while the structure is untouched.
7. **Teach relevant structure.** Use a Teacher diagram where pointer arithmetic, bitfields or packed/flexible-array layouts require specialist layout knowledge (craft-design for the format). Put a **Function comment** on an API whose behavior, ownership or errors the caller must know; it sits right above the definition. Put the canonical **Design comment** at the module entry point for the model, invariant, concurrency or other knowledge that must be understood first. Constructs and type counts are signals to inspect the need, not automatic obligations.
8. **Pin physical layouts that are part of the contract.** When such a layout is actually relevant, draw it with `[field:size]` cells in declaration order and assert the size or offsets where the compiler or the test suite runs, in the same change: the compiler then refuses a layout that drifts from the drawing. Logical diagrams (trees, `->` chains, state machines) need no assertion. Never assert `int`, `long`, `size_t` or pointer widths as constants: they change between LP64 and LLP64.
9. **Say something.** A comment of generic words ("Process the data", "Handle edge cases") is VAGUE: name the domain fact, the limit or the reason.
10. **Introspection when needed.** If a stateful structure's tests or operators must inspect the topology, use an existing `repr`, debug view or compact dumper (`raxShow` style). Add a new primitive only when that concrete inspection need is not already served.

**Reference values.** Measured on 385 functions of eight antirez projects at pinned commits: the typical function has 12 code lines (geometric mean), one function in ten exceeds 40 lines, and those long functions carry about one comment line every four code lines. Three functions in ten hold a braced block inside another braced block, and one in three has comments inside the body. In 146 functions a model wrote under earlier guidance, the same shares were one in eleven and one in four, and the comment words sat mostly in file headers and numbered step titles: 9% inside bodies, against antirez's 42%. Inside his function bodies 44% of the comments have five words or fewer, the median has 7 and a function holds 2.4 of them; every one of the eight projects has 7 to 18% of its functions past 40 lines. A model under earlier guidance wrote 1% such labels, a median of 17 words, 0.8 comments per function, and 1% of functions past 40 lines. The values describe his code; the criterion is the effort of the reader.

## Example: numbered steps, allocate before mutate (antirez/rax, `rax.c`, BSD-3-Clause, see NOTICE; verbatim, trimmed with `[...]`)
```c
        /* 2: Create the split node. Also allocate the other nodes we'll need
         *    ASAP, so that it will be simpler to handle OOM. */
        [...]
        /* OOM? Abort now that the tree is untouched. */
        [...]
        if (j == 0) {
            /* 3a: Replace the old node with the split node. */
```

## Voice, from the source

Function comments read like one programmer talking to another: the job of
the function, what the caller gets back, and the case that surprises. The
eight comments below are the first two Function comments of 3 to 8 lines in
four antirez files, verbatim (BSD; see NOTICE). Take their way of
talking for your own code; their names and subjects stay theirs.

```c
/* When debug messages are enabled, turn them on/off dynamically. By
 * default they are enabled. Set the state to 0 to disable, and 1 to
 * re-enable. */

/* Allocate a new non compressed node with the specified number of children.
 * If datafiled is true, the allocation is made large enough to hold the
 * associated data pointer.
 * Returns the new node pointer. On out of memory NULL is returned. */

/* Modify an sds string in-place to make it empty (zero length).
 * However all the existing buffer is not discarded but set as free space
 * so that next append operations will not require allocations up to the
 * number of bytes previously available. */

/* Enlarge the free space at the end of the sds string so that the caller
 * is sure that after calling this function can overwrite up to addlen
 * bytes after the end of the string, plus one more byte for nul term.
 *
 * Note: this does not change the *length* of the sds string as returned
 * by sdslen(), but only the free buffer space we have. */

/* Enable "mask mode". When it is enabled, instead of the input that
 * the user is typing, the terminal will just display a corresponding
 * number of asterisks, like "****". This is useful for passwords and other
 * secrets that should not be displayed. */

/* Use the ESC [6n escape sequence to query the horizontal cursor position
 * and return it. On error -1 is returned, on success the position of the
 * cursor. */

/* We use a thread reading data in background, while the main thread
 * handles decoding and visualization of data to the user.
 *
 * The reading thread calls the RTLSDR API to read data asynchronously, and
 * uses a callback to populate the data buffer.
 * A Mutex is used to avoid races with the decoding thread. */

/* Try to fix single bit errors using the checksum. On success modifies
 * the original buffer with the fixed version, and returns the position
 * of the error bit. Otherwise if fixing failed -1 is returned. */
```

In order: rax.c:78–80, rax.c:184–187, sds.c:189–192, sds.c:198–203,
linenoise.c:189–192, linenoise.c:261–263, dump1090.c:394–399,
dump1090.c:686–688. "datafiled" is antirez's typo, kept because the quote is
verbatim.

Most of his comments sit inside functions, one or two lines right above the
code they explain. They are short, and this is where the "we" of rule 6
lives: we say what we do here, to what end, and what the reader would
otherwise wonder about. He repeats the noun ("the node", "the tree") where a
model writes "its", and he gives a purpose with "to" or "in order to" where a
model chains clauses with "so". The eight comments below sit inside function
bodies, verbatim with their indentation (BSD; see NOTICE).

```c
    /* We walked the radix tree as far as we could, but still there are left
     * chars in our string. We need to insert the missing nodes. */

            /* If after the removal the node has just a single child
             * and is not a key, we need to try to compress it. */

            /* An out of memory here just means we cannot optimize this
             * node, but the tree is left in a consistent state. */

            /* Now 'h' points to the first node that we still need to use,
             * so our new node child pointer will point to it. */

    /* Empty strings are usually created in order to append. Use type 8
     * since type 5 is not good at this. */

    /* We try to start using a static buffer for speed.
     * If not possible we revert to heap allocation. */

    /* If the cursor is over the current line size, we want to conceptually
     * think it's just over the last character. */

    /* Use truncate + a single write(2) call in order to make saving
     * a bit safer, under the limits of what we can do in a small editor. */
```

In order: rax.c:846–847, rax.c:1076–1077, rax.c:1172–1173, rax.c:1200–1201,
sds.c:93–94, sds.c:540–541, kilo.c:737–738, kilo.c:836–837.

## Defend like antirez

Pick the failure policy for the kind of program first, as antirez does. A
library returns every failure to the caller and keeps the data valid: rax,
sds and linenoise check their allocations and report out of memory. A
program that runs for a long time may stop on out of memory through one
allocator, with the reason written once above it.
From smallchat's chatlib.c:132–143 (BSD-3-Clause):
```c
/* We also define an allocator that always crashes on out of memory: you
 * will discover that in most programs designed to run for a long time, that
 * are not libraries, trying to recover from out of memory is often futile
 * and at the same time makes the whole program terrible. */
void *chatMalloc(size_t size) {
    void *ptr = malloc(size);
    if (ptr == NULL) {
        perror("Out of memory");
        exit(1);
    }
    return ptr;
}
```

Then defend in proportion, and say why beside every defence. In the pinned
corpus rax has 4.6 assertions per 1000 code lines and sds 6.9, while kilo,
linenoise and dump1090 have none; five C modules a model wrote under
earlier guidance had 19.7. Every assertion guards an
invariant a bug would break.

In a library, check every fallible call where it fails; return the error to the caller.
From sds.c:99–100 (BSD-3-Clause):
```c
    sh = s_malloc(hdrlen+initlen+1);
    if (sh == NULL) return NULL;
```

Restore a valid state on the error path, even after a partial update.
From rax.c:886–899 (BSD-3-Clause):
```c
oom:
    /* This code path handles out of memory after part of the sub-tree was
     * already modified. Set the node as a key, and then remove it. However we
     * do that only if the node is a terminal node, otherwise if the OOM
     * happened reallocating a node in the middle, we don't need to free
     * anything. */
    if (h->size == 0) {
        h->isnull = 1;
        h->iskey = 1;
        rax->numele++; /* Compensate the next remove. */
        assert(raxRemove(rax,s,i,NULL) != 0);
    }
    errno = ENOMEM;
    return 0;
```

Assert the invariant a bug would break, with the reason in a few words when
the condition does not say it.
From rax.c:257 and sds.c:230 (BSD-3-Clause):
```c
    assert(n->iscompr == 0);
    assert(hdrlen + newlen + 1 > reqlen); /* Catch size_t overflow */
```

Ignore a failure explicitly, with the reason beside the call.
From linenoise.c:1298 (BSD-2-Clause):
```c
    if (write(fd,ab.b,ab.len) == -1) {} /* Can't recover from write error. */
```

NOTICE carries the license of every excerpt; the project and pinned commit
are in the [provenance record](https://github.com/provascripts/tupelo-honey/blob/main/docs/provenance.md).
Expected failures belong to the API contract. Unexpected errors reach the caller
and tests, rather than disappearing in a catch-all handler.

## Language references
In `references/`: `layout-<lang>.md` (rule 8; c, cpp, csharp, go, python, rust, swift, zig), `cleanup-<lang>.md` (rule 5; c, cpp, go, java, python, rust, typescript, zig), `rax-excerpts-c.md` (the whole `raxGenericInsert` and `raxShow` excerpts). **Read only the file for the language in use.**

## Translation table
| Concept | C / C++ / Zig | Rust / Go | Python / TypeScript / Java |
|---|---|---|---|
| Single cleanup path | `goto err`/`goto oom`; C++ RAII; Zig `defer` + `errdefer` | `?` + `Drop`; `defer` + named `err` | `with`/`ExitStack`; one `try/finally`; try-with-resources |
| Allocate before mutate | allocate all nodes, check, then link | build the new value, then swap it in | build, validate, then assign |
| `raxShow` dumper | `xxxShow(FILE*)` | `impl fmt::Debug`; `String()` / `%+v` | `__repr__` / `dump()`; `toString()`/`inspect`; `toString()` |
| Guide comment | `/* 3a: ... */` | `// 3a: ...` | `# 3a: ...`; `// 3a: ...` |