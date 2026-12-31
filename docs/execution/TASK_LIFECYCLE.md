# Task Lifecycle

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

```mermaid
stateDiagram-v2
 [*] --> pending
 pending --> ready: dependencies met
 ready --> running
 running --> awaiting_approval
 awaiting_approval --> running: approved
 awaiting_approval --> failed: denied
 running --> validating
 validating --> succeeded
 validating --> ready: retry left
 validating --> failed
 pending --> blocked: dependency failed
 ready --> cancelled
 running --> cancelled
 running --> interrupted: crash
 interrupted --> ready: reconciled
```

Run phases: analysis -> planning -> **user approval** -> distribution -> coding -> testing -> debugging -> review -> documentation -> report. State is persisted before side effects. Reconciliation checks which side effects already happened before retrying.
