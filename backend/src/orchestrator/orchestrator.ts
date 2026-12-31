import type { Store, RunRow, ProjectRow } from '../store/db.js';
import type { ModelService } from '../ai/models.js';
import type { ToolGateway, CommandResult } from '../tools/gateway.js';
import type { ApprovalService, Bus } from '../approval/service.js';
import type { Config } from '../config.js';
import { AGENTS, type AgentId } from '../agents/specs.js';
import { runAgent, checkChangeSet, checkPlan, checkRequirements, isDocPath, isTestPath, topoOrder } from '../agents/runner.js';
import { DevFlowError, asMessage } from '../util/errors.js';
import { TERMINAL, type ArchitecturePlan, type ChangeSet, type DebugResult, type RequirementSpec, type ReviewReport, type RunState } from '../../../shared/contracts.js';

export interface Deps { store: Store; ai: ModelService; gateway: ToolGateway; approvals: ApprovalService; bus: Bus; cfg: Config }
class Cancelled extends Error {}
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) + '\n…[truncated]' : s);

/** Deterministic pipeline controller (decision D-P04): models propose, this code decides. */
export class Orchestrator {
  constructor(private d: Deps) {}

  /** Runs that were mid-flight when the process stopped cannot be resumed safely; mark them failed and deny stale approvals. */
  recover(): number {
    const active = this.d.store.activeRuns();
    for (const r of active) { this.d.store.setRunState(r.id, 'failed', 'Interrupted by a server restart'); this.d.store.audit(r.id, 'recovered', { reason: 'restart' }); }
    this.d.store.expirePendingApprovals();
    return active.length;
  }

  startRun(projectId: string, requirement: string): RunRow {
    const run = this.d.store.createRun(projectId, requirement);
    this.d.bus.emitRun(run.id, 'run_created', {});
    void this.guard(run.id, () => this.analyseAndPlan(run.id));
    return run;
  }

  decidePlan(runId: string, approve: boolean, comment?: string): RunRow {
    const run = this.mustRun(runId);
    if (run.state !== 'awaiting_plan_approval') throw new DevFlowError('BAD_STATE', `Run is "${run.state}", not awaiting plan approval`, false, 409);
    this.d.bus.emitRun(runId, 'plan_decision', { approve, comment: comment ?? null });
    if (approve) { this.d.store.setPlanApproved(runId, true); void this.guard(runId, () => this.execute(runId)); }
    else if (comment?.trim()) void this.guard(runId, () => this.analyseAndPlan(runId, comment.trim()));
    else this.setState(runId, 'rejected');
    return this.mustRun(runId);
  }

  cancel(runId: string): RunRow {
    const run = this.mustRun(runId);
    if (TERMINAL.includes(run.state)) throw new DevFlowError('BAD_STATE', `Run already ${run.state}`, false, 409);
    this.d.store.setRunState(runId, 'cancelled', 'Cancelled by user');
    this.d.bus.emitRun(runId, 'state', { state: 'cancelled' });
    this.d.approvals.denyAllForRun(runId);
    return this.mustRun(runId);
  }

  // ---- internals ----
  private mustRun(id: string): RunRow { const r = this.d.store.getRun(id); if (!r) throw new DevFlowError('NOT_FOUND', 'Run not found', false, 404); return r; }
  private project(run: RunRow): ProjectRow { const p = this.d.store.getProject(run.project_id); if (!p) throw new DevFlowError('NOT_FOUND', 'Project not found', false, 404); return p; }
  private setState(runId: string, s: RunState) { this.d.store.setRunState(runId, s); this.d.bus.emitRun(runId, 'state', { state: s }); }
  private alive(runId: string) { if (this.mustRun(runId).state === 'cancelled') throw new Cancelled(); }

  private async guard(runId: string, fn: () => Promise<void>) {
    try { await fn(); } catch (e) {
      if (e instanceof Cancelled) return;
      const run = this.d.store.getRun(runId);
      if (run && run.state === 'cancelled') return;
      const msg = asMessage(e);
      this.d.store.setRunState(runId, 'failed', msg);
      this.d.bus.emitRun(runId, 'run_failed', { error: msg });
    }
  }

