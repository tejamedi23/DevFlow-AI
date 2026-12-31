import fs from 'node:fs';
import path from 'node:path';
import { DevFlowError } from '../util/errors.js';

const DENY_SEGMENTS = new Set(['.git', '.devflow', 'node_modules']);
const MAX_PATH = 200;

/** Syntactic check of a model-supplied relative path. Throws on anything suspicious. */
export function validateRelPath(rel: string): string {
  if (typeof rel !== 'string' || rel.length === 0 || rel.length > MAX_PATH) throw bad(rel, 'empty or too long');
  if (rel.includes('\0')) throw bad(rel, 'contains NUL');
  const norm = rel.replace(/\\/g, '/');
  if (norm.startsWith('/') || /^[a-zA-Z]:/.test(norm) || norm.startsWith('~')) throw bad(rel, 'absolute paths are not allowed');
  const parts = norm.split('/').filter((p) => p !== '' && p !== '.');
  if (parts.length === 0) throw bad(rel, 'empty');
  for (const p of parts) {
    if (p === '..') throw bad(rel, 'parent traversal');
    if (DENY_SEGMENTS.has(p)) throw bad(rel, `'${p}' is protected`);
    if (/^\.env(\.|$)/i.test(p) && p !== '.env.example') throw bad(rel, 'secret files are protected');
  }
  return parts.join('/');
}

const bad = (rel: string, why: string) => new DevFlowError('PATH_DENIED', `Path rejected (${why}): ${JSON.stringify(rel)}`, false, 400);

/** Resolves a relative path inside the workspace, following symlinks, and verifies containment. */
export function resolveInWorkspace(root: string, rel: string): string {
  const clean = validateRelPath(rel);
  const realRoot = fs.realpathSync(root);
  const target = path.resolve(realRoot, clean);
  // Walk up to the deepest existing ancestor, resolve its real path, and check containment.
  let probe = target;
  while (!fs.existsSync(probe)) {
    const parent = path.dirname(probe);
    if (parent === probe) break;
    probe = parent;
  }
  const realProbe = fs.realpathSync(probe);
  const rootWithSep = realRoot.endsWith(path.sep) ? realRoot : realRoot + path.sep;
  if (realProbe !== realRoot && !realProbe.startsWith(rootWithSep)) throw bad(rel, 'resolves outside the workspace');
  if (fs.existsSync(target) && fs.lstatSync(target).isSymbolicLink()) throw bad(rel, 'symlink targets are not allowed');
  return target;
}
