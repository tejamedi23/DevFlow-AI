# Ollama Architecture

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

Local endpoint: `http://127.0.0.1:11434`. Use the native API, not the OpenAI-compatible `/v1` path, so context size and tool behaviour are controllable.

| Need | API |
|---|---|
| Health, version | `GET /api/version` |
| Discovery | `GET /api/tags` |
| Capabilities | `POST /api/show` |
| Loaded models, VRAM | `GET /api/ps` (`size`, `size_vram`, `context_length`) |
| Generation | `POST /api/chat` |
| Download (user-approved) | `POST /api/pull` |

## Behaviour
- **Discovery and selection:** list models, read capabilities, filter by role needs, then apply the user's assignment ([model management](MODEL_MANAGEMENT.md)).
- **Loading:** on first request; control retention with `keep_alive` (`0` unloads).
- **Streaming:** newline-delimited JSON. Handle partial lines, cancellation and mid-stream errors.
- **Structured outputs:** pass a JSON Schema in `format`, also describe it in the prompt, and validate the response anyway.
- **Tool calling:** send `tools` only to models whose capabilities include `tools`. A tool call is a request, never an authorisation.
- **Context:** always set `options.num_ctx`. Ollama's default is reported as 4k tokens under 24 GiB of VRAM, which silently truncates coding work.
- **CPU/GPU:** Ollama splits layers automatically; compare `size_vram` with `size`.
- **Concurrency:** see [resource management](RESOURCE_MANAGEMENT.md).

## Local-only enforcement
Ollama also offers cloud models through the same local API. DevFlowAI must reject `cloud` tags and any model that reports a remote host, require a loopback base URL, and recommend disabling Ollama cloud features (verify the setting for the installed version).

## Limitations
Capability flags say a feature is supported, not that the model does it well. Output quality must be measured per model.

Reference: [Ollama API](https://github.com/ollama/ollama/blob/main/docs/api.md).
