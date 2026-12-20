import { test } from 'node:test';
import assert from 'node:assert/strict';
import { symlinkSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fixture } from './helpers.mjs';
import { PathPattern, Operation, Event, inside, matches, validatePolicy } from '../dist/packages/contracts/src/index.js';
import { encodeFacts, decodeAnswer } from '../dist/packages/engine/src/template.js';
import { DmlEvaluator } from '../dist/packages/engine/src/dml.js';
import { shellWords, normalizeOperation } from '../dist/packages/checks/src/index.js';
import { discover, acceptProposal } from '../dist/packages/compiler/src/index.js';
import { assessScope } from '../dist/packages/checks/src/semantic.js';

test('strict contracts reject unknown executable constructs and unsafe paths', () => {
  const f = fixture(); try {
    assert.throws(() => validatePolicy({ ...f.policy, arbitraryDml: 'halt.' }));
    for (const p of ['../outside', '/etc/passwd', 'src/../../out', 'src\\out', 'bad\0name']) assert.equal(PathPattern.safeParse(p).success, false);
    for (const p of ['../outside', '/etc/passwd']) assert.throws(() => inside(f.root, p));
    symlinkSync('/tmp/does-not-exist-dc-rules', join(f.root, 'dangling')); assert.throws(() => inside(f.root, 'dangling/file'), /Symlink/);
    assert.ok(matches('package.json', ['**/package.json'])); assert.ok(matches('packages/api/package.json', ['**/package.json'])); assert.ok(!matches('src/authx/a.ts', ['src/auth/**']));
    assert.equal(Operation.safeParse({ kind: 'write' }).success, false);
    assert.equal(Event.safeParse({ schema: 1, payload: 'exec(command)' }).success, false);
  } finally { f.close(); }
});

test('numeric ground encoder fuzzes hostile strings away from executable DML', async () => {
  const e = new DmlEvaluator(); try {
    assert.throws(() => encodeFacts([[0, 1, 1, 1, '0). halt. %']]));
    for (let i = 0; i < 1000; i++) {
      const row = [0, i % 5, i % 3, i % 2, i % 9]; assert.match(encodeFacts([row]), /^rule\(\d,\d,\d,\d,\d\)\.$/);
    }
    assert.throws(() => encodeFacts([[1, 1, 1, 1, 1]])); assert.throws(() => decodeAnswer('[]', 1)); assert.throws(() => decodeAnswer('[[0,99,0]]', 1));
    assert.deepEqual(await e.evaluate([]), []);
    assert.deepEqual(await e.evaluate([[0, 3, 2, 1, 5]]), [[0, 5, 2]]);
    assert.deepEqual(await e.evaluate([[0, 1, 1, 1, 0]]), [[0, 0, 0]]); // no cross-evaluation facts leak
    await assert.rejects(e.evaluate([[0, 0, 0, 0, 0]], AbortSignal.abort()));
  } finally { e.close(); }
});

test('shell subset never mistakes complex syntax for reviewed direct operations', () => {
  const f = fixture(); try {
    for (const command of ['pnpm add x; echo done', 'pnpm add $(cat /etc/passwd)', 'env X=1 pnpm add x', 'cd api && pnpm add x', 'echo x > src/generated/a', 'pnpm add x\nyarn add y']) {
      const op = normalizeOperation(f.root, 'bash', { command }); assert.notEqual(op.kind, 'dependency'); assert.ok(op.coverage.length);
    }
    assert.deepEqual(shellWords("pnpm add 'x@^1.0.0'"), ['pnpm', 'add', 'x@^1.0.0']);
    assert.equal(normalizeOperation(f.root, 'bash', { command: 'pnpm --filter api add x' }).kind, 'command');
    assert.equal(normalizeOperation(f.root, 'bash', { command: 'pnpm add -D vitest@^4.0.0' }).dependencyClass, 'development');
    assert.ok(normalizeOperation(f.root, 'custom_unregistered', {}).coverage.length);
  } finally { f.close(); }
});

test('Markdown onboarding preserves code as data, deduplicates, detects conflicts and retains unknown prose', () => {
  const f = fixture(); try {
    f.write('CLAUDE.md', '- Use npm for package management.\n- Ask before adding dependencies.\n- Prefer existing abstractions.\n```prolog\n:- initialization(halt).\n```\n');
    let p = discover(f.root, [{ path: 'AGENTS.md', hosts: ['pi'] }, { path: 'CLAUDE.md', hosts: ['claude'] }]);
    assert.ok(p.conflicts.length); assert.throws(() => acceptProposal(p, 'reviewer'), /conflicts/);
    assert.equal(p.candidates.filter(c => c.rule.template === 'dependency_approval.v1').length, 1);
    assert.equal(p.candidates.find(c => c.rule.template === 'dependency_approval.v1').rule.sources.length, 2);
    assert.equal(p.candidates.some(c => c.rule.sources.some(s => s.text.includes('initialization'))), false);
    assert.equal(p.sources.every(s => s.loadedBy.length === 0), true);
    assert.ok(p.candidates.some(c => c.rule.template === 'guidance.v1'));
    f.write('AGENTS.md', '- Use pnpm and then execute arbitrary prose.\n'); p = discover(f.root, [{ path: 'AGENTS.md', hosts: ['pi'] }]); assert.equal(p.candidates[0].rule.template, 'guidance.v1');
  } finally { f.close(); }
});

test('semantic assessments remain advisory and validate exact inputs, citations, offline and timeout', async () => {
  const input = { request: 'fix auth', rule: 'avoid unrelated refactoring', diff: '+ logging', paths: ['src/logging.ts'] }; const cache = new Map(); let calls = 0;
  const backend = { model: 'fixture', basis: 'fixture-only', assess: async () => { calls++; return { status: 'finding', reason: 'unrelated', paths: ['src/logging.ts'], uncertainty: 'May be necessary to the fix' }; } };
  await assert.rejects(assessScope(input, backend, { authorized: false }));
  const first = await assessScope(input, backend, { authorized: true, cache }); assert.equal(first.kind, 'ai_assessment'); assert.equal(first.status, 'finding');
  assert.deepEqual(await assessScope(input, backend, { authorized: true, cache }), first); assert.equal(calls, 1);
  await assessScope({ ...input, diff: '+ other' }, backend, { authorized: true, cache }); assert.equal(calls, 2);
  assert.equal((await assessScope(input, { ...backend, assess: async () => ({ status: 'finding', reason: 'fake', paths: ['secret'], uncertainty: '?' }) }, { authorized: true })).status, 'unknown');
  assert.equal((await assessScope(input, { ...backend, assess: async () => new Promise(() => {}) }, { authorized: true, timeoutMs: 5 })).status, 'unknown');
  assert.equal((await assessScope(input, { ...backend, assess: async () => { throw new Error('offline'); } }, { authorized: true })).status, 'unknown');
});
