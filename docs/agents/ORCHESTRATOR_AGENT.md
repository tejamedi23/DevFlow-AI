# Orchestrator Agent

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

Shared lifecycle, retry and permission rules are in [AGENT_OVERVIEW.md](AGENT_OVERVIEW.md). Only specifics are listed here.

- **Purpose:** Control assignment, order, validation and recovery.
- **Responsibilities:** Schedule ready tasks, enforce retry limits, route failures, build the final report.
- **Inputs:** Approved `TaskGraph`, task results.
- **Outputs:** State transitions, assignments, `FinalReport`.
- **Model requirements:** Scheduling is deterministic code. A light model is used only to classify failures or summarise.
- **Tools and permissions:** No file or command access.
- **Dependencies:** Store, queue, all agents.
- **Execution lifecycle:** Load run, dispatch, evaluate, advance until terminal.
- **Failure handling:** Block dependants of a failed task; on restart, reconcile interrupted tasks before dispatching.
- **Validation rules:** Only legal state transitions; completion needs passing evidence.
