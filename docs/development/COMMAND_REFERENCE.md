# Command Reference

> **Status:** Current.
> **Last reviewed:** 2026-12-10

Run from the repository root.

| Command | What it does |
|---|---|
| `npm run setup` | installs dev dependencies (TypeScript, Node types) in `backend/` |
| `npm run typecheck` | type-checks without writing output |
| `npm test` | compiles, then runs all 29 tests |
| `npm run build` | compiles to `backend/dist` |
| `npm run dev` | builds and starts the server |
| `npm start` | starts the already-built server |

The server prints a link ending in `#token=…`. Open that exact link.

## Configuration
Environment variables, listed in `.env.example`. Notable: `OLLAMA_HOST` (loopback only), `DEVFLOW_PORT`, `DEVFLOW_MIN_FREE_MEM_MB`, `DEVFLOW_MAX_FIX_CYCLES`, `DEVFLOW_COMMAND_TIMEOUT_MS`.

## Ollama
| Command | Purpose |
|---|---|
| `ollama list` | installed models |
| `ollama show <model>` | capabilities and details |
| `ollama ps` | loaded models and CPU/GPU split |
| `ollama pull <model>` | download (you run this yourself) |
| `ollama stop <model>` | unload |
