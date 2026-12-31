// Contracts shared by the backend and documented for the UI. One schema is used both
// to constrain Ollama output (`format`) and to validate what comes back.
export type Tier = 'light' | 'coding' | 'reasoning';
export const TIERS: Tier[] = ['light', 'coding', 'reasoning'];

export type Schema = {
  type?: 'object' | 'array' | 'string' | 'number' | 'integer' | 'boolean';
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  enum?: string[];
  minItems?: number;
  maxItems?: number;
  minLength?: number;
  additionalProperties?: boolean;
};

const str: Schema = { type: 'string', minLength: 1 };
const strList: Schema = { type: 'array', items: { type: 'string' } };

export interface RequirementSpec {
  summary: string;
  requirements: { id: string; text: string; acceptance: string[] }[];
  assumptions: string[];
  openQuestions: string[];
}
export const requirementSpecSchema: Schema = {
  type: 'object',
  required: ['summary', 'requirements', 'assumptions', 'openQuestions'],
  properties: {
    summary: str,
    requirements: {
      type: 'array', minItems: 1,
      items: { type: 'object', required: ['id', 'text', 'acceptance'],
        properties: { id: str, text: str, acceptance: { type: 'array', minItems: 1, items: str } } },
    },
    assumptions: strList,
    openQuestions: strList,
  },
};

export interface PlanTask { id: string; title: string; description: string; files: string[]; dependsOn: string[] }
export interface ArchitecturePlan { architecture: string; tasks: PlanTask[]; testCommand: string[] }
export const planSchema: Schema = {
  type: 'object',
  required: ['architecture', 'tasks', 'testCommand'],
  properties: {
    architecture: str,
    tasks: {
      type: 'array', minItems: 1, maxItems: 12,
      items: { type: 'object', required: ['id', 'title', 'description', 'files', 'dependsOn'],
        properties: { id: str, title: str, description: str,
          files: { type: 'array', minItems: 1, items: str }, dependsOn: strList } },
    },
    testCommand: { type: 'array', minItems: 1, items: str },
  },
};

export interface ChangeSet { notes: string; files: { path: string; content: string }[] }
export const changeSetSchema: Schema = {
  type: 'object',
  required: ['notes', 'files'],
  properties: {
    notes: { type: 'string' },
    files: { type: 'array', minItems: 1, maxItems: 20,
      items: { type: 'object', required: ['path', 'content'], properties: { path: str, content: { type: 'string' } } } },
  },
};

export interface DebugResult extends ChangeSet { diagnosis: string }
export const debugSchema: Schema = {
  type: 'object',
  required: ['diagnosis', 'notes', 'files'],
  properties: { diagnosis: str, ...changeSetSchema.properties },
};

export interface ReviewReport {
  verdict: 'approve' | 'changes_requested';
  findings: { severity: 'low' | 'medium' | 'high'; file: string; message: string }[];
}
export const reviewSchema: Schema = {
  type: 'object',
  required: ['verdict', 'findings'],
  properties: {
    verdict: { type: 'string', enum: ['approve', 'changes_requested'] },
    findings: { type: 'array', items: { type: 'object', required: ['severity', 'file', 'message'],
      properties: { severity: { type: 'string', enum: ['low', 'medium', 'high'] }, file: str, message: str } } },
  },
};

export type RunState =
  | 'created' | 'analysing' | 'planning' | 'awaiting_plan_approval' | 'executing' | 'testing'
  | 'debugging' | 'reviewing' | 'documenting' | 'completed' | 'failed' | 'rejected' | 'cancelled';
export const TERMINAL: RunState[] = ['completed', 'failed', 'rejected', 'cancelled'];
