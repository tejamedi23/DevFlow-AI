import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { makeApp, until } from './testkit.js';
import { createApiServer } from '../src/api/server.js';

const TOKEN = 'test-token-0123456789';
async function boot() {
  const a = await makeApp();
  const fe = path.join(a.tmp, 'fe'); fs.mkdirSync(fe); fs.writeFileSync(path.join(fe, 'index.html'), '<h1>ok</h1>'); fs.writeFileSync(path.join(a.tmp, 'secret.txt'), 'secret');
  const cfg = { ...a.cfg, frontendDir: fe, port: 0 };
  const server = createApiServer({ ...a, cfg, token: TOKEN });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as AddressInfo).port; cfg.port = port;
  const call = (p: string, o: { method?: string; body?: unknown; token?: string | null; headers?: Record<string, string> } = {}) =>
    fetch(`http://127.0.0.1:${port}${p}`, { method: o.method ?? 'GET', headers: { ...(o.token === null ? {} : { 'x-devflow-token': o.token ?? TOKEN }), ...(o.body ? { 'content-type': 'application/json' } : {}), ...o.headers }, body: o.body ? JSON.stringify(o.body) : undefined });
  return { a, port, call, close: async () => { server.closeAllConnections(); server.close(); await a.close(); } };
}

test('api: token, host and origin checks; static files are confined', async () => {
  const s = await boot();
  try {
    assert.equal((await s.call('/api/health', { token: null })).status, 401);
    assert.equal((await s.call('/api/health', { token: 'wrong' })).status, 401);
    assert.equal((await s.call('/api/health')).status, 200);
    assert.equal((await s.call('/api/health', { headers: { origin: 'http://evil.example' } })).status, 403);
    const status = await new Promise<number>((resolve, reject) => {
      const r = http.request({ host: '127.0.0.1', port: s.port, path: '/api/health', headers: { host: 'evil.example', 'x-devflow-token': TOKEN } }, (res) => { res.resume(); resolve(res.statusCode ?? 0); });
      r.on('error', reject); r.end();
    });
    assert.equal(status, 403, 'a forged Host header (DNS rebinding) is refused');
    const idx = await s.call('/', { token: null }); assert.equal(idx.status, 200); assert.match(await idx.text(), /<h1>ok/);
    assert.match(idx.headers.get('content-security-policy')!, /default-src 'self'/);
    assert.equal((await s.call('/..%2fsecret.txt', { token: null })).status, 404);
    assert.equal((await s.call('/%2e%2e/secret.txt', { token: null })).status, 404);
    assert.equal((await s.call('/index.html', { token: null, method: 'POST' })).status, 405);
  } finally { await s.close(); }
});

test('api: health, models, assignments, projects, allowlist rules, agents', async () => {
  const s = await boot();
  try {
    const h = await (await s.call('/api/health')).json(); assert.equal(h.ollama.reachable, true);
    const m = await (await s.call('/api/models')).json(); assert.equal(m.models[0].name, 'test-model:1b');
    const bad = await s.call('/api/models/assignments', { method: 'PUT', body: { models: { coding: 'ghost' } } }); assert.equal(bad.status, 400);
    assert.equal((await s.call('/api/models/assignments', { method: 'PUT', body: { models: { coding: 'test-model:1b' } } })).status, 200);
    const p = await (await s.call('/api/projects', { method: 'POST', body: { name: 'Calc' } })).json();
    assert.ok(fs.existsSync(p.workspace));
    assert.equal((await s.call('/api/projects', { method: 'POST', body: { name: '' } })).status, 400);
    assert.equal((await s.call(`/api/projects/${p.id}/allowlist`, { method: 'POST', body: { argv: ['node', '--test'] } })).status, 200);
    assert.equal((await s.call(`/api/projects/${p.id}/allowlist`, { method: 'POST', body: { argv: ['npm', 'install'] } })).status, 400);
    assert.equal((await s.call(`/api/projects/${p.id}/allowlist`, { method: 'POST', body: { argv: ['rm', '-rf', '/'] } })).status, 400);
    const full = await (await s.call(`/api/projects/${p.id}`)).json(); assert.deepEqual(full.allowlist, [['node', '--test']]);
    const agents = await (await s.call('/api/agents')).json();
    assert.equal(agents.length, 9); assert.equal(agents.find((x: any) => x.id === 'mcp').implemented, false);
    assert.equal((await s.call('/api/nope')).status, 404);
  } finally { await s.close(); }
});

test('api: starting a run, plan approval endpoint, SSE stream and file reads', async () => {
  const s = await boot();
  try {
    s.a.fake.respond = (b) => b.messages[0]!.content.includes('requirements analyst')
      ? JSON.stringify({ summary: 's', requirements: [{ id: 'R1', text: 't', acceptance: ['a'] }], assumptions: [], openQuestions: [] })
      : JSON.stringify({ architecture: 'arch', testCommand: ['node', '--test'], tasks: [{ id: 'T1', title: 't', description: 'd', files: ['a.js'], dependsOn: [] }] });
    await s.a.ai.setAssignments({ models: { reasoning: 'test-model:1b' } });
    const p = await (await s.call('/api/projects', { method: 'POST', body: { name: 'P' } })).json();
    assert.equal((await s.call(`/api/projects/${p.id}/runs`, { method: 'POST', body: { requirement: '   ' } })).status, 400);
    const run = await (await s.call(`/api/projects/${p.id}/runs`, { method: 'POST', body: { requirement: 'do it' } })).json();
    await until(() => s.a.store.getRun(run.id)!.state === 'awaiting_plan_approval', 20_000, 'plan');
    const detail = await (await s.call(`/api/runs/${run.id}`)).json();
    assert.equal(detail.artifacts.find((x: any) => x.type === 'ArchitecturePlan').content.architecture, 'arch');

    const sse = await fetch(`http://127.0.0.1:${s.port}/api/runs/${run.id}/events?token=${TOKEN}`);
    assert.equal(sse.headers.get('content-type'), 'text/event-stream');
    const reader = sse.body!.getReader(); const first = new TextDecoder().decode((await reader.read()).value);
    assert.match(first, /"type":"connected"/); await reader.cancel();

    assert.equal((await s.call(`/api/runs/${run.id}/plan`, { method: 'POST', body: { decision: 'maybe' } })).status, 400);
    assert.equal((await s.call(`/api/runs/${run.id}/plan`, { method: 'POST', body: { decision: 'reject' } })).status, 200);
    assert.equal((await s.call(`/api/runs/${run.id}/plan`, { method: 'POST', body: { decision: 'approve' } })).status, 409);
    fs.writeFileSync(path.join(p.workspace, 'a.txt'), 'hello');
    assert.deepEqual(await (await s.call(`/api/runs/${run.id}/files`)).json(), ['a.txt']);
    assert.equal((await (await s.call(`/api/runs/${run.id}/file?path=a.txt`)).json()).content, 'hello');
    assert.equal((await s.call(`/api/runs/${run.id}/file?path=../../x`)).status, 400);
  } finally { await s.close(); }
});
