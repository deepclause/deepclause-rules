import { execFileSync, spawn } from 'node:child_process';
import { readFileSync, lstatSync, readlinkSync, existsSync, realpathSync, openSync, readSync, closeSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, relative, join, delimiter, isAbsolute, basename } from 'node:path';
import { digest, inside, matches, uid, type Check, type Operation, type Policy, type Rule } from '../../contracts/src/index.js';

export function git(root: string, args: string[]): Buffer {
  return execFileSync('git', ['-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null', ...args], { cwd: root, encoding: 'buffer', maxBuffer: 16 * 1024 * 1024, timeout: 10000, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_CONFIG_COUNT: '0', GIT_OPTIONAL_LOCKS: '0', GIT_EXTERNAL_DIFF: '' } });
}
export function gitRoot(cwd: string): string { return realpathSync(git(cwd, ['rev-parse', '--show-toplevel']).toString().trim()); }
export type Manifest = { dependencies: Record<string, string>; devDependencies: Record<string, string>; optionalDependencies: Record<string, string>; peerDependencies: Record<string, string>; scripts: Record<string, string>; packageManager?: string };
export interface Snapshot { digest: string; head: string; index: string; files: Record<string, string>; manifests: Record<string, Manifest>; capturedAt: number; coverage: string[] }
const manifestKeys = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies', 'scripts'] as const;
export function manifest(value: unknown): Manifest {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid package manifest');
  const raw = value as Record<string, unknown>; const out = {} as Manifest;
  for (const key of manifestKeys) {
    const input = raw[key] ?? {};
    if (!input || typeof input !== 'object' || Array.isArray(input) || Object.values(input).some(v => typeof v !== 'string')) throw new Error(`Invalid manifest ${key}`);
    out[key] = Object.fromEntries(Object.entries(input).map(([name, value]) => [name, key === 'scripts' ? digest(value) : typeof value === 'string' && /^[a-zA-Z0-9^~<>=.*+| -]+$/.test(value) ? value : 'unsupported:' + digest(value)]));
  }
  if (typeof raw.packageManager === 'string') out.packageManager = raw.packageManager;
  return out;
}
export function snapshot(root: string, volatile: string[] = []): Snapshot {
  const files: Record<string, string> = Object.create(null); const manifests: Record<string, Manifest> = Object.create(null); const coverage: string[] = [];
  const names = [...new Set(git(root, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']).toString('utf8').split('\0').filter(Boolean))].sort();
  if (names.length > 20000) throw new Error('Snapshot exceeds 20000 files; evidence unavailable');
  let total = 0;
  for (const name of names) {
    if (matches(name, volatile)) continue;
    const lexical = resolve(root, name); if (relative(root, lexical).startsWith('..')) throw new Error('Git path escapes root');
    let st;
    try { st = lstatSync(lexical); } catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') { files[name] = 'deleted'; continue; } throw e; }
    if (st.isSymbolicLink()) { inside(root, relative(root, resolve(lexical, '..'))); files[name] = 'symlink:' + digest(readlinkSync(lexical)); coverage.push(`Symlink content not followed: ${name}`); continue; }
    if (!st.isFile()) { files[name] = 'unsupported'; coverage.push(`Submodule or non-file input unsupported: ${name}`); continue; }
    inside(root, name);
    if (st.size > 8 * 1024 * 1024 || (total += st.size) > 128 * 1024 * 1024) throw new Error('Snapshot exceeds byte limits; evidence unavailable');
    const bytes = readFileSync(lexical); const after = lstatSync(lexical);
    if (st.ino !== after.ino || st.mtimeMs !== after.mtimeMs || st.size !== after.size) throw new Error('Workspace changed during snapshot');
    files[name] = `${st.mode & 0o111}:${digest(bytes)}`;
    if (name === 'package.json' || name.endsWith('/package.json')) manifests[name] = manifest(JSON.parse(bytes.toString('utf8')));
  }
  let head = '';
  try { head = git(root, ['rev-parse', '--verify', '--quiet', 'HEAD']).toString().trim(); }
  catch (error) {
    if ((error as { status?: number }).status !== 1) throw error;
    const branch = git(root, ['symbolic-ref', '--quiet', 'HEAD']).toString().trim();
    if (!branch.startsWith('refs/heads/')) throw error;
    try { git(root, ['show-ref', '--verify', '--quiet', branch]); }
    catch (missing) { if ((missing as { status?: number }).status !== 1) throw missing; head = 'unborn:' + branch; }
    if (!head) throw error; // A present but unreadable commit is not an unborn branch.
  }
  const index = digest(git(root, ['ls-files', '--stage', '-z']));
  return { digest: digest({ files, head, index, node: process.version, executable: process.execPath }), files, manifests, head, index, capturedAt: Date.now(), coverage };
}
export function changed(before: Snapshot, after: Snapshot): string[] { return [...new Set([...Object.keys(before.files), ...Object.keys(after.files)])].filter(p => before.files[p] !== after.files[p]).sort(); }
export function executablePath(executable: string): string {
  if (isAbsolute(executable)) { if (!existsSync(executable)) throw new Error('Check executable unavailable'); return realpathSync(executable); }
  if (executable.includes('/') || executable.includes('\\')) throw new Error('Check executable must be a PATH name or an absolute path');
  const found = (process.env.PATH ?? '').split(delimiter).map(p => join(p, executable)).find(p => existsSync(p) && lstatSync(p).isFile() || existsSync(p) && lstatSync(p).isSymbolicLink());
  if (!found) throw new Error(`Check executable unavailable: ${executable}`); return realpathSync(found);
}
const executableDigests = new Map<string, string>();
function executableDigest(path: string): string {
  const stat = lstatSync(path, { bigint: true }); const key = `${path}:${stat.ino}:${stat.size}:${stat.mtimeNs}:${stat.ctimeNs}`;
  const cached = executableDigests.get(key); if (cached) return cached;
  const hash = createHash('sha256'); const fd = openSync(path, 'r'); const buffer = Buffer.allocUnsafe(1024 * 1024);
  try { let bytes; while ((bytes = readSync(fd, buffer, 0, buffer.length, null)) > 0) hash.update(buffer.subarray(0, bytes)); }
  finally { closeSync(fd); }
  const value = hash.digest('hex'); executableDigests.set(key, value); return value;
}
export function definitionDigest(root: string, check: Pick<Check, 'executable' | 'args' | 'cwd' | 'success' | 'volatile' | 'timeoutMs'>, inputs?: Snapshot): string {
  inside(root, check.cwd);
  const s = inputs ?? snapshot(root);
  const configs = Object.fromEntries(Object.entries(s.files).filter(([p]) => /(^|\/)(package\.json|pnpm-lock\.yaml|package-lock\.json|yarn\.lock|bun\.lockb?|\.npmrc|pnpm-workspace\.yaml)$/.test(p)));
  const exec = executablePath(check.executable);
  return digest({ check: { executable: check.executable, args: check.args, cwd: check.cwd, success: check.success, volatile: check.volatile, timeoutMs: check.timeoutMs }, configs, executable: exec, executableDigest: executableDigest(exec), node: process.version });
}
export interface Evidence { id: string; taskId: string; checkId: string; definition: string; revision: string; before: string; after: string; status: 'passed' | 'failed' | 'stale' | 'unknown'; exitCode: number | null; testCount?: number; startedAt: number; finishedAt: number; checker: 'independent' | 'host-observed'; reason: string }
export async function runCheck(root: string, taskId: string, policy: Policy, check: Check, signal?: AbortSignal): Promise<Evidence> {
  if (definitionDigest(root, check) !== check.definition) throw new Error(`Check ${check.id} definition changed. Review before running.`);
  const before = snapshot(root, check.volatile); const startedAt = Date.now();
  const result = await runProcess(executablePath(check.executable), check.args, inside(root, check.cwd), check.timeoutMs, signal);
  const after = snapshot(root, check.volatile);
  const counts = [...result.output.matchAll(/^# tests (\d+)\s*$/gm)].map(m => Number(m[1]));
  const testCount = counts.length === 1 ? counts[0] : undefined;
  const tapFailure = /^# fail [1-9]\d*\s*$/m.test(result.output);
  const names = [...result.output.matchAll(/^\s*# Subtest: (.+)$/gm)].map(m => m[1]!);
  const explicitTests = names.some(name => !check.args.some(arg => name === arg || name === basename(arg)) && !/\.(?:[cm]?[jt]s|tsx)$/.test(name));
  const validTap = Boolean(testCount && /^# fail 0\s*$/m.test(result.output) && /^# pass [1-9]\d*\s*$/m.test(result.output) && !/^# cancelled [1-9]/m.test(result.output) && explicitTests);
  const status = before.digest !== after.digest ? 'stale' : result.cancelled || result.truncated || result.unavailable || result.timedOut ? 'unknown' : result.exitCode !== 0 || tapFailure ? 'failed' : check.success === 'node_tap' && !validTap ? 'unknown' : before.coverage.length || after.coverage.length ? 'unknown' : 'passed';
  const reason = status === 'passed' ? check.success === 'node_tap' ? `Node TAP reports ${testCount} tests, zero failures on this snapshot` : 'Reviewed command exited 0; test execution and adequacy not established' : status === 'stale' ? 'Inputs changed during check' : result.cancelled ? 'Cancelled' : result.timedOut ? 'Timed out' : result.truncated ? 'Output exceeded limit' : result.unavailable ? 'Executable unavailable' : status === 'failed' ? 'Check failed' : 'Missing test count or unsupported snapshot inputs';
  return { id: uid(), taskId, checkId: check.id, definition: check.definition, revision: policy.revision, before: before.digest, after: after.digest, status, exitCode: result.exitCode, ...(testCount !== undefined ? { testCount } : {}), startedAt, finishedAt: Date.now(), checker: 'independent', reason };
}
export interface ProcessResult { exitCode: number | null; output: string; cancelled: boolean; timedOut: boolean; truncated: boolean; unavailable: boolean }
export async function runProcess(executable: string, args: string[], cwd: string, timeoutMs: number, signal?: AbortSignal): Promise<ProcessResult> {
  if (signal?.aborted) return { exitCode: null, output: '', cancelled: true, timedOut: false, truncated: false, unavailable: false };
  return new Promise(resolveResult => {
    const env = { ...process.env }; delete env.NODE_TEST_CONTEXT;
    const child = spawn(executable, args, { cwd, env, shell: false, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] });
    let output = ''; let bytes = 0; let truncated = false; let timedOut = false; let cancelled = false; let unavailable = false;
    const kill = (): void => { try { if (process.platform !== 'win32' && child.pid) process.kill(-child.pid, 'SIGKILL'); else child.kill('SIGKILL'); } catch {} };
    const append = (data: Buffer): void => { bytes += data.length; if (bytes > 128 * 1024) { truncated = true; kill(); } else output += data.toString('utf8'); };
    child.stdout.on('data', append); child.stderr.on('data', append);
    const timer = setTimeout(() => { timedOut = true; kill(); }, timeoutMs);
    const abort = (): void => { cancelled = true; kill(); }; signal?.addEventListener('abort', abort, { once: true });
    child.on('error', () => { unavailable = true; });
    child.on('close', exitCode => { clearTimeout(timer); signal?.removeEventListener('abort', abort); resolveResult({ exitCode, output, cancelled, timedOut, truncated, unavailable }); });
  });
}
// Conservative shell subset. Unsupported syntax is coverage, never an inferred permission.
export function shellWords(command: string): string[] | undefined {
  if (command.length > 16000 || /[\n\r;&|<>`$(){}*?\[\]\\]/.test(command)) return;
  const parts = command.match(/"[^"\n]*"|'[^'\n]*'|[^\s"']+/g) ?? [];
  if (parts.join('').replace(/\s/g, '') !== command.replace(/\s/g, '')) return;
  return parts.map(p => p.startsWith('"') || p.startsWith("'") ? p.slice(1, -1) : p);
}
export function normalizeOperation(root: string, tool: string, input: Record<string, unknown>, readTargets = false): Operation {
  const base: Operation = { ...(readTargets ? { inputDigest: digest(input) } : {}), tool, kind: 'unknown', paths: [], argv: [], cwd: '.', packages: [], dependencyClass: 'unknown', coverage: [] };
  if (['read', 'Read', 'grep', 'find', 'ls', 'Glob', 'Grep'].includes(tool)) {
    if (!readTargets) return { ...base, kind: 'read' }; // Preserve archived observations.
    const path = input.path ?? input.file_path;
    if (typeof path !== 'string') return { ...base, kind: 'read', coverage: ['Read targets are not specified; files are not enumerated'] };
    const coverage = ['read', 'Read'].includes(tool) ? [] : ['Directory/pattern read target; actual files are not enumerated'];
    try { return { ...base, kind: 'read', paths: [relative(root, inside(root, path.replace(/^@/, ''))) || '.'], coverage }; }
    catch { return { ...base, kind: 'read', paths: [path], coverage: ['Read target outside supported non-symlink workspace boundary'] }; }
  }
  if (['write', 'edit', 'Write', 'Edit'].includes(tool)) {
    const path = input.path ?? input.file_path;
    if (typeof path !== 'string') return { ...base, coverage: ['Missing direct-write path'] };
    try { const p = relative(root, inside(root, path.replace(/^@/, ''))); return { ...base, kind: 'write', paths: [p] }; }
    catch { return { ...base, kind: 'write', paths: [path], coverage: ['Write target outside supported non-symlink workspace boundary'] }; }
  }
  if (['apply_patch', 'apply_patch_tool'].includes(tool)) {
    const patch = input.patch ?? input.input;
    if (typeof patch !== 'string') return { ...base, coverage: ['Unrecognized apply_patch input'] };
    const paths = [...patch.matchAll(/^\*\*\* (?:Add File|Update File|Delete File|Move to): (.+)$/gm)].map(m => m[1]!);
    if (!paths.length) return { ...base, coverage: ['Unrecognized apply_patch paths'] };
    try { return { ...base, kind: 'write', paths: paths.map(p => relative(root, inside(root, p))) }; }
    catch { return { ...base, kind: 'write', paths, coverage: ['Patch target outside supported workspace boundary'] }; }
  }
  if (!['bash', 'Bash', 'exec_command', 'shell_command'].includes(tool)) return { ...base, coverage: [`Unknown tool route: ${tool}`] };
  if (typeof input.command !== 'string') return { ...base, coverage: ['Command has no supported string input'] };
  const argv = shellWords(input.command);
  if (!argv?.length) return { ...base, kind: 'command', coverage: ['Compound or unsupported shell syntax; not intercepted'] };
  const cwdInput = input.cwd ?? input.workdir;
  let cwd = '.';
  try { if (typeof cwdInput === 'string') cwd = relative(root, inside(root, cwdInput)) || '.'; }
  catch { return { ...base, kind: 'command', argv, coverage: ['Command working directory outside supported workspace boundary'] }; }
  const manager = argv[0];
  if (!['npm', 'pnpm', 'yarn', 'bun'].includes(manager!)) return { ...base, kind: 'command', argv, cwd, coverage: ['Only simple direct package-manager commands are intercepted; arbitrary commands may write files'] };
  // Only this exact package-manager subset is normalized for approvals. Other flags stay unknown.
  const isAdd = (manager === 'npm' && ['install', 'i', 'add'].includes(argv[1]!)) || ['pnpm', 'yarn', 'bun'].includes(manager!) && argv[1] === 'add';
  const flags = argv.slice(2).filter(x => x.startsWith('-'));
  const packages = argv.slice(2).filter(x => !x.startsWith('-'));
  const knownFlags = ['-D', '--save-dev', '-P', '--save-prod', '--save', '-O', '--save-optional', '--peer'];
  const supported = flags.every(x => knownFlags.includes(x)) && packages.every(p => /^(?:@[a-z0-9_.-]+\/)?[a-z0-9_.-]+(?:@[a-z0-9^~<>=.*+-]+)?$/i.test(p));
  const cls = flags.some(x => ['-D', '--save-dev'].includes(x)) ? 'development' : flags.some(x => ['-O', '--save-optional'].includes(x)) ? 'optional' : flags.includes('--peer') ? 'peer' : 'production';
  return { ...base, kind: isAdd && packages.length && supported ? 'dependency' : 'command', argv, cwd, manager, packages: isAdd && supported ? packages : [], dependencyClass: isAdd && supported ? cls : 'unknown', coverage: isAdd && !supported ? [readTargets ? 'Unsupported package flags or workspace selection; event-only policies do not reconcile manifests' : 'Unsupported package flags or workspace selection; final manifests still reconciled'] : [] };
}
export interface ManifestAddition { path: string; name: string; range: string; dependencyClass: string }
export function manifestAdditions(before: Snapshot, after: Snapshot): ManifestAddition[] {
  const additions: ManifestAddition[] = [];
  for (const [path, m] of Object.entries(after.manifests)) for (const [key, cls] of [['dependencies', 'production'], ['devDependencies', 'development'], ['optionalDependencies', 'optional'], ['peerDependencies', 'peer']] as const) {
    for (const [name, range] of Object.entries(m[key])) if (before.manifests[path]?.[key]?.[name] !== range) additions.push({ path, name, range, dependencyClass: cls });
  }
  return additions;
}
export function packageSpec(spec: string): { name: string; range?: string } {
  const i = spec.lastIndexOf('@'); return i > 0 ? { name: spec.slice(0, i), range: spec.slice(i + 1) } : { name: spec };
}
// Failure handling only: identify a reviewed Guard boundary without asserting a violation.
// Unknown/custom routes and unrelated operations are not blanket-blocked.
export function coversGuardBoundary(policy: Policy, host: string, op: Operation): boolean {
  return policy.rules.some(rule => rule.mode === 'guard' && rule.hosts.includes(host as 'pi') && (
    rule.template === 'protected_paths.v1' && op.kind === 'write' && op.paths.some(p => matches(p, rule.paths)) ||
    rule.template === 'package_manager.v1' && Boolean(op.manager) && matches(join(op.cwd, 'package.json'), rule.paths) ||
    rule.template === 'dependency_approval.v1' && op.kind === 'dependency' && (rule.includeDev || op.dependencyClass !== 'development') && matches(join(op.cwd, 'package.json'), rule.paths)
  ));
}
export function scopePaths(rule: Rule, paths: string[]): string[] { return paths.filter(p => matches(p, rule.paths)); }
