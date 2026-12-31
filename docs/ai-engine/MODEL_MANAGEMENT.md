# Model Management

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

## Tiers
| Tier | Used for | First candidate (unverified) |
|---|---|---|
| light | routing, summaries, docs | `qwen3.5:4b` |
| coding | implementation, tests | `qwen3.5:9b` |
| reasoning | analysis, planning, debugging, review | `qwen3.5:9b` |

`qwen3.5:9b` is listed at about 6.6 GB, Apache 2.0, with tools and thinking. With about 4 GB of VRAM it would run partly on CPU. Speed and quality on the target machine are **untested**. Benchmark alternatives (for example Gemma 4 small variants) before fixing defaults.

## Rules
- Tiers map to models in user config; no model names in agent code.
- Never pull or delete a model without approval.
- Record model name and digest on every artifact.
- If an assigned model is missing, fail with an instruction to the user. Do not substitute silently.
