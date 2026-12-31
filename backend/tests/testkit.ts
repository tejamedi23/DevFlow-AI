// Test helpers. The fake Ollama server exists ONLY in tests (decision: no mock model responses in production paths).
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { loadConfig, type Config } from '../src/config.js';
import { Store } from '../src/store/db.js';
import { OllamaClient } from '../src/ai/ollama.js';
import { ModelService } from '../src/ai/models.js';
import { ApprovalService, Bus } from '../src/approval/service.js';
import { ToolGateway } from '../src/tools/gateway.js';
import { Orchestrator } from '../src/orchestrator/orchestrator.js';

export interface FakeModel { name: string; size?: number; digest?: string; remote_host?: string; capabilities?: string[] }
export interface ChatBody { model: string; messages: { role: string; content: string }[]; format?: unknown; options?: Record<string, unknown>; keep_alive?: string; stream?: boolean }

export class FakeOllama {
  server: http.Server; url = ''; chats: ChatBody[] = [];
  models: FakeModel[] = [{ name: 'test-model:1b', size: 1_000_000_000, digest: 'sha256:abc', capabilities: ['completion', 'tools'] }];
  respond: (body: ChatBody, n: number) => string | { error: string } = () => '{}';
  constructor() {
    this.server = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {};
        const j = (o: unknown) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
        if (req.url === '/api/version') return j({ version: '0.0.test' });
        if (req.url === '/api/tags') return j({ models: this.models.map((m) => ({ name: m.name, size: m.size, digest: m.digest, remote_host: m.remote_host })) });
        if (req.url === '/api/show') return j({ capabilities: this.models.find((m) => m.name === body.model)?.capabilities ?? [] });
        if (req.url === '/api/ps') return j({ models: [] });
        if (req.url === '/api/chat') {
          this.chats.push(body);
          const out = this.respond(body, this.chats.length - 1);
          res.writeHead(200, { 'content-type': 'application/x-ndjson' });
          if (typeof out !== 'string') { res.end(JSON.stringify({ error: out.error }) + '\n'); return; }
          for (let i = 0; i < out.length; i += 40) res.write(JSON.stringify({ message: { role: 'assistant', content: out.slice(i, i + 40) }, done: false }) + '\n');
          res.end(JSON.stringify({ message: { role: 'assistant', content: '' }, done: true }) + '\n');
          return;
        }
        res.writeHead(404); res.end('{}');
      });
    });
  }
  async start() { await new Promise<void>((r) => this.server.listen(0, '127.0.0.1', r)); this.url = `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`; return this; }
  stop() { return new Promise<void>((r) => { this.server.closeAllConnections(); this.server.close(() => r()); }); }
}

/** Fails fast with a clear reason when the environment blocks localhost connections (for example a terminal sandbox). */
export async function assertLoopbackWorks(url: string): Promise<void> {
  try { await fetch(url + '/api/version', { signal: AbortSignal.timeout(3000) }); }
  catch (e) {
    throw new Error(`Localhost networking is blocked in this environment (${(e as Error).cause ?? (e as Error).message}). These tests start local servers. Run them outside any terminal sandbox (for example Antigravity's default sandbox).`);
  }
}

export async function makeApp(overrides: Partial<Config> = {}) {
  const fake = await new FakeOllama().start();
  try { await assertLoopbackWorks(fake.url); } catch (e) { await fake.stop(); throw e; }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'devflow-test-'));
  const cfg: Config = { ...loadConfig({ DEVFLOW_DATA_DIR: tmp, OLLAMA_HOST: fake.url, DEVFLOW_PORT: '0' }), minFreeMemMB: 0, commandTimeoutMs: 30_000, ...overrides };
  const store = new Store(':memory:');
  const bus = new Bus(store);
  const approvals = new ApprovalService(store, bus);
  const ai = new ModelService(new OllamaClient(cfg.ollamaUrl), store, cfg);
  const gateway = new ToolGateway(store, approvals, cfg);
  const orch = new Orchestrator({ store, ai, gateway, approvals, bus, cfg });
  const project = store.createProject('demo', path.join(tmp, 'workspaces', 'demo'), 'demo');
  fs.mkdirSync(project.workspace, { recursive: true });
  return { fake, tmp, cfg, store, bus, approvals, ai, gateway, orch, project,
    async close() { await fake.stop(); store.close(); fs.rmSync(tmp, { recursive: true, force: true }); } };
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export async function until<T>(fn: () => T | undefined | false, ms = 20_000, what = 'condition'): Promise<T> {
  const end = Date.now() + ms;
  for (;;) { const v = fn(); if (v) return v; if (Date.now() > end) throw new Error(`timeout waiting for ${what}`); await sleep(25); }
}

/** Waits for a run to reach plan approval, failing immediately (with the reason) if the run fails instead. */
export function awaitPlan(a: { store: { getRun(id: string): { state: string; error: string | null } | undefined } }, runId: string, ms = 30_000) {
  return until(() => {
    const r = a.store.getRun(runId)!;
    if (r.state === 'failed') throw new Error(`run failed before plan approval: ${r.error}`);
    return r.state === 'awaiting_plan_approval' ? true : undefined;
  }, ms, 'plan approval');
}
