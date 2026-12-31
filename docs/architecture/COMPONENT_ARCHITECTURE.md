# Components

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

| Component | Responsibility | Depends on |
|---|---|---|
| `api` | Routes, request validation, event stream | orchestrator, approval |
| `orchestrator` | Task graph, scheduling, retries, state changes | store, agents |
| `agents` | Prompt, call model, validate output | ai, tools |
| `ai` | Ollama client, model registry, scheduler | Ollama |
| `tools` | Gateway, policy, filesystem, terminal, MCP | approval, store |
| `approval` | Create and resolve approval requests | store |
| `store` | Persistence and migrations | SQLite |
| `shared` | Schemas and types | none |

Dependencies point downward only. `store` and `shared` import no feature modules.

## Frontend views
Project, requirement entry, plan approval, task board, approval queue, diff viewer, logs, model settings. Each view is built only after its API exists.
