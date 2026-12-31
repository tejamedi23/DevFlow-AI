# Coding Agent

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

Shared lifecycle, retry and permission rules are in [AGENT_OVERVIEW.md](AGENT_OVERVIEW.md). Only specifics are listed here.

- **Purpose:** Implement one planned task in real files.
- **Responsibilities:** Read relevant code, produce minimal edits, keep types and contracts consistent.
- **Inputs:** Task, plan section, selected files.
- **Outputs:** `ChangeSet` with diffs and rationale.
- **Model requirements:** Coding tier; tool calling only if verified, else schema-based edit blocks.
- **Tools and permissions:** Read and write inside workspace.
- **Dependencies:** Planning agent, filesystem service.
- **Execution lifecycle:** Inspect, propose, apply, record diff.
- **Failure handling:** Reject edits whose base content changed; re-read and retry.
- **Validation rules:** Paths valid; edits apply cleanly; no secrets introduced.
