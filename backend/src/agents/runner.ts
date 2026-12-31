import type { ModelService } from '../ai/models.js';
import type { ChatMessage } from '../ai/ollama.js';
import type { Store } from '../store/db.js';
import type { Bus } from '../approval/service.js';
import type { AgentSpec } from './specs.js';
import { DevFlowError, asMessage } from '../util/errors.js';
import { parseJson, validate } from '../util/schema.js';
import { validateRelPath } from '../tools/paths.js';
import { classifyCommand } from '../tools/policy.js';
import type { ArchitecturePlan, ChangeSet, RequirementSpec } from '../../../shared/contracts.js';

export interface AgentDeps { ai: ModelService; store: Store; bus: Bus }
export const MAX_ATTEMPTS = 3;

/** Calls the model, then validates schema and semantics in code. Invalid output is sent back for repair, never trusted. */
export async function runAgent<T>(d: AgentDeps, spec: AgentSpec, ctx: { runId: string; taskId: string }, userPrompt: string,
  check?: (v: T) => string[]): Promise<{ value: T; attempts: number }> {
  if (!spec.tier || !spec.schema) throw new DevFlowError('NOT_MODEL_AGENT', `${spec.label} does not use a model`, false, 500);
  const messages: ChatMessage[] = [{ role: 'system', content: spec.system }, { role: 'user', content: userPrompt }];
  let lastErrors: string[] = [];
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    d.bus.emitRun(ctx.runId, 'agent_call', { agent: spec.id, attempt });
    const gen = await d.ai.generate(spec.tier, messages, spec.schema, (t) => d.bus.emitRun(ctx.runId, 'token', { agent: spec.id, t }));
    let errors: string[] = [], value: unknown;
    try {
      value = parseJson(gen.text);
      errors = validate(spec.schema, value);
      if (errors.length === 0 && check) errors = check(value as T);
    } catch (e) { errors = [`not valid JSON: ${asMessage(e)}`]; }
    if (errors.length === 0) {
      d.store.addArtifact(ctx.runId, ctx.taskId, spec.artifactType ?? spec.id, value, gen.model, gen.digest);
      return { value: value as T, attempts: attempt };
    }
    lastErrors = errors;
    d.bus.emitRun(ctx.runId, 'agent_invalid_output', { agent: spec.id, attempt, errors: errors.slice(0, 5) });
    messages.push({ role: 'assistant', content: gen.text.slice(0, 4000) }, { role: 'user', content: `Your output was rejected:\n- ${errors.slice(0, 8).join('\n- ')}\nReturn the corrected JSON object only.` });
  }
  throw new DevFlowError('AGENT_INVALID_OUTPUT', `${spec.label} could not produce valid output after ${MAX_ATTEMPTS} attempts: ${lastErrors.slice(0, 3).join('; ')}`, false, 502);
}

// ---- semantic checks ----
export const checkRequirements = (v: RequirementSpec): string[] => {
  const ids = v.requirements.map((r) => r.id);
  return new Set(ids).size === ids.length ? [] : ['requirement ids must be unique'];
};

export function checkPlan(v: ArchitecturePlan): string[] {
  const errs: string[] = [], ids = new Set(v.tasks.map((t) => t.id));
  if (ids.size !== v.tasks.length) errs.push('task ids must be unique');
  for (const t of v.tasks) {
    for (const dep of t.dependsOn) if (!ids.has(dep)) errs.push(`task ${t.id} depends on unknown task ${dep}`);
    for (const f of t.files) { try { validateRelPath(f); } catch (e) { errs.push(asMessage(e)); } }
  }
  if (errs.length === 0) { try { topoOrder(v.tasks); } catch (e) { errs.push(asMessage(e)); } }
  const c = classifyCommand(v.testCommand);
  if (c.risk !== 'execute') errs.push(`testCommand is not allowed: ${c.reason}`);
  return errs;
}

export function checkChangeSet(filter?: (p: string) => boolean, what = 'file'): (v: ChangeSet) => string[] {
  return (v) => {
    const errs: string[] = [], seen = new Set<string>();
    for (const f of v.files) {
      try { const p = validateRelPath(f.path); if (seen.has(p)) errs.push(`duplicate path ${p}`); seen.add(p); if (filter && !filter(p)) errs.push(`${p}: not an allowed ${what} path`); }
      catch (e) { errs.push(asMessage(e)); }
    }
    return errs;
  };
}
export const isTestPath = (p: string) => /(^|\/)(tests?|__tests__)\//i.test(p) || /(test|spec)/i.test(p.split('/').pop() ?? '');
export const isDocPath = (p: string) => p === 'README.md' || (p.startsWith('docs/') && p.endsWith('.md'));

export function topoOrder<T extends { id: string; dependsOn: string[] }>(tasks: T[]): T[] {
  const out: T[] = [], done = new Set<string>(), left = [...tasks];
  while (left.length) {
    const i = left.findIndex((t) => t.dependsOn.every((d) => done.has(d)));
    if (i < 0) throw new DevFlowError('PLAN_CYCLE', 'Task dependencies contain a cycle', false, 400);
    const [t] = left.splice(i, 1); out.push(t!); done.add(t!.id);
  }
  return out;
}