  private async agent<T>(runId: string, key: string, id: AgentId, title: string, prompt: string, check?: (v: T) => string[]): Promise<T> {
    this.alive(runId);
    const spec = AGENTS[id];
    const task = this.d.store.createTask(runId, key, id, title);
    this.d.bus.emitRun(runId, 'task_started', { key, agent: id, title });
    try {
      const { value, attempts } = await runAgent<T>(this.d, spec, { runId, taskId: task.id }, prompt, check);
      this.d.store.finishTask(task.id, 'succeeded', attempts);
      this.d.bus.emitRun(runId, 'task_finished', { key, state: 'succeeded', attempts });
      return value;
    } catch (e) {
      this.d.store.finishTask(task.id, 'failed', 0, asMessage(e));
      this.d.bus.emitRun(runId, 'task_finished', { key, state: 'failed', error: asMessage(e) });
      throw e;
    }
  }

  private async analyseAndPlan(runId: string, feedback?: string) {
    const run = this.mustRun(runId), project = this.project(run);
    let spec = this.d.store.latestArtifact(runId, 'RequirementSpec');
    if (!spec) {
      this.setState(runId, 'analysing');
      await this.agent<RequirementSpec>(runId, 'analysis', 'requirement', 'Analyse requirements', `Request:\n${run.requirement}`, checkRequirements);
      spec = this.d.store.latestArtifact(runId, 'RequirementSpec');
    }
    this.setState(runId, 'planning');
    const files = this.d.gateway.listFiles(runId, project);
    const prev = this.d.store.latestArtifact(runId, 'ArchitecturePlan');
    const prompt = `Specification:\n${spec!.content}\n\nExisting workspace files: ${files.length ? files.join(', ') : '(empty)'}` +
      (feedback && prev ? `\n\nYour previous plan:\n${clip(prev.content, 6000)}\n\nThe user rejected it with this feedback — produce a revised plan:\n${feedback}` : '');
    await this.agent<ArchitecturePlan>(runId, feedback ? 'planning-revised' : 'planning', 'planning', 'Design architecture and tasks', prompt, checkPlan);
    this.setState(runId, 'awaiting_plan_approval');
  }

