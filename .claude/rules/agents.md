---
paths:
  - "backend/**/agents/**"
---

# Agents
- Follow the common contract in `docs/agents/AGENT_OVERVIEW.md`.
- Schema-validate outputs; bounded retries; no model names in agent code.
- Agents cannot change their own permissions or approve actions.
