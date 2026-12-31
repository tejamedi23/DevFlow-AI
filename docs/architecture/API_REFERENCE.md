# API Reference

> **Status:** Implemented in `backend/src/api/server.ts`.
> **Last reviewed:** 2026-12-10

All `/api/*` requests need the header `x-devflow-token` (the event stream also accepts `?token=`). Host must be `127.0.0.1:<port>` or `localhost:<port>`; cross-origin requests are refused. Errors look like `{ "error": { "code", "message", "retryable" } }`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | server and Ollama reachability |
| GET | `/api/agents` | the nine agents, tiers, permissions, implemented flag |
| GET | `/api/models` | installed models with capabilities, plus tier assignments |
| PUT | `/api/models/assignments` | `{ models: {light,coding,reasoning}, numCtx: {...} }` |
| GET | `/api/resources` | RAM and loaded models |
| GET, POST | `/api/projects` | list, create `{ name }` |
| GET | `/api/projects/:id` | project, runs, trusted commands |
| POST, DELETE | `/api/projects/:id/allowlist` | `{ argv: [...] }` trust or untrust a command |
| POST | `/api/projects/:id/runs` | start a run `{ requirement }` |
| GET | `/api/runs/:id` | run, tasks, artifacts, tool calls, audit, approvals |
| POST | `/api/runs/:id/plan` | `{ decision: "approve" or "reject", comment? }` |
| POST | `/api/runs/:id/cancel` | cancel |
| GET | `/api/runs/:id/files`, `/api/runs/:id/file?path=` | workspace files |
| GET | `/api/runs/:id/events` | server-sent events |
| GET | `/api/approvals?state=pending` | approvals |
| POST | `/api/approvals/:id` | `{ decision: "approved" or "denied" }` |
