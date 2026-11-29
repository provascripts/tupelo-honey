# Design comment in Go

Place this overview in doc.go.

```go
// Package ratelimit keeps one token bucket per client.
//
// We map client identifiers to Bucket {Tokens, LastRefillMillis}.
// We hold 0 <= Tokens <= Burst: refill clamps, take checks first.
// We assume a monotonic clock and one goroutine owns the table.
//
// Left out on purpose: sliding windows, since the bucket bounds bursts;
// state across restarts; per-route limits.
package ratelimit
```