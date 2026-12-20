import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { digest, uid, sealPolicy, atomicJson, LOCK_PATH } from '../dist/packages/contracts/src/index.js';
import { definitionDigest } from '../dist/packages/checks/src/index.js';
import { Store, worktreeId } from '../dist/packages/state/src/index.js';
import { Engine } from '../dist/packages/engine/src/index.js';
export function fixture(options = {}) {
  const root = mkdtempSync(join(tmpdir(), 'dc-rules-test-'));
  const git = (...args) => execFileSync('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...args], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const write = (p, text) => { mkdirSync(join(root, p, '..'), { recursive: true }); writeFileSync(join(root, p), text); };
  git('init', '-q'); git('config', 'user.name', 'Fixture'); git('config', 'user.email', 'fixture@example.invalid');
  write('AGENTS.md', '- When changing authentication code, run node check.mjs before finishing.\n- Never edit src/generated/ directly.\n- Ask before adding dependencies.\n- Use pnpm for package management.\n');
  write('package.json', JSON.stringify({ name: 'fixture', private: true, scripts: { test: 'node --test auth.test.mjs' } }));
  write('src/auth/session.ts', 'export const accepted = false;\n');
  write('src/generated/schema.ts', 'export const schema = 1;\n');
  write('check.mjs', 'console.log("checked");\n');
  write('auth.test.mjs', 'import {test} from "node:test"; import assert from "node:assert/strict"; test("auth",()=>assert.ok(true));\n');
  git('add', '.'); git('commit', '-qm', 'baseline');
  const source = (line) => ({ path: 'AGENTS.md', line, endLine: line, digest: digest(readFileSync(join(root, 'AGENTS.md'))), text: readFileSync(join(root, 'AGENTS.md'), 'utf8').split('\n')[line - 1], heading: '', loadedBy: [] });
  const base = (id, line, paths, mode = 'guard') => ({ id, sources: [source(line)], paths, mode, hosts: ['codex', 'claude', 'pi'], ci: true });
  const rawCheck = { id: 'auth', executable: process.execPath, args: options.tap ? ['--test', '--test-reporter=' + (options.reporter ?? 'tap'), 'auth.test.mjs'] : ['check.mjs'], cwd: '.', timeoutMs: 3000, success: options.tap ? 'node_tap' : 'exit_code', volatile: [] };
  const check = { ...rawCheck, definition: definitionDigest(root, rawCheck) };
  const policy = sealPolicy({ schema: 1, compiler: 'templates.v1', reviewer: 'fixture', reviewedAt: new Date().toISOString(), rules: [
    { ...base('auth-tests', 1, ['src/auth/**'], 'assist'), template: 'check_after_change.v1', checkId: 'auth' },
    { ...base('generated', 2, ['src/generated/**']), template: 'protected_paths.v1' },
    { ...base('dependencies', 3, ['**/package.json']), template: 'dependency_approval.v1', includeDev: true },
    { ...base('pnpm', 4, ['**/package.json']), template: 'package_manager.v1', manager: 'pnpm' },
  ], checks: [check] });
  atomicJson(join(root, LOCK_PATH), policy); git('add', '.'); git('commit', '-qm', 'reviewed policy');
  const stateDir = mkdtempSync(join(tmpdir(), 'dc-rules-state-')); const store = new Store(join(stateDir, 'journal.sqlite')); store.activate(policy);
  const engine = new Engine(root, store); const taskId = uid(); let turnId = uid();
  const event = (phase, payload = {}, extra = {}) => ({ schema: 1, host: 'pi', hostVersion: '1.10.0', worktreeId: worktreeId(root), sessionId: 'session', taskId, turnId, eventId: uid(), phase, payload, ...extra });
  const start = () => engine.handle(event('request', { intent: 'work' }));
  const nextTurn = () => { turnId = uid(); };
  const close = () => { engine.close(); store.close(); rmSync(root, { recursive: true, force: true }); rmSync(stateDir, { recursive: true, force: true }); };
  return { root, stateDir, git, write, source, base, policy, check, store, engine, taskId, event, start, nextTurn, close };
}
