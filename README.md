# DevFlow-AI
pretending to make the work flow of developing the software and making the things more automated by using the orchestrator of the agent to make the development lifecycle automated by using prompts.
# DevFlowAI

A local-first, multi-agent AI software engineering platform powered by Ollama.

## Vision

DevFlowAI aims to transform natural-language software requirements into working software through autonomous planning, architecture design, code generation, testing, debugging, and documentation.

## Core Principles

- Local-first AI inference through Ollama.
- Nine specialized AI agents.
- Centralized agent orchestration.
- Resource-aware model execution.
- Controlled filesystem and terminal operations.
- MCP tool integrations.
- Human-in-the-loop approvals.
- Secure and maintainable software architecture.

## Project Status

Initialization stage. Technical knowledge base prepared. Application implementation has not started.

## Development

The project is currently being initialized. See the `docs/` directory for technical architecture and development documentation.

## What it does

Describe software in plain language. DevFlowAI analyses the requirement, designs a plan **for your approval**, writes the code, runs tests (each command needs your approval), debugs failures, reviews the result and writes documentation.

All AI inference runs on your own machine through [Ollama](https://ollama.com); there are no cloud AI calls.

> **Status note:** First vertical slice is now in the repository. Tested with a simulated Ollama; not yet verified with a live model. MCP integration is not implemented yet.

## Quick start

Requires Node.js 22.13+ and Ollama with at least one pulled model.

```bash
npm run setup
npm test
npm run dev        # open the printed link
```

Full walkthrough: [docs/development/GITHUB_AND_OLLAMA_GUIDE.md](docs/development/GITHUB_AND_OLLAMA_GUIDE.md).

## Safety

Local-only API with a session token; files confined to a per-project workspace; commands run without a shell and only after approval. There is **no sandbox yet**: an approved command can do anything your user account can. See [security requirements](docs/quality/SECURITY_REQUIREMENTS.md).

## Documentation

[Status](docs/project/PROJECT_STATUS.md) · [Roadmap](docs/project/PROJECT_ROADMAP.md) · [Architecture](docs/architecture/SYSTEM_ARCHITECTURE.md) · [API](docs/architecture/API_REFERENCE.md) · [Decisions](docs/PROJECT_DECISIONS.md) · [Stack](docs/project/TECH_STACK.md)
