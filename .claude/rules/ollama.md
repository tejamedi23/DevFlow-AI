---
paths:
  - "backend/**/ai/**"
---

# Ollama
- Native API on loopback; set `num_ctx` explicitly.
- Check `/api/show` capabilities before using tools or vision.
- Reject cloud models. Never pull or delete a model without approval.
- Details: `docs/ai-engine/OLLAMA_ARCHITECTURE.md`
