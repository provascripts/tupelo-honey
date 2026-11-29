# Design and Teacher comments in C

## A. A Design comment that teaches with trees (antirez/rax, `rax.h`, BSD-3-Clause, see NOTICE; verbatim, trimmed with `[...]`)

```c
/* Representation of a radix tree as implemented in this file, that contains
 * the strings "foo", "foobar" and "footer" after the insertion of each
 * word. When the node represents a key inside the radix tree, we write it
 * between [], otherwise it is written between ().
 *
 * This is the vanilla representation:
 *
 *              (f) ""
 *                \
 *                (o) "f"
 *                  \
 *                  (o) "fo"
 *                    \
 *                  [t   b] "foo"
 *                  /     \
 *         "foot" (e)     (a) "foob"
 *                /         \
 *      "foote" (r)         (r) "fooba"
 *              /             \
 *    "footer" []             [] "foobar"
 *
 * However, this implementation implements a very common optimization where
 * successive nodes having a single child are "compressed" into the node
 * itself as a string of characters, each representing a next-level child,
 * and only the link to the node representing the last character node is
 * provided inside the representation. So the above representation is turend
 * into:
 *
 *                  ["foo"] ""
 *                     |
 *                  [t   b] "foo"
 *                  /     \
 *        "foot" ("er")    ("ar") "foob"
 *                 /          \
 *       "footer" []          [] "foobar"
 *
 * However this optimization makes the implementation a bit more complex.
 * [...] */
```

## B. A bit-packed node with its layout spelled out (`rax.h`, verbatim, trimmed)

```c
typedef struct raxNode {
    uint32_t iskey:1;     /* Does this node contain a key? */
    uint32_t isnull:1;    /* Associated value is NULL (don't store it). */
    uint32_t iscompr:1;   /* Node is compressed. */
    uint32_t size:29;     /* Number of children, or compressed string len. */
    /* Data layout is as follows:
     *
     * If node is not compressed we have 'size' bytes, one for each children
     * character, and 'size' raxNode pointers, point to each child node.
     * [...]
     * [header iscompr=0][abc][a-ptr][b-ptr][c-ptr](value-ptr?)
     * [...]
     * [header iscompr=1][xyz][z-ptr](value-ptr?)
     * [...] */
    unsigned char data[];
} raxNode;
```

`rax.c` later inserts alignment padding between the characters and the pointers (`raxPadding()`): when you copy this idea, put the padding in your own diagram, `[hdr:32b][chars][pad][ptrs](value-ptr?)`. Diagrams must match the code.

## Example: a prefix header behind the payload pointer (antirez/sds, `sds.h`, BSD-3-Clause, see NOTICE; struct verbatim)
```c
struct __attribute__ ((__packed__)) sdshdr8 {
    uint8_t len; /* used */
    uint8_t alloc; /* excluding the header and null terminator */
    unsigned char flags; /* 3 lsb of type, 5 unused bits */
    char buf[];
};
```
The Teacher comment such a header deserves, relative to the `sds` pointer `s`, which points at `buf`:
```c
/* sdshdr8 layout, one allocation, header right before the string:
 *
 *   s-3       len    uint8   bytes used, excluding the terminator
 *   s-2       alloc  uint8   capacity, excluding header and terminator
 *   s-1       flags  uint8   low 3 bits = SDS_TYPE_8, read first to pick the header
 *   s..s+len  buf    the bytes, binary safe
 *   s+len     '\0'   so s is still a valid C string for printf() and libc
 */
```

## C. A five-part module header
```c
/* frame.h -- length-prefixed frames for a replication stream.
 *
 * We keep [len:4B][kind:1B][payload: len bytes] in little-endian order.
 * We check len <= MAX_FRAME before allocating, so a corrupt header
 * cannot reserve an unbounded buffer.
 * We assume a single reader and caller-owned input bytes.
 *
 * Left out on purpose: internal buffering, because the caller owns it. */
```
The diagram describes wire bytes, rather than a native C struct's padding.