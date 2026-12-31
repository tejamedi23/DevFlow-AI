# Data Flow

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

```mermaid
sequenceDiagram
 actor U as User
 participant O as Orchestrator
 participant A as Agents
 participant G as Tool gateway
 U->>O: Requirement
 O->>A: Analyse, then plan
 A-->>O: Plan
 O->>U: Approve architecture?
 U-->>O: Approved
 loop each ready task
  O->>A: Execute with scoped context
  A->>G: Tool request
  G->>U: Approval if policy requires
  G-->>A: Result
  A-->>O: Artifact
  O->>A: Test, debug, review
 end
 O-->>U: Final report
```

## Artifacts passed between steps
`RequirementSpec` -> `ArchitecturePlan` -> `TaskGraph` -> `ChangeSet` -> `TestReport` -> `ReviewReport` -> `FinalReport`. Each is schema-validated and stored with the producing agent, model and model digest.

## Context control
Local models have limited context. Send each agent only its task, the relevant plan section and selected files. Never forward whole chat histories between agents.
