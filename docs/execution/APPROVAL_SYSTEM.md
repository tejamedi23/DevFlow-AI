# Approval System

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

## Needs approval
Architecture plan, commands not allowlisted, destructive actions, network access, package installs, model pulls, enabling MCP servers.

## Rules
- Show the exact action: command and directory, or diff.
- Bind approval to a hash of the action; any change needs a new approval.
- No approval by default or by timeout.
- Agents and tool output cannot create, grant or widen approvals.
- Standing allowlist entries are user-created, per project and revocable.
- Log every decision.
