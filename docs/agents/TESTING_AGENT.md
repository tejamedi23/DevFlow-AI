# Testing and QA Agent

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

Shared lifecycle, retry and permission rules are in [AGENT_OVERVIEW.md](AGENT_OVERVIEW.md). Only specifics are listed here.

- **Purpose:** Verify behaviour with executed tests.
- **Responsibilities:** Write tests from acceptance criteria; run tests, type check, lint, build.
- **Inputs:** `ChangeSet`, acceptance criteria.
- **Outputs:** `TestReport`: commands, exit codes, output excerpts.
- **Model requirements:** Coding tier.
- **Tools and permissions:** Write test files; run allowlisted commands via gateway.
- **Dependencies:** Coding agent, terminal runner.
- **Execution lifecycle:** Write, approve, run, report.
- **Failure handling:** Distinguish test failure from environment failure.
- **Validation rules:** Results come from exit codes; deleting or skipping tests to pass requires approval.
