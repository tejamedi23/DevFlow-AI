import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { RunState } from '../../../shared/contracts.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS project (id TEXT PRIMARY KEY, name TEXT NOT NULL, workspace TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS run (id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES project(id), requirement TEXT NOT NULL,
  state TEXT NOT NULL, error TEXT, plan_approved INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS task (id TEXT PRIMARY KEY, run_id TEXT NOT NULL REFERENCES run(id), key TEXT NOT NULL, agent TEXT NOT NULL,
  title TEXT NOT NULL, state TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, error TEXT, started_at TEXT, finished_at TEXT);
CREATE TABLE IF NOT EXISTS artifact (id TEXT PRIMARY KEY, run_id TEXT NOT NULL REFERENCES run(id), task_id TEXT, type TEXT NOT NULL,
  content TEXT NOT NULL, model TEXT, model_digest TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS tool_call (id TEXT PRIMARY KEY, run_id TEXT NOT NULL, tool TEXT NOT NULL, args TEXT NOT NULL, outcome TEXT NOT NULL, detail TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS approval (id TEXT PRIMARY KEY, run_id TEXT NOT NULL, kind TEXT NOT NULL, summary TEXT NOT NULL, detail TEXT NOT NULL,
  action_hash TEXT NOT NULL, state TEXT NOT NULL, created_at TEXT NOT NULL, decided_at TEXT);
CREATE TABLE IF NOT EXISTS allowlist (project_id TEXT NOT NULL, argv TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (project_id, argv));
CREATE TABLE IF NOT EXISTS audit_event (id INTEGER PRIMARY KEY AUTOINCREMENT, run_id TEXT, type TEXT NOT NULL, detail TEXT NOT NULL, created_at TEXT NOT NULL);
`;

export const now = () => new Date().toISOString();
export const uid = (): string => crypto.randomUUID();

export interface ProjectRow { id: string; name: string; workspace: string; created_at: string }
export interface RunRow { id: string; project_id: string; requirement: string; state: RunState; error: string | null; plan_approved: number; created_at: string; updated_at: string }
export interface TaskRow { id: string; run_id: string; key: string; agent: string; title: string; state: string; attempts: number; error: string | null; started_at: string | null; finished_at: string | null }
export interface ArtifactRow { id: string; run_id: string; task_id: string | null; type: string; content: string; model: string | null; model_digest: string | null; created_at: string }
export interface ApprovalRow { id: string; run_id: string; kind: string; summary: string; detail: string; action_hash: string; state: 'pending' | 'approved' | 'denied'; created_at: string; decided_at: string | null }

export class Store {
  readonly db: DatabaseSync;
  constructor(file: string) {
    if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    this.db.exec(SCHEMA);
  }
  close() { this.db.close(); }

  private all<T>(sql: string, ...p: (string | number | null)[]): T[] { return this.db.prepare(sql).all(...p) as unknown as T[]; }
  private one<T>(sql: string, ...p: (string | number | null)[]): T | undefined { return this.db.prepare(sql).get(...p) as unknown as T | undefined; }
  private run(sql: string, ...p: (string | number | null)[]) { this.db.prepare(sql).run(...p); }

  getSetting<T>(k: string, fallback: T): T { const r = this.one<{ v: string }>('SELECT v FROM meta WHERE k=?', k); return r ? JSON.parse(r.v) as T : fallback; }
  setSetting(k: string, v: unknown) { this.run('INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, JSON.stringify(v)); }

  createProject(name: string, workspace: string, id = uid()): ProjectRow { this.run('INSERT INTO project VALUES(?,?,?,?)', id, name, workspace, now()); return this.getProject(id)!; }
  getProject(id: string) { return this.one<ProjectRow>('SELECT * FROM project WHERE id=?', id); }
  listProjects() { return this.all<ProjectRow>('SELECT * FROM project ORDER BY created_at DESC'); }

  createRun(projectId: string, requirement: string): RunRow {
    const id = uid(), t = now();
    this.run('INSERT INTO run(id,project_id,requirement,state,created_at,updated_at) VALUES(?,?,?,?,?,?)', id, projectId, requirement, 'created', t, t);
    return this.getRun(id)!;
  }
  getRun(id: string) { return this.one<RunRow>('SELECT * FROM run WHERE id=?', id); }
  listRuns(projectId: string) { return this.all<RunRow>('SELECT * FROM run WHERE project_id=? ORDER BY created_at DESC', projectId); }
  setRunState(id: string, state: RunState, error: string | null = null) { this.run('UPDATE run SET state=?, error=?, updated_at=? WHERE id=?', state, error, now(), id); }
  setPlanApproved(id: string, v: boolean) { this.run('UPDATE run SET plan_approved=? WHERE id=?', v ? 1 : 0, id); }
  activeRuns() { return this.all<RunRow>("SELECT * FROM run WHERE state NOT IN ('completed','failed','rejected','cancelled','awaiting_plan_approval')"); }

  createTask(runId: string, key: string, agent: string, title: string): TaskRow {
    const id = uid();
    this.run('INSERT INTO task(id,run_id,key,agent,title,state,started_at) VALUES(?,?,?,?,?,?,?)', id, runId, key, agent, title, 'running', now());
    return this.one<TaskRow>('SELECT * FROM task WHERE id=?', id)!;
  }
  finishTask(id: string, state: 'succeeded' | 'failed', attempts: number, error: string | null = null) {
    this.run('UPDATE task SET state=?, attempts=?, error=?, finished_at=? WHERE id=?', state, attempts, error, now(), id);
  }
  listTasks(runId: string) { return this.all<TaskRow>('SELECT * FROM task WHERE run_id=? ORDER BY rowid', runId); }

  addArtifact(runId: string, taskId: string | null, type: string, content: unknown, model: string | null = null, digest: string | null = null): string {
    const id = uid();
    this.run('INSERT INTO artifact VALUES(?,?,?,?,?,?,?,?)', id, runId, taskId, type, typeof content === 'string' ? content : JSON.stringify(content), model, digest, now());
    return id;
  }
  listArtifacts(runId: string) { return this.all<ArtifactRow>('SELECT * FROM artifact WHERE run_id=? ORDER BY rowid', runId); }
  latestArtifact(runId: string, type: string) { return this.one<ArtifactRow>('SELECT * FROM artifact WHERE run_id=? AND type=? ORDER BY rowid DESC LIMIT 1', runId, type); }

  addToolCall(runId: string, tool: string, args: unknown, outcome: string, detail = '') {
    this.run('INSERT INTO tool_call VALUES(?,?,?,?,?,?,?)', uid(), runId, tool, JSON.stringify(args), outcome, detail.slice(0, 2000), now());
  }
  listToolCalls(runId: string) { return this.all<{ id: string; tool: string; args: string; outcome: string; detail: string; created_at: string }>('SELECT * FROM tool_call WHERE run_id=? ORDER BY rowid', runId); }

  createApproval(runId: string, kind: string, summary: string, detail: unknown, hash: string): ApprovalRow {
    const id = uid();
    this.run('INSERT INTO approval VALUES(?,?,?,?,?,?,?,?,NULL)', id, runId, kind, summary, JSON.stringify(detail), hash, 'pending', now());
    return this.getApproval(id)!;
  }
  getApproval(id: string) { return this.one<ApprovalRow>('SELECT * FROM approval WHERE id=?', id); }
  listApprovals(state?: string) { return state ? this.all<ApprovalRow>('SELECT * FROM approval WHERE state=? ORDER BY created_at', state) : this.all<ApprovalRow>('SELECT * FROM approval ORDER BY created_at DESC LIMIT 200'); }
  decideApproval(id: string, state: 'approved' | 'denied') { this.run("UPDATE approval SET state=?, decided_at=? WHERE id=? AND state='pending'", state, now(), id); }
  expirePendingApprovals() { this.run("UPDATE approval SET state='denied', decided_at=? WHERE state='pending'", now()); }

  addAllow(projectId: string, argv: string[]) { this.run('INSERT OR IGNORE INTO allowlist VALUES(?,?,?)', projectId, JSON.stringify(argv), now()); }
  removeAllow(projectId: string, argv: string[]) { this.run('DELETE FROM allowlist WHERE project_id=? AND argv=?', projectId, JSON.stringify(argv)); }
  listAllow(projectId: string): string[][] { return this.all<{ argv: string }>('SELECT argv FROM allowlist WHERE project_id=?', projectId).map((r) => JSON.parse(r.argv) as string[]); }

  audit(runId: string | null, type: string, detail: unknown) { this.run('INSERT INTO audit_event(run_id,type,detail,created_at) VALUES(?,?,?,?)', runId, type, JSON.stringify(detail).slice(0, 4000), now()); }
  listAudit(runId: string) { return this.all<{ id: number; type: string; detail: string; created_at: string }>('SELECT id,type,detail,created_at FROM audit_event WHERE run_id=? ORDER BY id', runId); }
}
