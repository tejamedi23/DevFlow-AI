---
paths:
  - "backend/**/tools/**"
  - "backend/**/approval/**"
  - "backend/**/api/**"
---

# Security
- Deny by default. Resolve real paths before workspace checks.
- Argument arrays, not shell strings; timeouts and output limits.
- Never log or prompt secrets. An allowlist is not a sandbox.
- Details: `docs/quality/SECURITY_REQUIREMENTS.md`
