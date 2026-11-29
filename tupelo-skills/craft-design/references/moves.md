# Six moves that remove code

Excerpts are verbatim, with gaps shown by `[...]`. NOTICE carries their licenses;
the locations are in [the provenance record](https://github.com/provascripts/tupelo-honey/blob/main/docs/provenance.md).

## 1. A table replaces a chain of branches

kilo.c:186–196,536–537.
```c
/* Here we define an array of syntax highlights by extensions, keywords,
 * comments delimiters and flags. */
struct editorSyntax HLDB[] = {
    {
        /* C / C++ */
        C_HL_extensions,
        C_HL_keywords,
        "//","/*","*/",
        HL_HIGHLIGHT_STRINGS | HL_HIGHLIGHT_NUMBERS
    }
};
    for (unsigned int j = 0; j < HLDB_ENTRIES; j++) {
        struct editorSyntax *s = HLDB+j;
```

**What disappeared:** The per-language selection branches disappear; a language is a row.

Use this when a key selects the same fields in several cases. The move is right when it removes code from the task at hand; otherwise keep the simpler representation.

## 2. The scope stays small by naming what stays outside

linenoise.c:1–9,47–52.
```c
/* linenoise.c -- guerrilla line editing library against the idea that a
 * line editing lib needs to be 20,000 lines of C code.
 *
 * You can find the latest source code at:
 *
 *   http://github.com/antirez/linenoise
 *
 * Does a number of crazy assumptions that happen to be true in 99.9999% of
 * the 2010 UNIX computers around.
 * Todo list:
 * - Filter bogus Ctrl+<char> combinations.
 * - Win32 support
 *
 * Bloat:
 * - History search like Ctrl+r in readline?
```

**What disappeared:** The portability layer and history-search machinery stay outside the program.

Use this when an inferred feature costs more code than the required core. The move is right when it removes code from the task at hand; otherwise keep the simpler representation.

## 3. The operating system owns an existing resource

smallchat-server.c:140–143.
```c
        /* Important: we don't do ANY BUFFERING. We just use the kernel
         * socket buffers. If the content does not fit, we don't care.
         * This is needed in order to keep this program simple. */
        write(Chat->clients[j]->fd,s,len);
```

**What disappeared:** The application output queues disappear because the kernel already buffers.

Use this only when best-effort loss is an accepted contract, rather than copying this error policy into reliable delivery. The move is right when it removes code from the task at hand; otherwise keep the simpler representation.

## 4. A header owns the invariant

sds.h:51–56.
```c
struct __attribute__ ((__packed__)) sdshdr8 {
    uint8_t len; /* used */
    uint8_t alloc; /* excluding the header and null terminator */
    unsigned char flags; /* 3 lsb of type, 5 unused bits */
    char buf[];
};
```

**What disappeared:** The external length/capacity map disappears; the string allocation owns its metadata.

Use this when several operations share fields and their invariant. The move is right when it removes code from the task at hand; otherwise keep the simpler representation.

## 5. One error path restores the state

rax.c:886–899.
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

**What disappeared:** Duplicated rollback paths disappear; the ordinary remove operation repairs the partial insertion.

Use this when several fallible steps mutate one shared structure. The move is right when it removes code from the task at hand; otherwise keep the simpler representation.

## 6. Allocate before mutation

rax.c, split-node allocation in raxGenericInsert.
```c
         *    ASAP, so that it will be simpler to handle OOM. */
        raxNode *splitnode = raxNewNode(1, split_node_is_key);
        raxNode *trimmed = NULL;
        raxNode *postfix = NULL;
        [...]
        /* OOM? Abort now that the tree is untouched. */
        if (splitnode == NULL ||
            (trimmedlen && trimmed == NULL) ||
            (postfixlen && postfix == NULL))
        {
            rax_free(splitnode);
            rax_free(trimmed);
            rax_free(postfix);
            errno = ENOMEM;
            return 0;
        }
        splitnode->data[0] = h->data[j];

```

**What disappeared:** Rollback of an untouched tree disappears; allocation failure releases only the new nodes.

Use this when an operation can reserve everything before publishing its update. The move is right when it removes code from the task at hand; otherwise keep the simpler representation.
