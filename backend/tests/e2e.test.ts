import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { makeApp, until, type ChatBody } from './testkit.js';
import { TERMINAL } from '../../shared/contracts.js';

type App = Awaited<ReturnType<typeof makeApp>>;
const REQ = { summary: 'Add function', requirements: [{ id: 'R1', text: 'add(a,b) returns the sum', acceptance: ['add(2,3) is 5'] }], assumptions: [], openQuestions: [] };
const PLAN = (arch: string) => ({ architecture: arch, testCommand: ['node', '--test'], tasks: [{ id: 'T1', title: 'Implement add', description: 'export add', files: ['add.js'], dependsOn: [] }] });
const TEST_FILE = "const test = require('node:test');\nconst assert = require('node:assert');\nconst add = require('./add');\ntest('adds', () => assert.strictEqual(add(2, 3), 5));\n";

function script(o: { fixable?: boolean } = {}) {
  const fixable = o.fixable ?? true;
  return (b: ChatBody): string => {
    const sys = b.messages[0]!.content, user = b.messages.map((m) => m.content).join('\n');
    if (sys.includes('requirements analyst')) return JSON.stringify(REQ);
    if (sys.includes('software architect')) return JSON.stringify(PLAN(user.includes('rejected it with this feedback') ? 'revised architecture' : 'first architecture'));
    if (sys.includes('senior software engineer')) return JSON.stringify({ notes: 'first try', files: [{ path: 'add.js', content: 'module.exports = (a, b) => a - b;\n' }] });
    if (sys.includes('QA engineer')) return JSON.stringify({ notes: 'tests', files: [{ path: 'add.test.js', content: TEST_FILE }] });
    if (sys.includes('debugger')) return JSON.stringify({ diagnosis: 'subtracts instead of adds', notes: 'fix', files: [{ path: 'add.js', content: fixable ? 'module.exports = (a, b) => a + b;\n' : 'module.exports = (a, b) => a * b;\n' }] });
    if (sys.includes('code reviewer')) return JSON.stringify({ verdict: 'approve', findings: [{ severity: 'low', file: 'add.js', message: 'no input validation' }] });
    if (sys.includes('technical writer')) return JSON.stringify({ notes: 'docs', files: [{ path: 'README.md', content: '# add\n\nRun tests: node --test\n' }] });
    return '{}';
  };
}

async function setup(s = script(), cfg = {}) {
  const a = await makeApp(cfg);
  a.fake.respond = s;
  await a.ai.setAssignments({ models: { light: 'test-model:1b', coding: 'test-model:1b', reasoning: 'test-model:1b' } });
  return a;
}
const finished = (a: App, id: string) => until(() => { const r = a.store.getRun(id)!; return TERMINAL.includes(r.state) ? r : undefined; }, 60_000, 'run to finish');
function approver(a: App, decision: 'approved' | 'denied') {
  const seen: string[] = [];
  const t = setInterval(() => { for (const p of a.store.listApprovals('pending')) { seen.push(p.summary); a.approvals.decide(p.id, decision); } }, 30);
  return { seen, stop: () => clearInterval(t) };
}

test('e2e: requirement → plan → approval → code → tests fail → debug → pass → review → docs → report', async () => {
  const a = await setup();
  try {
    const run = a.orch.startRun(a.project.id, 'Write an add function');
    await until(() => a.store.getRun(run.id)!.state === 'awaiting_plan_approval', 30_000, 'plan');
    assert.equal(fs.readdirSync(a.project.workspace).length, 0, 'nothing is written before plan approval');
    a.orch.decidePlan(run.id, true);
    const ap = approver(a, 'approved');
    const done = await finished(a, run.id); ap.stop();

    assert.equal(done.state, 'completed', done.error ?? '');
    assert.equal(fs.readFileSync(path.join(a.project.workspace, 'add.js'), 'utf8'), 'module.exports = (a, b) => a + b;\n');
    assert.ok(fs.existsSync(path.join(a.project.workspace, 'README.md')));
    assert.deepEqual(ap.seen, ['Run: node --test', 'Run: node --test'], 'each test execution needed approval');

    const reports = a.store.listArtifacts(run.id).filter((x) => x.type === 'TestReport').map((x) => JSON.parse(x.content));
    assert.equal(reports.length, 2); assert.notEqual(reports[0].exitCode, 0); assert.equal(reports[1].exitCode, 0);
    const types = new Set(a.store.listArtifacts(run.id).map((x) => x.type));
    for (const t of ['RequirementSpec', 'ArchitecturePlan', 'ChangeSet', 'TestChangeSet', 'DebugResult', 'ReviewReport', 'DocChangeSet', 'FinalReport']) assert.ok(types.has(t), t);
    const report = a.store.latestArtifact(run.id, 'FinalReport')!.content;
    assert.match(report, /passing/); assert.match(report, /Fix cycles used: 1/); assert.match(report, /do not prove/);
    assert.ok(a.store.listArtifacts(run.id).every((x) => x.type === 'FinalReport' || x.type === 'TestReport' || x.model_digest === 'sha256:abc'));
    assert.ok(a.store.listAudit(run.id).some((e) => e.type === 'approval_decided'));
    // every model call used the explicit context size
    assert.ok(a.fake.chats.every((c) => typeof c.options?.num_ctx === 'number'));
  } finally { await a.close(); }
});

