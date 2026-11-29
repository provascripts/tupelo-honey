# Design comment in TypeScript

```ts
/**
 * Token buckets, one per client.
 *
 * We map client identifiers to Bucket {tokens, lastRefillMs}.
 * We hold 0 <= tokens <= BURST: refill clamps, take checks first.
 * We assume a monotonic clock and one event loop.
 *
 * Left out on purpose: sliding windows, since the bucket bounds bursts;
 * state across restarts; per-route limits.
 */
```