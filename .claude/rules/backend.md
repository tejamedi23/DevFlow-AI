---
paths:
  - "backend/**"
  - "shared/**"
---

# Backend
- Validate every input at the boundary; share schemas through `shared/`.
- Bind to loopback. Files, commands and MCP go through the tool gateway only.
- Persist state before side effects.
- Details: `docs/architecture/SYSTEM_ARCHITECTURE.md`
