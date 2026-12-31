# Database Design

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

**Implemented** in `backend/src/store/db.ts` with tables `meta`, `project`, `run`, `task`, `artifact`, `tool_call`, `approval`, `allowlist`, `audit_event`. The design below was the original proposal; the code is authoritative where they differ. Approach: SQLite, single file, outside generated workspaces so agents cannot modify it.

```mermaid
erDiagram
 PROJECT ||--o{ RUN : has
 RUN ||--o{ TASK : contains
 TASK ||--o{ ARTIFACT : produces
 TASK ||--o{ TOOL_CALL : makes
 TOOL_CALL ||--o| APPROVAL : needs
 RUN ||--o{ AUDIT_EVENT : records
```

| Table | Key fields |
|---|---|
| project | id, name, workspace_path |
| run | id, project_id, requirement, state |
| task | id, run_id, agent, state, depends_on, attempts, timestamps |
| artifact | id, task_id, type, schema_version, content, model, model_digest |
| tool_call | id, task_id, tool, args_redacted, outcome |
| approval | id, tool_call_id, action_hash, state, decided_at |
| audit_event | id, run_id, type, detail, created_at (append-only) |

Rules: versioned migrations, transactions around state changes, no secrets stored.
