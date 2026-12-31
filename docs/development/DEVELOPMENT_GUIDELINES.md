# Development Guidelines

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

- Inspect before changing; make small, verifiable steps.
- Strict typing; validate at every boundary.
- One system per concern; no duplicate queues, stores or clients.
- No UI without a working backend; no production mock data.
- Verify library versions and APIs before adding dependencies.
- A change is done when tests, type check, lint and build pass and behaviour is checked.
- Update [status](../project/PROJECT_STATUS.md) and [decisions](../PROJECT_DECISIONS.md) with significant work.
