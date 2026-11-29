---
name: opah
description: Speed up code or a database, or make it smaller, only when the user asks, the way Pike, antirez, Hipp and djb do. Measure a stated load, find the cost that dominates, change the representation behind the same interface, measure again, and keep the change only if the same load shows that it pays.
argument-hint: "<what to speed up> [load] [goal, such as under 1 s]"
disable-model-invocation: true
---

# opah: optimize only what a measurement names

The name joins the initials of Ousterhout, Pike and djb, antirez and Hipp.
The opah is the one fish that keeps its whole body warm, and that heat keeps
it fast in cold, deep water.

This command runs only when the user types it. The writing profile still
governs the code, comments and tests. This skill adds one measuring loop, on
the code the user names: $ARGUMENTS

## Before we touch the code

- Name three things: what to speed up or shrink, the load, and the goal:
  total time, the slowest single call, peak memory, bytes on disk or calls
  to the system. If the user gave no load, propose the smallest one that
  matches the stated use and wait for a yes. Without a load there is nothing
  to measure, and Pike's rule 2 says not to tune: we measure first, and
  tune only when one part of the code outweighs all the rest.
- Write down the contract the change must keep: results, errors, ownership
  and the promised durability. For a file, the contract includes what
  survives a crash. A faster module that breaks the contract is a bug, not
  an optimization.
- A move that changes a file format, adds a thread or changes who frees the
  memory reaches beyond the module: propose it and wait for a yes.
- Run the existing tests. They must pass before the first change and after
  every change.
- Keep a way back before the first change: copy the files we will change,
  or, when git shows no uncommitted change in them, note the commit they sit
  on. Step 5 restores from that copy or that commit, so a change that does
  not pay leaves nothing behind.

## The loop

1. Measure the code as it is. Use the build the user runs, or the one the
   task names, and run the load at least five times; report the median and
   the spread. When the goal is the slowest single call, record the maximum
   time per call instead of the median. Where Valgrind is available, count
   CPU cycles with cachegrind, as SQLite does: the count repeats to seven or
   more significant digits, while wall time repeats to about one.
2. Find the cost that dominates. Use a profiler if one is at hand; otherwise
   time the phases of the load one by one. Say in one line where the time or
   the memory goes, with numbers. Pike's rule 1 is the reason we look before
   we guess: a program spends its time where we least expect. If no part overwhelms
   the rest, stop here and report that no change pays.
3. Change the representation, not the details. Pike's rule 5: the data
   shapes the program. Make one change at a time and keep it behind the module's
   interface, so no caller changes: a deep module lets its data change
   without telling anyone.
4. Measure again with the same load and the same build, alternating runs of
   the old and the new code, and run the tests.
5. Keep the change only if the tests pass and the median, or the maximum for
   the slowest call, improves by at least 1.2 times and by more than the
   spread. Otherwise restore the code from the copy or the commit and say
   so. When we keep it, the
   module's design comment names the cost that dominated and the two
   measurements, in one or two sentences. A cachegrind count can show a gain
   of 0.1 percent, and SQLite keeps such micro-optimizations in its mature
   code; we keep a gain under 1.2 times only when the user asks for them.

Repeat from step 2 only while the goal is not reached and one part still
overwhelms the rest.

## Moves, each for one cost

Take a move only when step 2 names its cost, and leave it when its "not
when" holds.

### Time and memory inside a module

- **A scan over every element, repeated for many lookups.** Keep the
  elements sorted and search by halves, or use a hash table. Redis keeps a
  small set of integers as a sorted array searched by halves (intset.c,
  intsetSearch). Not when n is small: see the last move of this group.
- **An allocation on every lookup.** Search without allocating: raxFind
  walks the tree and passes no stack, so a lookup allocates nothing.
- **Many small collections, with memory as the limit.** Keep each one as a
  compact array up to a threshold, then convert it to a table. Redis does
  this to save memory, not time, and raises a threshold only after running
  benchmarks and tests; when it converts, it builds the new table first and
  frees the old array after.
- **A buffer that grows a little at a time.** Grow it geometrically: sds
  doubles the allocation below 1 MB, then adds 1 MB per step, and asserts
  that the new size did not overflow before it allocates.
- **One allocation for a header and another for its data.** When the size
  is fixed at creation, take one block for both, as sdsnewlen does.
- **A small n.** No move. Pike's rule 3: clever algorithms lose when n
  is small, and n usually is. Rule 4 adds that they also hide more bugs
  than simple ones.

### The slowest single call

- **A table that stops everything to grow.** Rehash incrementally: Redis
  keeps the old and the new table and moves one bucket per operation,
  visiting at most ten empty buckets per step. Not when only the total time
  matters, as in a batch load: rehashing in steps costs more in total.
- **Freeing a huge object blocks the caller.** Free it in another thread,
  and only above a threshold: Redis frees lazily from 64 allocations up,
  because below that freeing lazily is slower than freeing at once. It
  adds a thread, so ask first.

### Disk and database

- **One write call or fsync per operation.** Gather the writes in a memory
  buffer and write them once per batch, as Redis does with its append-only
  file before it replies to the clients, and as SQLite does when the writes
  share one transaction. The flush policy is part of the contract. Redis
  names three: `always` (slow, safest), `everysec` (a compromise) and `no`
  (faster; the operating system decides). If the contract names none, ask
  which one, and write its price in the design comment. If every write must
  be durable when the call returns, the flush stays. After the change, test
  a crash inside a batch: the file must still load. By default Redis loads
  as much as it can of a file truncated at the end, and logs it.
- **Disk reads and writes dominate.** Reduce them first and keep the commit
  atomic. Profiling shows that SQLite spends most of its time on disk I/O,
  so it keeps its page cache between transactions.
- **One file, with its open and close, for each small object.** Keep the
  objects in one file: SQLite reads and writes small blobs 35 percent faster
  than the same blobs kept in separate files. Not for large objects.
- **Data read often and rewritten rarely.** Build a constant database, as
  djb's cdb does: a successful lookup takes two disk accesses, a miss takes
  one. Rebuild it in a temporary file, then fsync it, close it and check the
  result, and rename it over the old one, so a reader sees the old file or
  the new one, never half of one. Not when updates are frequent. It changes
  the file format, so ask first.
- **A log that grows without bound, so loading or disk space dominates.**
  Rewrite it from the live data into a compact file. Redis writes the new
  base file in a child process under a temporary name and sends the writes
  that arrive meanwhile to a new segment. It changes the file layout, so ask
  first.

## Report

End with one table and one line:

| Load | Before | After | Ratio | Tests |
| --- | --- | --- | --- | --- |
| the load in words | median and spread | median and spread | after / before | pass or fail |

Then say what we did not measure, such as another platform, another build,
or a load larger than the one we ran.
