---
name: craft-design
description: >-
  Use before writing a new module, data structure, public header or API, binary
  or wire format, or when restructuring architecture. Chooses the representation
  and invariant first (Pike), compares real alternatives (Ousterhout), and keeps
  knowledge in narrow contracts. Loads rax/sds layout and framing examples only
  when the task needs them; counts are contextual questions, never design gates.
license: MIT AND BSD-3-Clause AND BSD-2-Clause
---

# craft-design: data first, then the header

Follow hooks/profile.txt as the operational core, the host/project contracts and docs/writing-reference.md for the nine comment kinds. Use the relevant steps before a non-trivial design choice. Existing narrow changes may need only the invariant and contract; load specialist examples only when the task calls for them.

## 0. Settle the scope
Sort the requirements into three groups: asked by the user, needed for correctness, inferred by you. Build the first two. Name the requirement that costs the most code and what it costs ("undo needs a history of edits"), offer the cut to the user in one line, and proceed on the answer. Write the third group into the design comment under "Left out on purpose": three lines at most, one per item, with the reason the program is fine as it is.

## 1. Choose the representation and invariant
Name fields, ownership and the invariant before procedures: data dominates (Pike, rule 5). Specify physical sizes, allocation patterns and expected scale when they constrain the actual operation. No speculative speed-ups: measure first (Pike, rules 1-2). For measured small-collection trade-offs, read `references/encodings.md` (ten rules, Redis defaults, Teacher template).

## 2. Compare the alternatives that matter
For a non-trivial choice, compare 2-3 real candidates on the deciding axes, pick one and explain why. The following allocation/lookup table is a radix-tree example, not a required layout for every module:

| Candidate | Layout / allocations | Lookup | Special cases | Verdict |
|---|---|---|---|---|
| A: one node per byte, 256 child slots | 1 malloc per node, mostly empty slots | O(k) | 1 | reject: memory |
| B: packed node `[hdr][chars][pad][ptrs]` | 1 malloc per node, contiguous | O(k) | 2 (split, merge) | **pick** |

Stop for user approval when the choice changes an additional public API, storage or wire format, or cannot be undone. Follow the host's instruction hierarchy and the scope the user has already authorized.

Decide with one question: which branches or functions does each representation make disappear? Count them on a sketch of the main operation. The representation that removes one wins; on a tie take the standard library's. `references/moves.md` lists the moves antirez uses most, each with the code it removed.

## 3. Inspect the trade-offs
- **Special cases.** Count exceptions to the invariant and cases of the interface as review questions; an exhaustive enumeration of algorithmic cases is not an exception (rax's five insertion cases pass). When the explanation becomes harder than the operation, compare a simpler representation or drop a marginal requirement and record the accepted limitation. A sentinel head node, for example, lets an empty tree and a full one share one pointer path. Counts do not decide the design.
- **Framing when you control the format (djb).** Prefer length-prefixed, binary-safe framing (`[len][bytes]`, netstrings `5:hello,`) when it removes an actual parsing burden. Preserve required external formats and their validation.
- **Safe primitive over checks everywhere.** One `sds`/`stralloc`-style type that owns length and capacity removes buffer overflows from every caller.
- **C-compatible string example.** Hand callers a pointer to the payload and keep metadata right before it (`s - sizeof(hdr)`, flags at `s[-1]`), so the value still works with existing APIs. This is the sds compatibility trade-off, not a prescription for other languages.

**Signals, not gates.** More than 3 boolean parameters asks whether some are really separate functions. A shallow entry point asks whether it owns a real responsibility. Neither question decides the design.

## 4. Write the header
Keep the canonical Design comment at the module entry point. In C the public header holds the Design comment and bare prototypes; the contract of every function sits right above the definition in the .c file, once. rax.h and sds.h work this way: in the pinned antirez headers, 9 of the 10 comments right above a prototype title a group of them, as `/* Exported API. */` does in rax.h. The .c file opens with one line that points to the header. The design comment has five parts, in this order, a few short paragraphs in all: the problem, the data layout, the invariant, the assumptions the code relies on, and "Left out on purpose". The rest of what a reader needs goes inside the functions, next to the code it explains, as rule 6 of the profile says. Describe ownership and concurrency where they constrain the code. A Teacher comment teaches specialist transformations; exact diagrams belong before types whose layout actually matters.

For a relevant physical layout, use `[field:size]` cells in declaration order: `[len:1B][alloc:1B][flags:1B][buf: len bytes]` (`B` bytes, `b` bits). A sized header equals the leading fields it summarizes. Compiler/test assertions support actual size and offset correctness; the runtime checks leave diagrams to this review.

## Language references
In `references/`: `header-<lang>.md` (a Design comment where the language keeps it, for c, cpp, go, java, python, rust, typescript, zig; `header-c.md` has rax's trees and bit-packed node). **Read only the file for the language in use.**

## Translation table
| Concept | C / C++ / Zig | Rust / Go | Python / TypeScript / Java |
|---|---|---|---|
| Design comment home | top of the public header, with function contracts above the definitions in the .c; Zig `//!` | `//!` in `lib.rs`/`mod.rs`; Go `doc.go` | module docstring or `__init__.py`; header of `index.ts`; `package-info.java` |
| Packed header + payload (`raxNode`, `sdshdr8`) | struct + bitfields + flexible array member; Zig `packed struct` / `extern struct` | `#[repr(C)]` struct, `enum` as tagged union; Go struct + `[]byte` with `encoding/binary` | `struct.Struct`, `ctypes`, `memoryview`, `@dataclass(slots=True)`, `TypedDict`; `DataView`/`Buffer`; `ByteBuffer`, `record` |
| Length-prefixed read | `uint32_t len` + `memcpy` | `u32::from_le_bytes`; `binary.LittleEndian.Uint32` | `struct.unpack_from("<I", buf)`; `view.getUint32(0, true)`; `ByteBuffer.order(LITTLE_ENDIAN).getInt()` |
| Sentinel instead of a special case | head node | sentinel node; `Option` niche | sentinel object |