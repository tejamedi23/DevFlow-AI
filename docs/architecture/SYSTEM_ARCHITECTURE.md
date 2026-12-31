# System Architecture

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

Stack choices are proposals (D-P01 to D-P03 in [decisions](../PROJECT_DECISIONS.md)).

```mermaid
flowchart TB
 UI[Web UI] <-->|HTTP + event stream| API[Backend API]
 API --> ORCH[Orchestrator]
 ORCH --> Q[Task queue]
 Q --> AG[Agent runtime]
 AG --> PROV[AI provider interface] --> OL[Ollama on 127.0.0.1:11434]
 AG --> GATE[Tool gateway + policy]
 GATE --> APPR[Approval service]
 GATE --> FS[Filesystem]
 GATE --> TERM[Terminal]
 GATE --> MCP[MCP client]
 ORCH --> DB[(SQLite)]
 APPR --> DB
 GATE --> DB
```

## Layers
- **Frontend (proposed React + TypeScript):** shows state and collects approvals. Holds no business rules.
- **Backend (proposed Node.js + TypeScript):** one process, modular: `api`, `orchestrator`, `agents`, `ai`, `tools`, `approval`, `store`.
- **Shared:** schemas and API types used by both sides.
- **AI provider:** a narrow interface (`listModels`, `describe`, `chat`) with one implementation, Ollama. It exists for testability, not for adding cloud providers.
- **Tool gateway:** the single path to files, commands and MCP. Agents have no direct access.

## Rules
1. Models propose; code decides. Permissions, state transitions and approvals are never decided by model output.
2. Agents communicate through the orchestrator using stored, typed artifacts.
3. Every side effect passes the gateway and is audited.

See [components](COMPONENT_ARCHITECTURE.md), [data flow](DATA_FLOW.md), [database](DATABASE_DESIGN.md), [Ollama](../ai-engine/OLLAMA_ARCHITECTURE.md), [MCP](../integrations/MCP_ARCHITECTURE.md), [approvals](../execution/APPROVAL_SYSTEM.md).
