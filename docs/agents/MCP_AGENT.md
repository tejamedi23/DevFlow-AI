# MCP and Tool Integration Agent

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

Shared lifecycle, retry and permission rules are in [AGENT_OVERVIEW.md](AGENT_OVERVIEW.md). Only specifics are listed here.

- **Purpose:** Select and use external tools.
- **Responsibilities:** Match a need to a discovered tool, build arguments, summarise results.
- **Inputs:** Tool request, approved tool catalogue.
- **Outputs:** Validated call and result artifact.
- **Model requirements:** Light tier with verified tool or schema support.
- **Tools and permissions:** MCP calls through the gateway; cannot add servers or grant permissions.
- **Dependencies:** [MCP architecture](../integrations/MCP_ARCHITECTURE.md).
- **Execution lifecycle:** Discover, select, validate, approve, call.
- **Failure handling:** Server errors are returned; no automatic retry of non-idempotent calls.
- **Validation rules:** Arguments match the tool's input schema; results are treated as untrusted data.
