# DevFlowAI — instructions for coding agents (Antigravity, Codex and others)

Claude Code users: see `CLAUDE.md` (same rules). Read `docs/project/PROJECT_STATUS.md` before working.

## Non-negotiable
- All AI inference uses local Ollama. Never add cloud AI APIs, API keys, or `:cloud` models.
- Never commit to or push `main`. Work on a branch; the owner merges pull requests.
- Never delete files, run destructive Git commands (reset --hard, clean, force push), or edit anything outside this repository without the owner's explicit approval.
- Never print, log or commit secrets or tokens.
- Do not add npm runtime dependencies without approval (decision D-P09).
- Do not claim something works unless you ran it. Report real command output.

## Commands (repo root)
`npm run setup` · `npm run typecheck` · `npm test` (expect 29 passing) · `npm run dev`

## Layout
`backend/src` (api, ai, agents, orchestrator, tools, approval, store, util), `backend/tests`, `frontend/` (static UI), `shared/` (contracts), `docs/`.

## When you finish a task
Update `docs/project/PROJECT_STATUS.md` with facts only, and end with a report: what you did, commands run, real outputs, errors verbatim, `git status`.
