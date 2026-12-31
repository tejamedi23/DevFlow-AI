# Known Issues and Limitations

> **Status:** Open items. None are test failures; all tests pass.
> **Last reviewed:** 2026-12-10

## Verification gaps
1. Never run against a live Ollama or a real model.
2. Not run on Windows or macOS (process-tree kill and spawning differ on Windows).
3. Quality of 4B to 9B local models for multi-file code generation is unknown. Expect invalid JSON and wrong code at times; repair attempts and fix cycles reduce this, not remove it.

## Limitations
- No sandbox for approved commands (D-P05).
- On Windows, `npm` and `python3` style commands are unsupported by the command runner; `node` commands work.
- Runs cannot resume after a restart.
- One generation at a time; many tasks are slow on a small GPU.
- Files are clipped (about 6,000 characters each) in prompts, so large code is not fully visible to agents.
- `node:sqlite` is experimental in Node (warning suppressed in scripts).
- Open questions from requirement analysis are shown at plan approval but do not pause analysis.
- No lockfile shipped; run `npm run setup` and commit `backend/package-lock.json`.

## Open questions
1. Operating system and exact GPU memory?
2. Approve the stack changes in [decisions](../PROJECT_DECISIONS.md)?
3. Is a container sandbox acceptable on 16 GB RAM?
4. May non-Ollama runtimes be used for voice or segmentation extensions?
5. Which languages should generated projects support first? (Node and Python test commands are recognised today.)
