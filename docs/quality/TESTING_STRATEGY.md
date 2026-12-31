# Testing Strategy

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

No tests exist. Framework is proposed: Vitest; browser end-to-end tool to be chosen at M8.

| Type | Covers |
|---|---|
| Unit | path validation, policy, state machine, schemas, stream parser |
| Integration | API + SQLite + queue; gateway + temporary workspace |
| Agent | contract tests with recorded outputs; scored live evaluations |
| End-to-end | requirement to passing generated tests |
| Ollama | live discovery, streaming, schema, tools, model missing, server down |
| Recovery | kill during generation, tool call and approval |
| Security | traversal, symlink, injection, prompt injection, cloud-model rejection, secret leakage |

Fake model servers are allowed **in tests only**. Live suites run separately because they need the models. Report actual commands and results.
