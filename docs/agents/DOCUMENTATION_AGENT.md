# Documentation Agent

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

Shared lifecycle, retry and permission rules are in [AGENT_OVERVIEW.md](AGENT_OVERVIEW.md). Only specifics are listed here.

- **Purpose:** Keep docs consistent with the code.
- **Responsibilities:** Update README, API notes, status and decisions.
- **Inputs:** Final diffs, reports, existing docs.
- **Outputs:** Documentation `ChangeSet`.
- **Model requirements:** Light tier.
- **Tools and permissions:** Write documentation paths only.
- **Dependencies:** Review agent.
- **Execution lifecycle:** Compare, update, validate links.
- **Failure handling:** A documentation failure is reported but does not revert code.
- **Validation rules:** No feature described as working without test evidence.
