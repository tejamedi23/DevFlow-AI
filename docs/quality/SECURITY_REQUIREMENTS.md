# Security Requirements

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

Threats: wrong or malicious model output, prompt injection from files or tools, hostile dependencies, other web pages calling the local API.

| Control | Requirement | Detail |
|---|---|---|
| Workspace restriction and path validation | all file access | [filesystem](../execution/FILESYSTEM_EXECUTION.md) |
| Terminal permissions | argument-level allowlist | [terminal](../execution/TERMINAL_EXECUTION.md) |
| Approvals | action-bound | [approvals](../execution/APPROVAL_SYSTEM.md) |
| Credentials | never in prompts, logs or repo; `.env` ignored; redact output | |
| Local API | loopback only, session token, Origin and Host checks | |
| Audit | append-only record of tool calls, approvals, model used | [database](../architecture/DATABASE_DESIGN.md) |
| Model output | untrusted until validated; no `eval` | |

## Implementation status
Implemented and tested: workspace confinement with symlink checks, protected paths, argv-only commands with deny/external/execute classes, per-command approval bound to an action hash, timeouts, output caps, minimal child environment, loopback bind, session token, Host/Origin checks, CSP, audit events, cloud-model rejection.

Not implemented: **sandboxing** (an approved command runs with your user's rights), secret scanning of model output, rate limiting, log redaction beyond truncation.

No sandbox is chosen yet; this is the largest open risk.
