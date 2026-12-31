# DevFlowAI

Local-first, multi-agent AI software engineering platform.

## Current state
First vertical slice built (see `docs/project/PROJECT_STATUS.md`): backend, web UI, 29 passing tests. **Never tested against a live Ollama.** MCP agent is not implemented. Do not describe planned features as implemented.

## Non-negotiable
- All AI inference uses local Ollama. No cloud inference APIs, no `:cloud` models, no silent fallback.
- Nine agents, coordinated by an orchestrator.
- The user approves the architecture before code generation, and any destructive or security-sensitive action.
- Never commit to `main` or delete files without the user's approval. Work on a branch.
- Target hardware: 16 GB RAM, NVIDIA RTX 2050.

## Stack
Node >= 22.13, strict TypeScript, `node:http`, `node:sqlite`, `node:test`, static UI. No runtime npm dependencies; do not add any without approval. See `docs/project/TECH_STACK.md`.

## Layout
`backend/src` (api, ai, agents, orchestrator, tools, approval, store, util), `backend/tests`, `frontend/` (static UI), `shared/` (contracts), `docs/`, `.claude/rules/`.

## Commands
`npm run setup`, `npm run typecheck`, `npm test`, `npm run dev` (from repo root). Details: `docs/development/COMMAND_REFERENCE.md`.

## Working rules
- Inspect before changing; make small, verifiable steps.
- A change is done only when relevant tests, type check, lint and build pass.

## Documentation
- Status (authoritative): `docs/project/PROJECT_STATUS.md`
- Decisions (authoritative): `docs/PROJECT_DECISIONS.md`
- Roadmap: `docs/project/PROJECT_ROADMAP.md`
- Architecture: `docs/architecture/SYSTEM_ARCHITECTURE.md`

## Each session
Check Git status, read status and relevant docs, inspect the files involved. At the end, update status and decisions.
