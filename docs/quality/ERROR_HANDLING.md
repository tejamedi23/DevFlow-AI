# Error Handling

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

Errors carry `code`, `message`, `retryable`, `context` (redacted).

| Case | Response |
|---|---|
| Ollama unreachable | pause run, tell user how to start it; no fallback |
| Model missing | fail with the pull command for the user to approve |
| Out of memory | unload, retry once with smaller context, then fail and report |
| Truncated or invalid output | repair attempts, then fail |
| Tool timeout | kill process tree, record partial output |
| Approval denied | do not retry the same action |
| Crash | reconcile on restart |
