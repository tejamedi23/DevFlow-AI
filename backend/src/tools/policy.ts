import path from 'node:path';

export type Risk = 'execute' | 'external' | 'denied';
export interface Classification { risk: Risk; reason: string }

const DENIED_EXE = new Set(['rm', 'rmdir', 'del', 'rd', 'format', 'mkfs', 'dd', 'sudo', 'su', 'chmod', 'chown', 'sh', 'bash', 'zsh', 'fish', 'cmd', 'powershell', 'pwsh',
  'curl', 'wget', 'ssh', 'scp', 'nc', 'ncat', 'telnet', 'kill', 'killall', 'taskkill', 'shutdown', 'reboot', 'reg', 'sc']);
const KNOWN_EXE = new Set(['node', 'npm', 'python', 'python3', 'tsc', 'pytest', 'go', 'cargo', 'make']);
const EXTERNAL_NPM = new Set(['install', 'i', 'ci', 'add', 'update', 'publish', 'exec', 'x', 'create', 'init', 'link', 'login', 'adduser', 'audit', 'outdated']);

/** Classifies an argv array. Commands are never passed through a shell, so metacharacters are inert. */
export function classifyCommand(argv: string[]): Classification {
  if (!Array.isArray(argv) || argv.length === 0 || argv.some((a) => typeof a !== 'string' || a.includes('\0'))) return { risk: 'denied', reason: 'invalid command' };
  const exe = path.basename(argv[0]!).toLowerCase().replace(/\.(exe|cmd|bat)$/, '');
  const rest = argv.slice(1);
  if (argv[0]!.includes('/') || argv[0]!.includes('\\')) return { risk: 'denied', reason: 'executables must be given by name, not path' };
  if (DENIED_EXE.has(exe)) return { risk: 'denied', reason: `'${exe}' is not permitted` };
  if (['npx', 'pnpm', 'yarn', 'bunx', 'pip', 'pip3', 'git', 'docker', 'gh', 'brew', 'apt', 'apt-get', 'winget'].includes(exe)) return { risk: 'external', reason: `'${exe}' may use the network or change the system` };
  if (!KNOWN_EXE.has(exe)) return { risk: 'denied', reason: `'${exe}' is not a recognised build/test tool` };
  if (exe === 'node' && rest.some((a) => ['-e', '--eval', '-p', '--print', '-r', '--require', '--import'].includes(a))) return { risk: 'denied', reason: 'inline code evaluation is not permitted' };
  if ((exe === 'python' || exe === 'python3') && rest.some((a) => a === '-c')) return { risk: 'denied', reason: 'inline code evaluation is not permitted' };
  if (exe === 'npm' && rest[0] && EXTERNAL_NPM.has(rest[0])) return { risk: 'external', reason: `'npm ${rest[0]}' uses the network` };
  if (exe === 'npm' && !['test', 't', 'run', 'run-script'].includes(rest[0] ?? '')) return { risk: 'denied', reason: 'only npm test / npm run <script> are permitted' };
  if (['go', 'cargo'].includes(exe) && !['test', 'build', 'vet', 'check', 'fmt'].includes(rest[0] ?? '')) return { risk: 'denied', reason: `only '${exe} test/build/vet/check/fmt' are permitted` };
  return { risk: 'execute', reason: 'runs model-written code on this machine' };
}

export const sameArgv = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
