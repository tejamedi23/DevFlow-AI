# Project Status

> **Status:** Based on repository evidence from the session that wrote the code. Update after every significant task.
> **Last reviewed:** 2026-12-10

## Evidence
| Check | Result |
|---|---|
| `npm run typecheck` (TypeScript 6.0.3, @types/node 26.6.3) | pass |
| `npm test` (Node 22.23.5) | 29 / 29 pass |
| Real UI in headless Chromium against the real server, fake Ollama behind it | full flow passes, no console or CSP errors |
| **Live Ollama with a real model** | **NOT TESTED** (no Ollama in the build sandbox) |
| Windows 11, Node 22.20.0 (outside Antigravity's terminal sandbox) | 29 / 29 tests pass |
| macOS | **NOT TESTED** |
| Output quality of any real local model | **UNKNOWN** |

The fake Ollama server exists in `backend/tests/` only. Production code has no mock responses.

## Implemented and tested
- Ollama client: version, tags, show, ps, streaming chat, structured output (`format`), loopback-only base URL, cloud-model rejection.
- Model service: discovery with capabilities, per-tier assignment and context size, one generation at a time, free-RAM check, no fallback when a model is missing.
- Model-backed agents: Requirement, Planning, Coding, Testing, Debugging, Review, Documentation. Schema validation, semantic checks, up to 3 attempts with repair feedback.
- Orchestrator (deterministic code): analysis, plan, **user approval**, coding, tests, bounded debug loop, review, documentation, code-built final report. Plan rejection with feedback re-plans. Cancel. Restart marks active runs failed.
- Tool gateway: workspace-confined reads/writes (symlink-safe, protected paths); argv-only commands with policy; approval per command bound to the action hash; per-project trusted commands (never for network/install); timeouts, output caps, minimal environment; audit trail.
- SQLite store (built-in `node:sqlite`); HTTP API with token, Host and Origin checks, CSP; live event stream.
- Web UI: setup (models, tiers, context), projects, runs, plan approval, command approvals, live activity, artifacts, file viewer, trusted commands.

## Partially implemented
- Orchestrator agent: code, not a model (decision D-P04).
- Resource monitoring: RAM plus Ollama's loaded-model and VRAM split; no GPU utilisation.
- Security: no sandbox. Approved commands run model-written code with your user's rights.

## Not implemented
- MCP agent and client (milestone M7).
- Resuming an interrupted run.
- Importing or editing an existing project folder (workspaces live under `data/`).
- Undo of file changes; Git integration for generated projects.
- Parallel tasks; queue across runs beyond the single generation lock.
- Ollama's native tool-calling API (agents use schema-constrained JSON).
- Image, voice and segmentation extensions.
- CI, packaging, lockfile (created on first `npm run setup`; commit it).
- React/Vite UI (current UI is static; see decisions).

## Known errors
None observed in tests. See [KNOWN_ISSUES](../development/KNOWN_ISSUES.md).

## Current phase
M1 to M6 built as a first vertical slice; M7 not started; M8 and M9 partial; M10 not started. See [roadmap](PROJECT_ROADMAP.md).

## Next tasks
1. Run the first-run checklist in the [GitHub and Ollama guide](../development/GITHUB_AND_OLLAMA_GUIDE.md) on the real machine and report results.
2. Benchmark candidate models on the RTX 2050; record findings in [MODEL_CAPABILITIES](../ai-engine/MODEL_CAPABILITIES.md).
3. Decide on command sandboxing (D-P05).
4. Start M7 (MCP) only after step 1 succeeds.

## Blockers
- No live-Ollama verification yet.
- OS of the target machine unknown.
