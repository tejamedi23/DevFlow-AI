# Model Capabilities and Reference Mapping

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

## Verification procedure
1. Read `capabilities` from `/api/show`.
2. Run a probe: one schema-constrained reply, one tool call.
3. Time a fixed prompt and read `/api/ps`.
4. Record results here with date and digest.

| Model | Verified on target | Tools | Schema | Vision | Notes |
|---|---|---|---|---|---|
| none yet | no | - | - | - | |

## Reference mapping
Inspiration only; none of these are equivalents, and proprietary implementations are not reproducible. No Meta documentation was supplied. Names below come from a 2026-12-10 web search, mostly third-party pages; confirm against Meta's own documentation. **Nothing is implemented.**

| Reference capability | DevFlowAI equivalent | Local model or tool | Dependencies | Limitations | Phase |
|---|---|---|---|---|---|
| Muse Wonder: complex reasoning | Reasoning tier | `qwen3.5:9b` candidate | M2 | Far smaller than a frontier model | M2-M3 |
| Muse Spark: agentic execution | Agent loop + orchestrator | Coding tier | M3, M4 | Long tasks need small steps and checks | M3-M5 |
| Muse Ember: delegated subtasks | Light tier | `qwen3.5:4b` candidate | M2 | Model swapping costs time | M2 |
| Muse Code: dev workflow | Whole engine | Agents + tool gateway | M1-M6 | Local speed and context | M3-M6 |
| Muse Image | Image extension | Not selected | Separate decision | Memory contention | After M10 |
| Muse Voice Transcribe | Voice input extension | e.g. whisper.cpp (outside Ollama) | Decision on non-Ollama runtimes | Extra runtime | After M10 |
| Segment Anything Model | Segmentation extension | SAM-family small variant (outside Ollama) | Same | Not needed for software work | After M10 |
| Muse Spark Open | None | Not viable locally | - | Listed as 816B parameters | Not planned |
| Muse Glimmer 30B | Optional model on bigger hardware | `muse-glimmer:30b` | About 32 GB RAM suggested | Download about 18 GB, exceeds 16 GB RAM | Not on target |

Sources: [Zapier guide](https://zapier.com/blog/meta-ai-muse-spark/), [model list](https://nhimg.org/meta-llm-models-guide), [Glimmer on Ollama](https://www.typingmind.com/self-hosted-ai/ollama/muse-glimmer).