  private fileBlock(runId: string, project: ProjectRow, paths: string[], each = 6000): string {
    return paths.map((p) => { const c = this.d.gateway.readFile(runId, project, p, each); return c === null ? '' : `--- ${p} ---\n${c}`; }).filter(Boolean).join('\n\n');
  }
  private write(runId: string, project: ProjectRow, cs: ChangeSet, written: Map<string, string>) {
    for (const f of cs.files) { this.d.gateway.writeFile(runId, project, f.path, f.content, { planApproved: true }); written.set(f.path.replace(/\\/g, '/').replace(/^\.\//, ''), f.content); }
    this.d.bus.emitRun(runId, 'files_written', { paths: cs.files.map((f) => f.path) });
  }

  private async runTests(runId: string, project: ProjectRow, argv: string[], label: string): Promise<CommandResult> {
    this.alive(runId);
    const task = this.d.store.createTask(runId, label, 'testing', `Run tests: ${argv.join(' ')}`);
    this.d.bus.emitRun(runId, 'task_started', { key: label, agent: 'testing', title: `Run tests: ${argv.join(' ')}` });
    try {
      const res = await this.d.gateway.runCommand(runId, project, argv);
      this.d.store.addArtifact(runId, task.id, 'TestReport', { command: argv, exitCode: res.exitCode, timedOut: res.timedOut, output: clip(res.output, 8000) });
      this.d.store.finishTask(task.id, res.exitCode === 0 ? 'succeeded' : 'failed', 1, res.exitCode === 0 ? null : `exit ${res.exitCode}${res.timedOut ? ' (timed out)' : ''}`);
      this.d.bus.emitRun(runId, 'task_finished', { key: label, state: res.exitCode === 0 ? 'succeeded' : 'failed', exitCode: res.exitCode });
      return res;
    } catch (e) { this.d.store.finishTask(task.id, 'failed', 0, asMessage(e)); throw e; }
  }

  private async execute(runId: string) {
    const run = this.mustRun(runId), project = this.project(run);
    const spec = JSON.parse(this.d.store.latestArtifact(runId, 'RequirementSpec')!.content) as RequirementSpec;
    const plan = JSON.parse(this.d.store.latestArtifact(runId, 'ArchitecturePlan')!.content) as ArchitecturePlan;
    const written = new Map<string, string>();
    const specText = JSON.stringify(spec.requirements);

    this.setState(runId, 'executing');
    for (const t of topoOrder(plan.tasks)) {
      const existing = this.fileBlock(runId, project, [...new Set(plan.tasks.flatMap((x) => x.files))].filter((p) => written.has(p)));
      const cs = await this.agent<ChangeSet>(runId, `code-${t.id}`, 'coding', `${t.id}: ${t.title}`,
        `Requirements:\n${specText}\n\nArchitecture:\n${plan.architecture}\n\nAssigned task ${t.id}: ${t.title}\n${t.description}\nFiles to create or change: ${t.files.join(', ')}\n\nFiles already written by earlier tasks:\n${existing || '(none)'}`,
        checkChangeSet());
      this.write(runId, project, cs, written);
    }

    this.setState(runId, 'testing');
    const sources = this.fileBlock(runId, project, [...written.keys()]);
    const tests = await this.agent<ChangeSet>(runId, 'write-tests', 'testing', 'Write automated tests',
      `Acceptance criteria:\n${specText}\n\nTest command that will be used: ${plan.testCommand.join(' ')}\n\nSource files:\n${sources}`, checkChangeSet(isTestPath, 'test'));
    this.write(runId, project, tests, written);

    let res = await this.runTests(runId, project, plan.testCommand, 'tests-1');
    for (let cycle = 1; res.exitCode !== 0 && cycle <= this.d.cfg.maxFixCycles; cycle++) {
      this.setState(runId, 'debugging');
      const fix = await this.agent<DebugResult>(runId, `debug-${cycle}`, 'debugging', `Fix cycle ${cycle}`,
        `Requirements:\n${specText}\n\nTest command: ${plan.testCommand.join(' ')}\nFailing output (exit ${res.exitCode}${res.timedOut ? ', timed out' : ''}):\n${clip(res.output.slice(-6000), 6000)}\n\nCurrent files:\n${this.fileBlock(runId, project, [...written.keys()])}`,
        checkChangeSet());
      this.write(runId, project, fix, written);
      this.setState(runId, 'testing');
      res = await this.runTests(runId, project, plan.testCommand, `tests-${cycle + 1}`);
    }
    if (res.exitCode !== 0) {
      this.finalReport(runId, plan, written, res, null, null);
      this.d.store.setRunState(runId, 'failed', `Tests still failing after ${this.d.cfg.maxFixCycles} fix cycle(s)`);
      this.d.bus.emitRun(runId, 'run_failed', { error: 'tests failing' });
      return;
    }

    this.setState(runId, 'reviewing');
    const review = await this.agent<ReviewReport>(runId, 'review', 'review', 'Review code',
      `Requirements:\n${specText}\n\nTests passed with: ${plan.testCommand.join(' ')}\n\nFiles:\n${clip(this.fileBlock(runId, project, [...written.keys()], 4000), 24000)}`,
      (v) => v.findings.filter((f) => !written.has(f.file.replace(/\\/g, '/'))).map((f) => `finding cites unknown file ${f.file}`));

    this.setState(runId, 'documenting');
    const docs = await this.agent<ChangeSet>(runId, 'docs', 'documentation', 'Write documentation',
      `Requirements summary: ${spec.summary}\nRun tests with: ${plan.testCommand.join(' ')}\n\nFiles:\n${clip(this.fileBlock(runId, project, [...written.keys()], 3000), 16000)}`, checkChangeSet(isDocPath, 'documentation'));
    this.write(runId, project, docs, written);

    this.finalReport(runId, plan, written, res, review, docs);
    this.setState(runId, 'completed');
    this.d.bus.emitRun(runId, 'run_completed', {});
  }

  /** The final report is assembled from recorded facts (exit codes, files, findings), never from model claims. */
  private finalReport(runId: string, plan: ArchitecturePlan, written: Map<string, string>, tests: CommandResult, review: ReviewReport | null, _docs: ChangeSet | null) {
    const sev = (s: string) => review?.findings.filter((f) => f.severity === s).length ?? 0;
    const tasks = this.d.store.listTasks(runId);
    const md = [
      '# Final report', '',
      `- Tests: \`${plan.testCommand.join(' ')}\` → exit ${tests.exitCode}${tests.timedOut ? ' (timed out)' : ''} — ${tests.exitCode === 0 ? 'passing' : 'FAILING'}`,
      `- Note: tests were written by the Testing agent; passing tests do not prove the requirements are met.`,
      `- Fix cycles used: ${tasks.filter((t) => t.key.startsWith('debug-')).length}`,
      `- Files written (${written.size}): ${[...written.keys()].sort().join(', ')}`,
      review ? `- Review: ${review.verdict} (high ${sev('high')}, medium ${sev('medium')}, low ${sev('low')})` : '- Review: not performed',
      `- Tasks: ${tasks.filter((t) => t.state === 'succeeded').length} succeeded, ${tasks.filter((t) => t.state === 'failed').length} failed`,
    ].join('\n');
    this.d.store.addArtifact(runId, null, 'FinalReport', md);
  }
}
