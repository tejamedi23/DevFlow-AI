# Requirements

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

Source: permanent project instructions and the engineering-session brief. Items marked *(proposed)* are additions awaiting approval.

## Functional
| ID | Requirement |
|---|---|
| FR-1 | Accept natural-language requirements |
| FR-2 | Produce a structured requirement analysis, including open questions |
| FR-3 | Produce an architecture and task plan |
| FR-4 | Get user approval of the architecture before code generation |
| FR-5 | Orchestrate nine specialised agents with task dependencies |
| FR-6 | Discover, assign and manage local Ollama models |
| FR-7 | Create and modify real files inside a workspace |
| FR-8 | Run commands in a controlled terminal |
| FR-9 | Run tests, diagnose failures, apply corrections |
| FR-10 | Review code and generate documentation |
| FR-11 | Connect to configured MCP servers |
| FR-12 | Require approval for destructive or security-sensitive actions |
| FR-13 | Persist project and task state across restarts |
| FR-14 | Monitor memory and GPU usage |

## Non-functional
| ID | Requirement |
|---|---|
| NFR-1 | Ollama only for inference; no silent cloud fallback |
| NFR-2 | Runs on 16 GB RAM + RTX 2050 |
| NFR-3 | Configurable concurrency and memory-aware model loading |
| NFR-4 | Workspace restriction, path validation, timeouts, audit log, least privilege |
| NFR-5 | Typed, validated contracts between components |
| NFR-6 | No mock model responses in production paths |
| NFR-7 *(proposed)* | Server binds to 127.0.0.1 only |
| NFR-8 *(proposed)* | An interrupted task can be resumed or safely marked failed after a crash |

## Unknown
Operating system, performance targets (acceptable time per task), and languages the generated projects must support.
