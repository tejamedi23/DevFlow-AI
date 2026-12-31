# Agent Overview

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

| # | Agent | Model tier | File access | Commands |
|---|---|---|---|---|
| 1 | [Requirement](REQUIREMENT_AGENT.md) | reasoning | read | no |
| 2 | [Planning](PLANNING_AGENT.md) | reasoning | read, write docs | no |
| 3 | [Orchestrator](ORCHESTRATOR_AGENT.md) | light (judgement only) | none | no |
| 4 | [Coding](CODING_AGENT.md) | coding | read, write | no |
| 5 | [Testing](TESTING_AGENT.md) | coding | read, write tests | via policy |
| 6 | [Debugging](DEBUGGING_AGENT.md) | reasoning | read, write | via policy |
| 7 | [Review](REVIEW_AGENT.md) | reasoning | read | no |
| 8 | [Documentation](DOCUMENTATION_AGENT.md) | light | read, write docs | no |
| 9 | [MCP](MCP_AGENT.md) | light, tool-capable | none | MCP only |

**Implementation status:** agents 1, 2, 4, 5, 6, 7, 8 call a model via `backend/src/agents/`; agent 3 is deterministic code (`backend/src/orchestrator/`); agent 9 (MCP) is **not implemented**. Specs and permissions live in `backend/src/agents/specs.ts`.

Tiers are defined in [model management](../ai-engine/MODEL_MANAGEMENT.md). Agents are roles, not separate models; on this hardware several share one loaded model.

## Common contract (applies to all nine)
**Lifecycle:** queued -> assemble context -> acquire model -> generate -> validate -> execute tools -> submit artifact -> succeeded or failed.

**Failure handling:** invalid output gets up to 2 repair attempts with the validation error; timeouts and Ollama errors get 1 retry; a denied approval is final for that action. After that the task fails with its reason recorded. No fallback to cloud inference.

**Validation:** schema check, then semantic checks in code. Model claims such as "tests pass" are never accepted without tool evidence.

**Permissions:** deny by default; the gateway enforces the table above.
