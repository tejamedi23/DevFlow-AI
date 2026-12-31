# Project Decisions

> **Status:** Confirmed and proposed entries are separated below.
> **Last reviewed:** 2026-12-10

Dates show when a decision was **recorded**; original dates of confirmed ones are unknown. Never overwrite an entry; supersede it.

## Confirmed (from project instructions)
| ID | Decision | Reason | Alternatives | Consequences | Status | Date |
|---|---|---|---|---|---|---|
| D-01 | Ollama is the mandatory inference provider | Local-first | Cloud APIs | Quality bound by local models | Confirmed | 2026-12-10 |
| D-02 | No silent cloud fallback | Privacy, predictability | Hybrid | Failures surface to user | Confirmed | 2026-12-10 |
| D-03 | Nine specialised agents with an orchestrator | Separation of roles | Single agent | More contracts to maintain | Confirmed | 2026-12-10 |
| D-04 | User approves architecture before code | Human control | Fully autonomous | Run pauses | Confirmed | 2026-12-10 |
| D-05 | Approval for destructive or sensitive actions | Safety | Auto-run | More prompts | Confirmed | 2026-12-10 |
| D-06 | Target 16 GB RAM + RTX 2050 | User hardware | Larger machine | Small models, low concurrency | Confirmed | 2026-12-10 |
| D-07 | Layout `frontend/`, `backend/`, `shared/`, `docs/` | Project organisation brief | Other layouts | Revisit if real repo differs | Confirmed | 2026-12-10 |
| D-08 | No commit to `main` and no file deletion without approval; work on a branch | Owner control | Direct commits | Review step before merge | Confirmed | 2026-12-10 |

Alternatives listed for confirmed entries are for context; the instructions do not say they were evaluated.

## Proposed (awaiting approval)
| ID | Proposal | Reason | Alternatives | Consequences | Status | Date |
|---|---|---|---|---|---|---|
| D-P01 | TypeScript, Node.js backend (implemented, awaiting approval) | One language, shared types | Python/FastAPI | Weaker ML library access | Proposed | 2026-12-10 |
| D-P02 | React + Vite UI | Mature, local | Svelte, desktop shell | Browser-based | **Superseded by D-P10 pending approval** | 2026-12-10 |
| D-P03 | SQLite for state (implemented via built-in `node:sqlite`; queue is in-process; awaiting approval) | No extra service | Postgres, Redis | Single machine only | Proposed | 2026-12-10 |
| D-P04 | Orchestrator logic is deterministic code (implemented, awaiting approval) | Reliable, saves memory | LLM-driven scheduling | Less adaptive | Proposed | 2026-12-10 |
| D-P05 | Containerised command execution | Real isolation | Allowlist only | RAM and setup cost | Proposed, **decide before M5** | 2026-12-10 |
| D-P06 | One loaded model, one generation at a time | Memory | Parallel agents | Slower | Proposed | 2026-12-10 |
| D-P07 | Baseline security in M5 | Execution starts there | All in M9 | M5 larger | Proposed | 2026-12-10 |
| D-P08 | Fastify, Zod, Vitest, npm workspaces | See [stack](project/TECH_STACK.md) | Express, Jest, pnpm | Verify versions at M1 | **Superseded by D-P09 pending approval** | 2026-12-10 |

| D-P09 | Zero runtime npm dependencies: `node:http`, `node:sqlite`, `node:test`, small built-in schema validator; only TypeScript and Node types as dev dependencies | Build environment had no network, so only dependency-free code could be verified; smaller supply-chain risk | Fastify, Zod, Vitest | `node:sqlite` is experimental in Node; validator covers a JSON Schema subset | Implemented, awaiting approval | 2026-12-10 |
| D-P10 | Static build-free web UI served by the backend, strict CSP | Verifiable without packages | React + Vite | Harder to grow large | Implemented, awaiting approval | 2026-12-10 |
| D-P11 | Managed workspaces only (`data/workspaces/<id>`) | Smallest blast radius without a sandbox | Any existing folder | Cannot yet edit an existing repo | Implemented, awaiting approval | 2026-12-10 |
| D-P12 | Local API: random session token, Host and Origin checks, loopback bind | Blocks other web pages and DNS rebinding | No auth | Token must stay private | Implemented, awaiting approval | 2026-12-10 |
| D-P13 | Interrupted runs are marked failed on restart | Safe and simple | Resume | Work restarts | Implemented, awaiting approval | 2026-12-10 |
| D-P14 | Schema-constrained JSON output instead of Ollama tool calling for agent output | Works on more models; validated in code | Native tool calling | Revisit per model after benchmarking | Implemented, awaiting approval | 2026-12-10 |

## Not yet proposed
- Supported operating systems.
- License (without one, others get no reuse rights).
- Branch protection and CI provider.
- Local API authentication method.
- Retention period for prompts, outputs and audit logs.
- Format for model-proposed file edits.
- Which languages generated projects support first.
