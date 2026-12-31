import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { validate, parseJson } from '../src/util/schema.js';
import { validateRelPath, resolveInWorkspace } from '../src/tools/paths.js';
import { classifyCommand } from '../src/tools/policy.js';
import { checkPlan, topoOrder } from '../src/agents/runner.js';
import { planSchema, changeSetSchema } from '../../shared/contracts.js';
import { loadConfig } from '../src/config.js';

test('schema: accepts valid and reports precise errors', () => {
  assert.deepEqual(validate(changeSetSchema, { notes: '', files: [{ path: 'a.js', content: 'x' }] }), []);
  const errs = validate(changeSetSchema, { files: [{ path: '' }] });
  assert.ok(errs.some((e) => e.includes('$.notes: missing')));
  assert.ok(errs.some((e) => e.includes('files[0].content: missing')));
  assert.ok(errs.some((e) => e.includes('files[0].path: too short')));
});

test('parseJson tolerates code fences but rejects prose', () => {
  assert.deepEqual(parseJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.throws(() => parseJson('Sure! here you go'));
});

test('paths: traversal, absolute, protected and secret paths are rejected', () => {
  for (const bad of ['../x', 'a/../../x', '/etc/passwd', 'C:\\Windows\\x', '~/x', '.git/config', 'a/.git/x', '.env', '.env.local', 'node_modules/x/y.js', '', 'a\0b', '.devflow/db'])
    assert.throws(() => validateRelPath(bad), { code: 'PATH_DENIED' }, bad);
  assert.equal(validateRelPath('./src//a.js'), 'src/a.js');
  assert.equal(validateRelPath('.env.example'), '.env.example');
});

test('paths: symlinks cannot escape the workspace', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-')), outside = fs.mkdtempSync(path.join(os.tmpdir(), 'out-'));
  try {
    // Directory junctions need no special privilege on Windows; elsewhere this is an ordinary symlink.
    fs.symlinkSync(outside, path.join(root, 'link'), process.platform === 'win32' ? 'junction' : 'dir');
    assert.throws(() => resolveInWorkspace(root, 'link/evil.txt'), { code: 'PATH_DENIED' });
    assert.ok(resolveInWorkspace(root, 'new/dir/ok.js').startsWith(fs.realpathSync(root)));
    // File symlinks need admin rights or Developer Mode on Windows; skip that part when the OS refuses.
    fs.writeFileSync(path.join(outside, 'f.txt'), 'x');
    try { fs.symlinkSync(path.join(outside, 'f.txt'), path.join(root, 'f.txt')); }
    catch (e) { if ((e as NodeJS.ErrnoException).code === 'EPERM') return; throw e; }
    assert.throws(() => resolveInWorkspace(root, 'f.txt'), { code: 'PATH_DENIED' });
  } finally { fs.rmSync(root, { recursive: true, force: true }); fs.rmSync(outside, { recursive: true, force: true }); }
});

test('policy: classification', () => {
  const r = (a: string[]) => classifyCommand(a).risk;
  assert.equal(r(['node', '--test']), 'execute');
  assert.equal(r(['npm', 'test']), 'execute');
  assert.equal(r(['python3', '-m', 'unittest']), 'execute');
  assert.equal(r(['npm', 'install']), 'external');
  assert.equal(r(['git', 'push']), 'external');
  assert.equal(r(['npx', 'something']), 'external');
  for (const bad of [['rm', '-rf', '/'], ['bash', '-c', 'x'], ['curl', 'http://x'], ['node', '-e', 'x'], ['/bin/ls'], ['python3', '-c', 'x'], ['unknowntool'], [], ['npm', 'config', 'set']])
    assert.equal(r(bad as string[]), 'denied', JSON.stringify(bad));
});

test('plan checks: cycles, unknown deps, bad paths and bad test commands', () => {
  const ok = { architecture: 'a', testCommand: ['node', '--test'], tasks: [{ id: 'T1', title: 't', description: 'd', files: ['a.js'], dependsOn: [] }, { id: 'T2', title: 't', description: 'd', files: ['b.js'], dependsOn: ['T1'] }] };
  assert.deepEqual(validate(planSchema, ok), []);
  assert.deepEqual(checkPlan(ok), []);
  assert.deepEqual(topoOrder(ok.tasks).map((t) => t.id), ['T1', 'T2']);
  assert.ok(checkPlan({ ...ok, tasks: [{ ...ok.tasks[0]!, dependsOn: ['T2'] }, ok.tasks[1]!] }).some((e) => e.includes('cycle')));
  assert.ok(checkPlan({ ...ok, tasks: [{ ...ok.tasks[0]!, dependsOn: ['T9'] }] }).some((e) => e.includes('unknown task')));
  assert.ok(checkPlan({ ...ok, tasks: [{ ...ok.tasks[0]!, files: ['../x'] }] }).length > 0);
  assert.ok(checkPlan({ ...ok, testCommand: ['npm', 'install'] }).some((e) => e.includes('testCommand')));
});

test('config: refuses non-loopback Ollama hosts', () => {
  assert.throws(() => loadConfig({ OLLAMA_HOST: 'http://10.0.0.5:11434' }), { code: 'NOT_LOCAL' });
  assert.throws(() => loadConfig({ OLLAMA_HOST: 'https://ollama.com' }), { code: 'NOT_LOCAL' });
  assert.equal(loadConfig({}).ollamaUrl, 'http://127.0.0.1:11434');
});
