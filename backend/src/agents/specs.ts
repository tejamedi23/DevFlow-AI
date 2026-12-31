import { changeSetSchema, debugSchema, planSchema, requirementSpecSchema, reviewSchema, type Schema, type Tier } from '../../../shared/contracts.js';

export type AgentId = 'requirement' | 'planning' | 'orchestrator' | 'coding' | 'testing' | 'debugging' | 'review' | 'documentation' | 'mcp';

export interface AgentSpec {
  id: AgentId; label: string; tier: Tier | null; artifactType: string | null; schema?: Schema;
  system: string; permissions: string[]; implemented: boolean; note?: string;
}

const COMMON = ' Respond with a single JSON object that matches the required schema and nothing else. Use only relative file paths with forward slashes. Never include secrets, credentials or absolute paths.';

export const AGENTS: Record<AgentId, AgentSpec> = {
  requirement: {
    id: 'requirement', label: 'Requirement Analysis Agent', tier: 'reasoning', artifactType: 'RequirementSpec', schema: requirementSpecSchema,
    permissions: ['read'], implemented: true,
    system: 'You are a requirements analyst. Turn the request into a precise, testable specification: numbered requirements (ids R1, R2, ...), each with concrete acceptance criteria. List assumptions you made and genuinely blocking open questions. Keep the scope small and realistic.' + COMMON,
  },
  planning: {
    id: 'planning', label: 'Architecture and Planning Agent', tier: 'reasoning', artifactType: 'ArchitecturePlan', schema: planSchema,
    permissions: ['read'], implemented: true,
    system: 'You are a software architect. Design the simplest solution that satisfies the specification, using only the language standard library unless a dependency is essential. Split the work into at most 12 small tasks (ids T1, T2, ...) with the files each task creates, and dependsOn ids. testCommand is the argv array that runs the project tests from the project root, for example ["node","--test"] or ["python3","-m","unittest"]; it must not install anything or use a shell.' + COMMON,
  },
  orchestrator: {
    id: 'orchestrator', label: 'Orchestrator Agent', tier: null, artifactType: 'FinalReport',
    permissions: [], implemented: true,
    system: '', note: 'Deterministic code (decision D-P04): scheduling, retries, approvals and the final report are not model-generated.',
  },
  coding: {
    id: 'coding', label: 'Coding Agent', tier: 'coding', artifactType: 'ChangeSet', schema: changeSetSchema,
    permissions: ['read', 'write'], implemented: true,
    system: 'You are a senior software engineer. Implement exactly the assigned task. Return complete file contents (not diffs) for every file you create or change. Keep code simple, correct and consistent with the architecture and the files that already exist.' + COMMON,
  },
  testing: {
    id: 'testing', label: 'Testing and QA Agent', tier: 'coding', artifactType: 'TestChangeSet', schema: changeSetSchema,
    permissions: ['read', 'write-tests', 'run-command (approval)'], implemented: true,
    system: 'You are a QA engineer. Write automated tests that verify the acceptance criteria against the existing code, runnable with the given test command. Only create test files (paths containing "test" or "spec"). Do not modify source files.' + COMMON,
  },
  debugging: {
    id: 'debugging', label: 'Debugging Agent', tier: 'reasoning', artifactType: 'DebugResult', schema: debugSchema,
    permissions: ['read', 'write', 'run-command (approval)'], implemented: true,
    system: 'You are a debugger. Using the failing test output and the code, find the root cause and fix it. Prefer fixing source code over changing tests; never weaken or delete a test just to make it pass. Return complete contents of every file you change, and a one-paragraph diagnosis.' + COMMON,
  },
  review: {
    id: 'review', label: 'Code Review and Optimization Agent', tier: 'reasoning', artifactType: 'ReviewReport', schema: reviewSchema,
    permissions: ['read'], implemented: true,
    system: 'You are a strict code reviewer. Review the supplied files for bugs, security problems, missing error handling, duplication and unnecessary complexity. Only cite files that exist in the input. Use verdict "changes_requested" only for real defects.' + COMMON,
  },
  documentation: {
    id: 'documentation', label: 'Documentation Agent', tier: 'light', artifactType: 'DocChangeSet', schema: changeSetSchema,
    permissions: ['read', 'write-docs'], implemented: true,
    system: 'You are a technical writer. Write a README.md for the project describing what it does, how to run it and how to run its tests, based only on the files provided. Do not claim features that are not in the code. Only write README.md or Markdown files under docs/.' + COMMON,
  },
  mcp: {
    id: 'mcp', label: 'MCP and Tool Integration Agent', tier: 'light', artifactType: null,
    permissions: ['mcp-call (approval)'], implemented: false, system: '',
    note: 'Not implemented. Planned for milestone M7; see docs/integrations/MCP_ARCHITECTURE.md.',
  },
};
