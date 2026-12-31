# Technology Stack

> **Status:** Implemented as a first slice; awaiting your approval (D-P01, D-P03, D-P09, D-P10).
> **Last reviewed:** 2026-12-10

| Layer | Choice | Notes |
|---|---|---|
| Runtime | Node.js >= 22.13 | built-in `node:sqlite`, `node:test`, global `fetch` |
| Language | TypeScript (strict) | compiled with `tsc` to `backend/dist` |
| HTTP | `node:http` | JSON API, server-sent events, static files |
| Storage | SQLite via `node:sqlite` | marked experimental by Node |
| Validation | JSON Schema subset in `backend/src/util/schema.ts` | same schema is sent to Ollama as `format` |
| Frontend | plain ES modules, HTML, CSS | no build step |
| Tests | `node:test` | 29 tests; fake Ollama only in tests |
| Dev dependencies | `typescript` ^6.0.3, `@types/node` ^26.6.3 | verified versions; no runtime dependencies |

## Why not the earlier recommendation
Fastify, Zod, React and Vitest needed packages that could not be installed or verified where the code was written. A dependency-free stack was fully testable and has a smaller attack surface. Zod, Fastify or React can be adopted later behind the same module boundaries.

## Reconsider when
There are many more screens (React), or `node:sqlite` changes incompatibly (swap the store module).
