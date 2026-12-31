import path from 'node:path';

// dist/backend/src -> repository root
const REPO_ROOT = path.resolve(import.meta.dirname, '../../../..');
import { DevFlowError } from './util/errors.js';

export interface Config {
  port: number;
  host: string;
  ollamaUrl: string;
  dataDir: string;
  workspacesRoot: string;
  keepAlive: string;
  minFreeMemMB: number;
  maxFixCycles: number;
  commandTimeoutMs: number;
  generationTimeoutMs: number;
  frontendDir: string;
}

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

export function assertLoopback(url: string): void {
  const u = new URL(url);
  if (!LOOPBACK.has(u.hostname)) {
    throw new DevFlowError('NOT_LOCAL', `OLLAMA_HOST must be a loopback address (got ${u.hostname}). DevFlowAI is local-only.`, false, 400);
  }
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const dataDir = path.resolve(env.DEVFLOW_DATA_DIR ?? path.join(REPO_ROOT, 'data'));
  const ollamaUrl = (env.OLLAMA_HOST ?? 'http://127.0.0.1:11434').replace(/\/$/, '');
  assertLoopback(ollamaUrl);
  return {
    port: Number(env.DEVFLOW_PORT ?? 3000),
    host: '127.0.0.1',
    ollamaUrl,
    dataDir,
    workspacesRoot: path.join(dataDir, 'workspaces'),
    keepAlive: env.DEVFLOW_KEEP_ALIVE ?? '5m',
    minFreeMemMB: Number(env.DEVFLOW_MIN_FREE_MEM_MB ?? 1500),
    maxFixCycles: Number(env.DEVFLOW_MAX_FIX_CYCLES ?? 3),
    commandTimeoutMs: Number(env.DEVFLOW_COMMAND_TIMEOUT_MS ?? 120_000),
    generationTimeoutMs: Number(env.DEVFLOW_GENERATION_TIMEOUT_MS ?? 600_000),
    frontendDir: path.resolve(env.DEVFLOW_FRONTEND_DIR ?? path.join(REPO_ROOT, 'frontend')),
  };
}
