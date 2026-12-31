# Code Review and Optimization Agent

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

Shared lifecycle, retry and permission rules are in [AGENT_OVERVIEW.md](AGENT_OVERVIEW.md). Only specifics are listed here.

- **Purpose:** Judge quality and security before acceptance.
- **Responsibilities:** Review diffs for bugs, security, duplication, performance.
- **Inputs:** Diffs, plan, `TestReport`.
- **Outputs:** `ReviewReport` with severity and location.
- **Model requirements:** Reasoning tier.
- **Tools and permissions:** Read-only; fixes go back to Coding.
- **Dependencies:** Testing agent.
- **Execution lifecycle:** Review, classify, return.
- **Failure handling:** One rework round for blocking findings, then escalate.
- **Validation rules:** Each finding cites an existing file and line.
