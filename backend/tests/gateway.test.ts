import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { makeApp, until } from './testkit.js';
import { runAgent, MAX_ATTEMPTS } from '../src/agents/runner.js';
import { AGENTS } from '../src/agents/specs.js';

test('gateway: writes blocked before plan approval; protected paths rejected; atomic write works after', async () => {
  const a = await makeApp();
  try {
    const run = a.store.createRun(a.project.id, 'r');
    assert.throws(() => a.gateway.writeFile(run.id, a.project, 'a.js', 'x', { planApproved: false }), { code: 'PLAN_NOT_APPROVED' });
    assert.throws(() => a.gateway.writeFile(run.id, a.project, '../evil.js', 'x', { planApproved: true }), { code: 'PATH_DENIED' });
    assert.throws(() => a.gateway.writeFile(run.id, a.project, '.git/hooks/pre-commit', 'x', { planApproved: true }), { code: 'PATH_DENIED' });
    a.gateway.writeFile(run.id, a.project, 'src/a.js', 'ok', { planApproved: true });
    assert.equal(fs.readFileSync(path.join(a.project.workspace, 'src/a.js'), 'utf8'), 'ok');
    assert.equal(fs.existsSync(path.join(a.project.workspace, 'src/a.js.devflow-tmp')), false);
    assert.ok(a.store.listToolCalls(run.id).some((t) => t.tool === 'write_file' && t.outcome === 'ok'));
  } finally { await a.close(); }
});

test('gateway: denied commands never reach approval or execution', async () => {
  const a = await makeApp();
  try {
    const run = a.store.createRun(a.project.id, 'r');
    await assert.rejects(a.gateway.runCommand(run.id, a.project, ['rm', '-rf', '.']), { code: 'COMMAND_DENIED' });
    assert.equal(a.store.listApprovals('pending').length, 0);
  } finally { await a.close(); }
});

test('gateway: commands wait for approval; denial blocks execution; approval executes', async () => {
  const a = await makeApp();
  try {
    const run = a.store.createRun(a.project.id, 'r');
    fs.writeFileSync(path.join(a.project.workspace, 'hello.js'), 'console.log("hi from workspace")');
    const denied = a.gateway.runCommand(run.id, a.project, ['node', 'hello.js']);
    const p1 = await until(() => a.store.listApprovals('pending')[0], 5000, 'approval');
    a.approvals.decide(p1.id, 'denied');
    await assert.rejects(denied, { code: 'APPROVAL_DENIED' });

    const ok = a.gateway.runCommand(run.id, a.project, ['node', 'hello.js']);
    const p2 = await until(() => a.store.listApprovals('pending')[0], 5000, 'approval 2');
    a.approvals.decide(p2.id, 'approved');
    const res = await ok;
    assert.equal(res.exitCode, 0); assert.match(res.output, /hi from workspace/);
    assert.throws(() => a.approvals.decide(p2.id, 'denied'), { code: 'ALREADY_DECIDED' });
  } finally { await a.close(); }
});

test('gateway: allowlisted exact argv runs without a prompt; other argv still asks; timeouts kill the process', async () => {
  const a = await makeApp({ commandTimeoutMs: 700 });
  try {
    const run = a.store.createRun(a.project.id, 'r');
    fs.writeFileSync(path.join(a.project.workspace, 'slow.js'), 'setInterval(()=>{},1000)');
    a.store.addAllow(a.project.id, ['node', 'slow.js']);
    const res = await a.gateway.runCommand(run.id, a.project, ['node', 'slow.js']);
    assert.equal(res.timedOut, true);
    assert.equal(a.store.listApprovals().length, 0);
    const other = a.gateway.runCommand(run.id, a.project, ['node', 'slow.js', 'extra']);
    await until(() => a.store.listApprovals('pending')[0], 5000, 'approval for non-allowlisted argv');
    a.approvals.denyAllForRun(run.id);
    await assert.rejects(other, { code: 'APPROVAL_DENIED' });
  } finally { await a.close(); }
});

test('runner: invalid output is repaired, then accepted; persistent garbage fails with a clear error', async () => {
  const a = await makeApp();
  try {
    await a.ai.setAssignments({ models: { reasoning: 'test-model:1b' } });
    const run = a.store.createRun(a.project.id, 'r'); const task = a.store.createTask(run.id, 'k', 'requirement', 't');
    const good = JSON.stringify({ summary: 's', requirements: [{ id: 'R1', text: 't', acceptance: ['a'] }], assumptions: [], openQuestions: [] });
    a.fake.respond = (_b, n) => (n === 0 ? 'Sure! here is JSON' : n === 1 ? '{"summary":"s"}' : good);
    const r = await runAgent<any>(a, AGENTS.requirement, { runId: run.id, taskId: task.id }, 'req');
    assert.equal(r.attempts, 3);
    assert.ok(a.fake.chats[2]!.messages.some((m) => m.content.includes('rejected')));
    assert.equal(a.store.listArtifacts(run.id)[0]!.model_digest, 'sha256:abc');

    a.fake.chats.length = 0; a.fake.respond = () => 'never json';
    await assert.rejects(runAgent(a, AGENTS.requirement, { runId: run.id, taskId: task.id }, 'req'), { code: 'AGENT_INVALID_OUTPUT' });
    assert.equal(a.fake.chats.length, MAX_ATTEMPTS);
  } finally { await a.close(); }
});
