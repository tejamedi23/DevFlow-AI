import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { Store } from '../store/db.js';
import type { ModelService } from '../ai/models.js';
import type { Orchestrator } from '../orchestrator/orchestrator.js';
import type { ApprovalService, Bus, RunEvent } from '../approval/service.js';
import type { ToolGateway } from '../tools/gateway.js';
import type { Config } from '../config.js';
import { AGENTS } from '../agents/specs.js';
import { classifyCommand } from '../tools/policy.js';
import { DevFlowError, asMessage } from '../util/errors.js';

export interface ApiDeps { store: Store; ai: ModelService; orch: Orchestrator; approvals: ApprovalService; bus: Bus; gateway: ToolGateway; cfg: Config; token: string }
type Ctx = { req: http.IncomingMessage; res: http.ServerResponse; url: URL; params: string[]; body: any };
type Handler = (c: Ctx) => unknown | Promise<unknown>;

const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const SEC = { 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer',
  'content-security-policy': "default-src 'self'; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'" };

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export function createApiServer(d: ApiDeps): http.Server {
  const routes: { method: string; re: RegExp; h: Handler }[] = [];
  const add = (method: string, p: string, h: Handler) => routes.push({ method, re: new RegExp('^' + p.replace(/:[a-z]+/g, '([^/]+)') + '$'), h });
  const need = <T>(v: T | undefined | null, what: string): T => { if (v == null) throw new DevFlowError('NOT_FOUND', `${what} not found`, false, 404); return v; };
  const str = (v: unknown, what: string, max = 20000): string => {
    if (typeof v !== 'string' || !v.trim() || v.length > max) throw new DevFlowError('BAD_REQUEST', `${what} must be a non-empty string (max ${max} chars)`, false, 400);
    return v.trim();
  };
  const argvOf = (v: unknown): string[] => {
    if (!Array.isArray(v) || v.length === 0 || v.some((x) => typeof x !== 'string')) throw new DevFlowError('BAD_REQUEST', 'argv must be a non-empty array of strings', false, 400);
    return v as string[];
  };

  add('GET', '/api/health', async () => {
    try { return { ok: true, ollama: { reachable: true, version: await d.ai.client.version() }, ollamaUrl: d.cfg.ollamaUrl }; }
    catch (e) { return { ok: true, ollama: { reachable: false, error: asMessage(e) }, ollamaUrl: d.cfg.ollamaUrl }; }
  });
  add('GET', '/api/agents', () => Object.values(AGENTS).map((a) => ({ id: a.id, label: a.label, tier: a.tier, permissions: a.permissions, implemented: a.implemented, note: a.note ?? null })));
  add('GET', '/api/models', async () => ({ models: await d.ai.discover(), assignments: d.ai.assignments() }));
  add('PUT', '/api/models/assignments', async (c) => d.ai.setAssignments(c.body ?? {}));
  add('GET', '/api/resources', () => d.ai.resources());

  add('GET', '/api/projects', () => d.store.listProjects());
  add('POST', '/api/projects', (c) => {
    const name = str(c.body?.name, 'name', 80);
    const id = crypto.randomUUID();
    const dir = path.join(d.cfg.workspacesRoot, id);
    fs.mkdirSync(dir, { recursive: true });
    return d.store.createProject(name, dir, id);
  });
  add('GET', '/api/projects/:id', (c) => { const p = need(d.store.getProject(c.params[0]!), 'Project'); return { ...p, runs: d.store.listRuns(p.id), allowlist: d.store.listAllow(p.id) }; });
  add('POST', '/api/projects/:id/allowlist', (c) => {
    const p = need(d.store.getProject(c.params[0]!), 'Project'); const argv = argvOf(c.body?.argv);
    const cl = classifyCommand(argv);
    if (cl.risk !== 'execute') throw new DevFlowError('NOT_ALLOWLISTABLE', `Cannot allowlist: ${cl.reason}`, false, 400);
    d.store.addAllow(p.id, argv); d.store.audit(null, 'allowlist_add', { project: p.id, argv }); return { ok: true };
  });
  add('DELETE', '/api/projects/:id/allowlist', (c) => { const p = need(d.store.getProject(c.params[0]!), 'Project'); d.store.removeAllow(p.id, argvOf(c.body?.argv)); return { ok: true }; });
  add('POST', '/api/projects/:id/runs', (c) => { const p = need(d.store.getProject(c.params[0]!), 'Project'); return d.orch.startRun(p.id, str(c.body?.requirement, 'requirement')); });

  add('GET', '/api/runs/:id', (c) => {
    const run = need(d.store.getRun(c.params[0]!), 'Run');
    return { run, tasks: d.store.listTasks(run.id), toolCalls: d.store.listToolCalls(run.id), audit: d.store.listAudit(run.id).slice(-200),
      artifacts: d.store.listArtifacts(run.id).map((a) => ({ ...a, content: (() => { try { return JSON.parse(a.content); } catch { return a.content; } })() })),
      approvals: d.store.listApprovals().filter((a) => a.run_id === run.id) };
  });
  add('POST', '/api/runs/:id/plan', (c) => {
    const decision = c.body?.decision;
    if (decision !== 'approve' && decision !== 'reject') throw new DevFlowError('BAD_REQUEST', 'decision must be "approve" or "reject"', false, 400);
    return d.orch.decidePlan(c.params[0]!, decision === 'approve', typeof c.body?.comment === 'string' ? c.body.comment.slice(0, 4000) : undefined);
  });
  add('POST', '/api/runs/:id/cancel', (c) => d.orch.cancel(c.params[0]!));
  add('GET', '/api/runs/:id/files', (c) => { const run = need(d.store.getRun(c.params[0]!), 'Run'); return d.gateway.listFiles(run.id, need(d.store.getProject(run.project_id), 'Project')); });
  add('GET', '/api/runs/:id/file', (c) => {
    const run = need(d.store.getRun(c.params[0]!), 'Run'); const p = str(c.url.searchParams.get('path'), 'path', 200);
    return { path: p, content: need(d.gateway.readFile(run.id, need(d.store.getProject(run.project_id), 'Project'), p, 200_000), 'File') };
  });
  add('GET', '/api/approvals', (c) => d.store.listApprovals(c.url.searchParams.get('state') ?? undefined));
  add('POST', '/api/approvals/:id', (c) => {
    const decision = c.body?.decision;
    if (decision !== 'approved' && decision !== 'denied') throw new DevFlowError('BAD_REQUEST', 'decision must be "approved" or "denied"', false, 400);
    return d.approvals.decide(c.params[0]!, decision);
  });
  add('GET', '/api/runs/:id/events', (c) => {
    const run = need(d.store.getRun(c.params[0]!), 'Run');
    c.res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive', ...SEC });
    const send = (e: RunEvent) => { if (e.runId === run.id) c.res.write(`data: ${JSON.stringify(e)}\n\n`); };
    d.bus.on('run', send);
    const ka = setInterval(() => c.res.write(': keep-alive\n\n'), 20_000);
    c.req.on('close', () => { d.bus.off('run', send); clearInterval(ka); });
    c.res.write(`data: ${JSON.stringify({ runId: run.id, type: 'connected', data: { state: run.state }, at: new Date().toISOString() })}\n\n`);
    return STREAMING;
  });

  const STREAMING = Symbol('streaming');
  const hostOk = (h: string | undefined) => h === `127.0.0.1:${d.cfg.port}` || h === `localhost:${d.cfg.port}`;
  const json = (res: http.ServerResponse, status: number, body: unknown) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...SEC }); res.end(JSON.stringify(body)); };

  const readBody = (req: http.IncomingMessage): Promise<any> => new Promise((resolve, reject) => {
    const chunks: Buffer[] = []; let n = 0;
    req.on('data', (b: Buffer) => { n += b.length; if (n > 1_000_000) { reject(new DevFlowError('TOO_LARGE', 'Request body too large', false, 413)); req.destroy(); } else chunks.push(b); });
    req.on('end', () => { if (!n) return resolve(undefined); try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new DevFlowError('BAD_JSON', 'Invalid JSON body', false, 400)); } });
    req.on('error', reject);
  });

  const serveStatic = (url: URL, res: http.ServerResponse) => {
    const rel = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const root = path.resolve(d.cfg.frontendDir), file = path.resolve(root, '.' + rel);
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404, SEC); return res.end('Not found'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store', ...SEC });
    fs.createReadStream(file).pipe(res);
  };

  return http.createServer(async (req, res) => {
    try {
      if (!hostOk(req.headers.host)) return json(res, 403, { error: { code: 'BAD_HOST', message: 'Host header not allowed' } });
      const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
      const origin = req.headers.origin;
      if (origin && origin !== `http://${req.headers.host}`) return json(res, 403, { error: { code: 'BAD_ORIGIN', message: 'Cross-origin requests are not allowed' } });
      if (!url.pathname.startsWith('/api/')) { if (req.method !== 'GET') return json(res, 405, { error: { code: 'METHOD', message: 'GET only' } }); return serveStatic(url, res); }

      const auth = req.headers['x-devflow-token'] ?? url.searchParams.get('token') ?? '';
      if (typeof auth !== 'string' || !safeEqual(auth, d.token)) return json(res, 401, { error: { code: 'UNAUTHORIZED', message: 'Missing or invalid token' } });

      for (const r of routes) {
        const m = r.re.exec(url.pathname);
        if (!m || r.method !== req.method) continue;
        const body = ['POST', 'PUT', 'DELETE'].includes(req.method!) ? await readBody(req) : undefined;
        const out = await r.h({ req, res, url, params: m.slice(1).map(decodeURIComponent), body });
        if (out === STREAMING) return;
        return json(res, 200, out);
      }
      json(res, 404, { error: { code: 'NOT_FOUND', message: 'No such endpoint' } });
    } catch (e) {
      if (res.headersSent) return res.end();
      if (e instanceof DevFlowError) return json(res, e.status, { error: { code: e.code, message: e.message, retryable: e.retryable } });
      json(res, 500, { error: { code: 'INTERNAL', message: 'Internal error' } });
      console.error(e);
    }
  });
}