test('e2e: rejecting the plan with feedback re-plans; rejecting without feedback ends the run', async () => {
  const a = await setup();
  try {
    const run = a.orch.startRun(a.project.id, 'Write an add function');
    await until(() => a.store.getRun(run.id)!.state === 'awaiting_plan_approval', 30_000, 'plan');
    a.orch.decidePlan(run.id, false, 'please be more detailed');
    await until(() => JSON.parse(a.store.latestArtifact(run.id, 'ArchitecturePlan')!.content).architecture === 'revised architecture' && a.store.getRun(run.id)!.state === 'awaiting_plan_approval', 30_000, 'revised plan');
    assert.equal(a.store.listArtifacts(run.id).filter((x) => x.type === 'RequirementSpec').length, 1, 'analysis is not repeated');
    a.orch.decidePlan(run.id, false);
    assert.equal(a.store.getRun(run.id)!.state, 'rejected');
    assert.equal(fs.readdirSync(a.project.workspace).length, 0);
    assert.throws(() => a.orch.decidePlan(run.id, true), { code: 'BAD_STATE' });
  } finally { await a.close(); }
});

test('e2e: denying the test command fails the run honestly (no claim that tests passed)', async () => {
  const a = await setup();
  try {
    const run = a.orch.startRun(a.project.id, 'x');
    await until(() => a.store.getRun(run.id)!.state === 'awaiting_plan_approval', 30_000, 'plan');
    a.orch.decidePlan(run.id, true);
    const ap = approver(a, 'denied');
    const done = await finished(a, run.id); ap.stop();
    assert.equal(done.state, 'failed'); assert.match(done.error!, /not approved/);
    assert.equal(a.store.latestArtifact(run.id, 'FinalReport'), undefined);
  } finally { await a.close(); }
});

test('e2e: persistent failures stop after the fix-cycle limit and the report says FAILING', async () => {
  const a = await setup(script({ fixable: false }), { maxFixCycles: 1 });
  try {
    const run = a.orch.startRun(a.project.id, 'x');
    await until(() => a.store.getRun(run.id)!.state === 'awaiting_plan_approval', 30_000, 'plan');
    a.orch.decidePlan(run.id, true);
    const ap = approver(a, 'approved');
    const done = await finished(a, run.id); ap.stop();
    assert.equal(done.state, 'failed'); assert.match(done.error!, /still failing/);
    assert.match(a.store.latestArtifact(run.id, 'FinalReport')!.content, /FAILING/);
    assert.equal(a.store.latestArtifact(run.id, 'ReviewReport'), undefined, 'no review of failing code');
  } finally { await a.close(); }
});

test('e2e: bad model output fails the run with the validation reason', async () => {
  const a = await setup(() => 'I am not JSON');
  try {
    const run = a.orch.startRun(a.project.id, 'x');
    const done = await finished(a, run.id);
    assert.equal(done.state, 'failed'); assert.match(done.error!, /could not produce valid output/);
  } finally { await a.close(); }
});

test('e2e: missing model assignment stops the run with an actionable message (no cloud fallback)', async () => {
  const a = await makeApp(); a.fake.respond = script();
  try {
    const run = a.orch.startRun(a.project.id, 'x');
    const done = await finished(a, run.id);
    assert.equal(done.state, 'failed'); assert.match(done.error!, /No model assigned/);
    assert.equal(a.fake.chats.length, 0);
  } finally { await a.close(); }
});

test('e2e: cancelling denies pending approvals and ends the run; restart marks active runs failed', async () => {
  const a = await setup();
  try {
    const run = a.orch.startRun(a.project.id, 'x');
    await until(() => a.store.getRun(run.id)!.state === 'awaiting_plan_approval', 30_000, 'plan');
    a.orch.decidePlan(run.id, true);
    const pending = await until(() => a.store.listApprovals('pending')[0], 30_000, 'command approval');
    a.orch.cancel(run.id);
    assert.equal(a.store.getApproval(pending.id)!.state, 'denied');
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(a.store.getRun(run.id)!.state, 'cancelled');

    const r2 = a.store.createRun(a.project.id, 'y'); a.store.setRunState(r2.id, 'executing');
    assert.equal(a.orch.recover(), 1);
    assert.equal(a.store.getRun(r2.id)!.state, 'failed'); assert.match(a.store.getRun(r2.id)!.error!, /restart/);
  } finally { await a.close(); }
});
