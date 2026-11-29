# Design comment in Python

```python
"""Token buckets, one per client.

We map client identifiers to Bucket(tokens, last_refill_ms).
We hold 0 <= tokens <= BURST: refill clamps, take checks first.
We assume a monotonic clock and one thread.

Left out on purpose: sliding windows, since the bucket bounds bursts;
state across restarts; per-route limits.
"""
```