# Resource Management

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

Target: 16 GB RAM, RTX 2050 (commonly 4 GB VRAM; verify with `nvidia-smi`).

## Proposed defaults
| Setting | Value |
|---|---|
| Models loaded at once | 1 (`OLLAMA_MAX_LOADED_MODELS=1`) |
| Parallel requests | 1 (`OLLAMA_NUM_PARALLEL=1`) |
| Generation queue | single, in DevFlowAI |
| Context | start at 8192, raise only after measuring |

- Independent non-model work (file reads, tests) may run in parallel.
- Group queued tasks by model to reduce reloads.
- Check free RAM before loading and before heavy test runs; wait or fail clearly.
- Report GPU share from `/api/ps`. Use `nvidia-smi` for device totals and degrade gracefully if absent.
- Context length strongly affects memory, so it is a per-role setting.
