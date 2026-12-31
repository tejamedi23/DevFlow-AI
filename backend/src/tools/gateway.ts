import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import type { Store, ProjectRow } from '../store/db.js';
import type { ApprovalService } from '../approval/service.js';
import type { Config } from '../config.js';
import { resolveInWorkspace, validateRelPath } from './paths.js';
import { classifyCommand, sameArgv } from './policy.js';
import { DevFlowError } from '../util/errors.js';

const MAX_FILE = 512 * 1024;
const MAX_OUTPUT = 64 * 1024;
export interface CommandResult { exitCode: number | null; timedOut: boolean; output: string }

/** The single path from agents to the filesystem and the terminal. Every call is policy-checked and recorded. */
export class ToolGateway {
  constructor(private store: Store, private approvals: ApprovalService, private cfg: Config) {}

  private ws(project: ProjectRow) { fs.mkdirSync(project.workspace, { recursive: true }); return project.workspace; }

  listFiles(runId: string, project: ProjectRow): string[] {
    const root = this.ws(project), out: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (['.git', '.devflow', 'node_modules'].includes(e.name) || e.isSymbolicLink()) continue;
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p); else out.push(path.relative(root, p).split(path.sep).join('/'));
      }
    };
    walk(root);
    this.store.addToolCall(runId, 'list_files', {}, 'ok', `${out.length} files`);
    return out.sort();
  }

  readFile(runId: string, project: ProjectRow, rel: string, maxChars = 12_000): string | null {
    const p = resolveInWorkspace(this.ws(project), rel);
    if (!fs.existsSync(p)) return null;
    const st = fs.statSync(p);
    if (!st.isFile() || st.size > MAX_FILE) throw new DevFlowError('FILE_TOO_LARGE', `Cannot read ${rel}`, false, 400);
    this.store.addToolCall(runId, 'read_file', { path: rel }, 'ok');
    return fs.readFileSync(p, 'utf8').slice(0, maxChars);
  }

  /** Writes are allowed only after the plan was approved, or for the planning/doc steps the orchestrator marks as such. */
  writeFile(runId: string, project: ProjectRow, rel: string, content: string, opts: { planApproved: boolean }): void {
    if (!opts.planApproved) throw new DevFlowError('PLAN_NOT_APPROVED', 'Files cannot be written before the plan is approved', false, 403);
    if (Buffer.byteLength(content) > MAX_FILE) throw new DevFlowError('FILE_TOO_LARGE', `Refusing to write ${rel}: over ${MAX_FILE} bytes`, false, 400);
    const p = resolveInWorkspace(this.ws(project), rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    resolveInWorkspace(this.ws(project), rel); // re-check after directories exist
    const tmp = p + '.devflow-tmp';
    fs.writeFileSync(tmp, content, 'utf8');
    fs.renameSync(tmp, p);
    this.store.addToolCall(runId, 'write_file', { path: validateRelPath(rel), bytes: Buffer.byteLength(content) }, 'ok');
  }

  /** Runs an argv command in the workspace after policy and approval checks. No shell is involved. */
  async runCommand(runId: string, project: ProjectRow, argv: string[]): Promise<CommandResult> {
    const c = classifyCommand(argv);
    if (c.risk === 'denied') {
      this.store.addToolCall(runId, 'run_command', { argv }, 'denied', c.reason);
      throw new DevFlowError('COMMAND_DENIED', `Command not permitted: ${c.reason}`, false, 403);
    }
    const preApproved = c.risk === 'execute' && this.store.listAllow(project.id).some((a) => sameArgv(a, argv));
    if (!preApproved) {
      const { decision } = this.approvals.request(runId, c.risk, `Run: ${argv.join(' ')}`, { argv, cwd: project.workspace, risk: c.risk, reason: c.reason });
      if ((await decision) !== 'approved') {
        this.store.addToolCall(runId, 'run_command', { argv }, 'denied', 'user denied');
        throw new DevFlowError('APPROVAL_DENIED', `Command was not approved: ${argv.join(' ')}`, false, 403);
      }
    }
    const res = await this.spawnLimited(argv, this.ws(project));
    this.store.addToolCall(runId, 'run_command', { argv, preApproved }, res.timedOut ? 'timeout' : `exit ${res.exitCode}`, res.output.slice(-1500));
    return res;
  }

  private spawnLimited(argv: string[], cwd: string): Promise<CommandResult> {
    return new Promise((resolve) => {
      const env: NodeJS.ProcessEnv = { PATH: process.env.PATH, HOME: process.env.HOME, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, TMPDIR: process.env.TMPDIR, CI: '1' };
      const child = spawn(argv[0]!, argv.slice(1), { cwd, env, shell: false, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] });
      let out = '', timedOut = false, settled = false;
      const add = (b: Buffer) => { if (out.length < MAX_OUTPUT) out += b.toString('utf8'); };
      child.stdout.on('data', add); child.stderr.on('data', add);
      const kill = () => {
        try {
          if (process.platform === 'win32') spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
          else process.kill(-child.pid!, 'SIGKILL');
        } catch { /* already gone */ }
      };
      const timer = setTimeout(() => { timedOut = true; kill(); }, this.cfg.commandTimeoutMs);
      const done = (code: number | null, extra = '') => {
        if (settled) return; settled = true; clearTimeout(timer);
        resolve({ exitCode: code, timedOut, output: (out + extra).slice(0, MAX_OUTPUT) });
      };
      child.on('error', (e) => done(null, `\n[spawn error: ${e.message}]`));
      child.on('close', (code) => done(code));
    });
  }
}
