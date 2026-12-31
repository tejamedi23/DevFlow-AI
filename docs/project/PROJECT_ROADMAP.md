# Roadmap

> **Status:** Plan with progress notes per milestone. No milestone is accepted as complete until verified on the target machine.
> **Last reviewed:** 2026-12-10

```mermaid
flowchart LR
 M1-->M2-->M3-->M4-->M5-->M6-->M8
 M5-->M7-->M8-->M9-->M10
```
Two points differ from a naive reading of the milestone list: baseline security ships **in M5**, not M9, and approvals work through CLI/API before the UI arrives in M8.

## M1: Repository stabilization and architecture
- **Status:** Mostly built: skeleton, type check, tests, rules. CI missing.
- **Objective:** Approved stack and clean skeleton
- **Deliverables:** `frontend/`, `backend/`, `shared/`, lint, type-check, test runner, `CLAUDE.md`, `.claude/rules/`
- **Depends on:** Review of this knowledge base
- **Acceptance:** Fresh clone installs, type-checks and runs an empty test suite
- **Tests:** Smoke test

## M2: Ollama AI engine
- **Status:** Built and tested against a fake server; **not yet tested with live Ollama**.
- **Objective:** Reliable local inference
- **Deliverables:** Provider interface, client, discovery, capability probe, streaming, schema output, model scheduler, resource monitor
- **Depends on:** M1
- **Acceptance:** Cloud models rejected; invalid output rejected; Ollama-down gives a clear error
- **Tests:** Unit tests with a fake server; live tests on target machine

## M3: Agent framework
- **Status:** Built for 7 model agents; orchestrator is code; MCP agent not built.
- **Objective:** One contract for all agents
- **Deliverables:** Agent base, schemas, registry, tool permission layer; Requirement and Planning agents
- **Depends on:** M2
- **Acceptance:** A requirement becomes a schema-valid plan
- **Tests:** Contract tests per agent; golden requirements

## M4: Orchestrator and task management
- **Status:** Partly built: durable state, approvals, recovery by marking failed. No resume, no cross-run queue.
- **Objective:** Durable task execution
- **Deliverables:** SQLite store, queue, state machine, approvals via CLI/API
- **Depends on:** M3
- **Acceptance:** Plan runs in dependency order; restart loses no state
- **Tests:** Integration and recovery tests

## M5: Code generation and local execution
- **Status:** Built: coding agent, filesystem service, terminal runner, baseline security. No sandbox.
- **Objective:** Safe real changes
- **Deliverables:** Coding agent, filesystem service, terminal runner, **baseline security controls**
- **Depends on:** M4
- **Acceptance:** Edits confined to workspace; commands need policy approval; diffs shown
- **Tests:** Security tests for traversal, symlinks, injection, timeouts

## M6: Testing and debugging automation
- **Status:** Built: tests, debug loop, review, documentation. Quality depends on the model.
- **Objective:** Closed fix loop
- **Deliverables:** Testing, Debugging, Review and Documentation agents; bounded retries
- **Depends on:** M5
- **Acceptance:** A seeded bug is found, fixed and re-tested; loop stops at the limit
- **Tests:** End-to-end fixtures

## M7: MCP integration
- **Status:** Not started.
- **Objective:** External tools
- **Deliverables:** MCP client, server config, discovery, MCP agent
- **Depends on:** M5 (permissions)
- **Acceptance:** An approved local server's tool runs and is audited
- **Tests:** Protocol tests against a test server

## M8: Frontend integration
- **Status:** Partly built: static UI over real APIs. No React, no diff viewer, no model pull.
- **Objective:** Full UI over real APIs
- **Deliverables:** Projects, plan approval, live task view, diffs, logs, model settings
- **Depends on:** M4 minimum; full scope after M6, M7
- **Acceptance:** Whole workflow possible from the UI with no mock data
- **Tests:** UI end-to-end tests

## M9: Security and performance
- **Status:** Partly built: path, command, token and CSP controls tested. No sandbox; no tuning on target hardware.
- **Objective:** Hardening
- **Deliverables:** Sandbox for execution, threat review, memory tuning
- **Depends on:** M5 to M8
- **Acceptance:** No open high-severity findings; no out-of-memory in reference run
- **Tests:** Adversarial and load tests

## M10: End-to-end validation and release
- **Status:** Not started.
- **Objective:** Release candidate
- **Deliverables:** Setup guide, packaged app, known-issues list
- **Depends on:** M9
- **Acceptance:** Reference projects built from requirement to passing tests on target hardware
- **Tests:** Full suite plus clean-machine install
