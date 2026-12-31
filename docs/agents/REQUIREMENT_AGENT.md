# Requirement Analysis Agent

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

Shared lifecycle, retry and permission rules are in [AGENT_OVERVIEW.md](AGENT_OVERVIEW.md). Only specifics are listed here.

- **Purpose:** Turn a request into a testable specification.
- **Responsibilities:** Extract features, constraints, acceptance criteria; surface ambiguity.
- **Inputs:** User text, existing project summary.
- **Outputs:** `RequirementSpec`: requirements with IDs, acceptance criteria, assumptions, open questions.
- **Model requirements:** Reasoning tier with schema output.
- **Tools and permissions:** Read-only workspace.
- **Dependencies:** AI engine, store.
- **Execution lifecycle:** Draft, ask blocking questions, finalise.
- **Failure handling:** Pause for the user instead of guessing on blocking ambiguity.
- **Validation rules:** Every requirement has an ID and at least one acceptance criterion.
