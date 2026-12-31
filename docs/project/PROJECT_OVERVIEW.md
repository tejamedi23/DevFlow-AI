# Project Overview

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

## What it is
DevFlowAI is a local-first, multi-agent AI software engineering platform. It turns software requirements into working, tested, documented software. Its workflow is inspired by agentic tools such as Meta's Muse Code.

## Why it exists
To run agentic development on the user's own machine: source code and prompts stay local, no cloud inference is used, and risky actions stay under human control.

## Objectives
1. Take a natural-language requirement through to verified code.
2. Run all core AI inference on local Ollama models.
3. Work within 16 GB RAM and an NVIDIA RTX 2050.
4. Keep every action reviewable, approvable and logged.

## Target users
Assumption (not yet confirmed): individual developers and students on consumer hardware, single user, single machine.

## Core capabilities
Requirement analysis, architecture planning, task orchestration, code generation with real file edits, controlled command execution, testing, debugging, review, documentation, MCP tools.

## Scope
**In:** the software development engine above.
**Out for now:** image, voice and segmentation features (separate extensions), multi-user hosting, cloud inference, automatic deployment to production.

Requirements are listed in [PROJECT_REQUIREMENTS.md](PROJECT_REQUIREMENTS.md).
