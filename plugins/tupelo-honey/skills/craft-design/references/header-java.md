# Design comment in Java

Place this overview in package-info.java.

```java
/**
 * Token buckets, one per client.
 *
 * <p>We map client identifiers to Bucket(tokens, lastRefillMillis).
 * We hold 0 <= tokens <= BURST: refill clamps, take checks first.
 * We assume a monotonic clock and one thread.
 *
 * <p>Left out on purpose: sliding windows, since the bucket bounds bursts;
 * state across restarts; per-route limits.
 */
package org.example.ratelimit;
```