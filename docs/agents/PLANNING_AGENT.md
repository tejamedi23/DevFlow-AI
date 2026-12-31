# Architecture and Planning Agent

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

Shared lifecycle, retry and permission rules are in [AGENT_OVERVIEW.md](AGENT_OVERVIEW.md). Only specifics are listed here.

- **Purpose:** Design the solution and split it into tasks.
- **Responsibilities:** Choose structure, define interfaces, build the task graph, list risks.
- **Inputs:** `RequirementSpec`, repository inventory.
- **Outputs:** `ArchitecturePlan`, `TaskGraph`.
- **Model requirements:** Reasoning tier with schema output.
- **Tools and permissions:** Read workspace; write planning docs.
- **Dependencies:** Requirement agent.
- **Execution lifecycle:** Inventory, design, decompose, submit for approval.
- **Failure handling:** Rejected plans return with user comments.
- **Validation rules:** Graph is acyclic; each requirement maps to a task; user approval required.
