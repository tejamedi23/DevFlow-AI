import test from 'node:test';
import assert from 'node:assert/strict';
import { OllamaClient, isCloudModel } from '../src/ai/ollama.js';
import { makeApp } from './testkit.js';

test('cloud models are detected', () => {
  assert.ok(isCloudModel({ name: 'gpt-oss:120b-cloud' }));
  assert.ok(isCloudModel({ name: 'x', remote_host: 'https://ollama.com' }));
  assert.ok(!isCloudModel({ name: 'qwen3.5:9b' }));
});

test('client: streams NDJSON, sends format/num_ctx/keep_alive, reports tokens', async () => {
  const a = await makeApp();
  try {
    a.fake.respond = () => '{"hello":"streaming works across several chunks of text"}';
    const tokens: string[] = [];
    const out = await a.ai.client.chat({ model: 'test-model:1b', messages: [{ role: 'user', content: 'hi' }], format: { type: 'object' }, options: { num_ctx: 4096 }, keepAlive: '5m', onToken: (t) => tokens.push(t) });
    assert.equal(out, '{"hello":"streaming works across several chunks of text"}');
    assert.ok(tokens.length > 1);
    const sent = a.fake.chats[0]!;
    assert.deepEqual(sent.format, { type: 'object' });
    assert.equal(sent.options?.num_ctx, 4096);
    assert.equal(sent.keep_alive, '5m');
  } finally { await a.close(); }
});

test('client: stream error surfaces as a typed error; unreachable server is explained', async () => {
  const a = await makeApp();
  try {
    a.fake.respond = () => ({ error: 'model failed to load' });
    await assert.rejects(a.ai.client.chat({ model: 'm', messages: [] }), { code: 'OLLAMA_MODEL_ERROR' });
    await assert.rejects(new OllamaClient('http://127.0.0.1:9').version(), (e: any) => e.code === 'OLLAMA_UNREACHABLE' && /ollama serve/.test(e.message));
  } finally { await a.close(); }
});

test('client: refuses remote base URLs', () => {
  assert.throws(() => new OllamaClient('http://example.com:11434'), { code: 'NOT_LOCAL' });
});

test('models: discovery flags cloud models; assignment rejects cloud and missing models', async () => {
  const a = await makeApp();
  try {
    a.fake.models.push({ name: 'big:cloud', remote_host: 'https://ollama.com' });
    const found = await a.ai.discover();
    assert.equal(found.find((m) => m.name === 'big:cloud')!.usable, false);
    assert.deepEqual(found.find((m) => m.name === 'test-model:1b')!.capabilities, ['completion', 'tools']);
    await assert.rejects(a.ai.setAssignments({ models: { coding: 'big:cloud' } }), { code: 'CLOUD_MODEL_REJECTED' });
    await assert.rejects(a.ai.setAssignments({ models: { coding: 'nope:7b' } }), { code: 'MODEL_MISSING' });
    await assert.rejects(a.ai.setAssignments({ numCtx: { coding: 5 } }), { code: 'BAD_CTX' });
    const ok = await a.ai.setAssignments({ models: { coding: 'test-model:1b' }, numCtx: { coding: 6000 } });
    assert.equal(ok.models.coding, 'test-model:1b');
  } finally { await a.close(); }
});

test('models: generation needs an assignment, never falls back, and always sets num_ctx', async () => {
  const a = await makeApp();
  try {
    await assert.rejects(a.ai.generate('coding', [{ role: 'user', content: 'x' }], undefined), { code: 'NO_MODEL' });
    assert.equal(a.fake.chats.length, 0);
    await a.ai.setAssignments({ models: { coding: 'test-model:1b' } });
    a.fake.respond = () => 'ok';
    const r = await a.ai.generate('coding', [{ role: 'user', content: 'x' }], undefined);
    assert.equal(r.model, 'test-model:1b'); assert.equal(r.digest, 'sha256:abc');
    assert.equal(a.fake.chats[0]!.options?.num_ctx, 8192);
  } finally { await a.close(); }
});

test('models: low memory blocks loading a model with a clear error', async () => {
  const a = await makeApp({ minFreeMemMB: 10_000_000 });
  try {
    await a.ai.setAssignments({ models: { light: 'test-model:1b' } });
    await assert.rejects(a.ai.generate('light', [], undefined), { code: 'LOW_MEMORY' });
  } finally { await a.close(); }
});
