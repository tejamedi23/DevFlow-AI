# Tool Execution

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

Every tool has: name, input schema, risk class, timeout, output limit.

```mermaid
flowchart LR
 R[Request] --> S{Schema valid?} -->|no| X[Reject]
 S -->|yes| P{Policy} -->|deny| X
 P -->|ask| A{User approves?} -->|no| X
 P -->|allow| E[Execute]
 A -->|yes| E
 E --> L[Redact, truncate, audit]
```

| Risk class | Examples | Default |
|---|---|---|
| read | list, read workspace file | allow |
| write | create or edit in workspace after plan approval | allow, diff recorded |
| execute | tests, build, any command | ask, unless user allowlisted |
| destructive | delete, overwrite uncommitted work, history rewrite | always ask |
| external | network, remote MCP, package install | always ask |
