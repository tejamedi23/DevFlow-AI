# Debugging Agent

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

Shared lifecycle, retry and permission rules are in [AGENT_OVERVIEW.md](AGENT_OVERVIEW.md). Only specifics are listed here.

- **Purpose:** Find and fix root causes of failures.
- **Responsibilities:** Reproduce, localise, patch, request re-test.
- **Inputs:** Failed `TestReport`, relevant code, previous attempts.
- **Outputs:** Diagnosis and `ChangeSet`.
- **Model requirements:** Reasoning tier with coding ability.
- **Tools and permissions:** Read and write workspace; commands via policy.
- **Dependencies:** Testing agent.
- **Execution lifecycle:** Reproduce, hypothesise, patch, re-test.
- **Failure handling:** Stop after 3 fix cycles (proposed default) and escalate to the user.
- **Validation rules:** Fix counts only when the failing test now passes and others still do.
