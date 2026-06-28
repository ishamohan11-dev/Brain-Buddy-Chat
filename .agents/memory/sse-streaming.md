---
name: SSE streaming client-disconnect detection
description: How to detect client disconnect for an SSE endpoint in Express 5 / Node without aborting prematurely
---

# SSE client-disconnect detection in Express 5

For a streaming SSE response, detect client disconnect via `res.on("close")`, NOT `req.on("close")`.

**Why:** `req` is the IncomingMessage readable. Its `"close"` event fires as soon as the request body is fully consumed — which for a normal POST happens immediately, long before the client actually disconnects. Wiring an `AbortController` to `req.on("close")` aborts the upstream (OpenAI) stream right away, so the response flushes headers (HTTP 200) but produces zero bytes and never ends — the client hangs until timeout.

**How to apply:** Use `res.on("close")` to set a `clientGone` flag and call `abortController.abort()`. Guard it with a `finished` flag set in the `finally` block (right before the normal `res.end()`) so the close handler that fires after a normal completion is a no-op. In the catch/finally, skip sending error events and skip `res.end()` when `clientGone` is true.
