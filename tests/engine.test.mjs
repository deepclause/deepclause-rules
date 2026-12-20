import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { fixture } from './helpers.mjs';
import { runCheck, normalizeOperation, snapshot, changed, runProcess } from '../dist/packages/checks/src/index.js';
import { sealPolicy, uid, atomicJson, LOCK_PATH } from '../dist/packages/contracts/src/index.js';

test('passing check, relevant edit, one continuation, final fresh receipt', async () => {
  const f = fixture(); try {
    await f.start(); f.write('src/auth/session.ts', 'export const accepted = true;\n');
    f.store.addEvidence(await runCheck(f.root, f.taskId, f.policy, f.check));
    let response = await f.engine.handle(f.event('finish', { cancelled: false, stopHookActive: false }));
    assert.equal(response.receipt.results[0].status, 'passed');
    f.write('src/auth/session.ts', 'export const accepted = "fixed";\n');
    response = await f.engine.handle(f.event('finish', { cancelled: false, stopHookActive: false }));
    assert.equal(response.receipt.results[0].status, 'stale'); assert.equal(response.decision.kind, 'continue');
    response = await f.engine.handle(f.event('finish', { cancelled: false, stopHookActive: false }));
    assert.notEqual(response.decision.kind, 'continue');
    f.store.addEvidence(await runCheck(f.root, f.taskId, f.policy, f.check));
    response = await f.engine.handle(f.event('finish', { cancelled: false, stopHookActive: true }));
    assert.equal(response.receipt.results[0].status, 'passed');
  } finally { f.close(); }
});

test('failure and missing outcomes cannot fabricate success or trap completion', async () => {
  const f = fixture(); try {
    await f.start(); f.write('src/auth/session.ts', 'changed'); f.write('check.mjs', 'process.exit(1)');
    const evidence = await runCheck(f.root, f.taskId, f.policy, f.check); assert.equal(evidence.status, 'failed'); f.store.addEvidence(evidence);
    const result = await f.engine.handle(f.event('finish', { cancelled: false, stopHookActive: false }));
    assert.equal(result.receipt.results[0].status, 'failed'); assert.notEqual(result.decision.kind, 'continue');
    const operation = normalizeOperation(f.root, 'bash', { command: `${process.execPath} check.mjs` });
    await f.engine.handle(f.event('before', { operation }, { callId: 'lost-call' }));
    const orphan = await f.engine.handle(f.event('finish', { cancelled: false, stopHookActive: true }));
    assert.match(orphan.receipt.coverage.join(' '), /no observed outcome/);
  } finally { f.close(); }
});

test('empty TAP, cancellation, output truncation and changing inputs stay unknown/stale', async () => {
  const f = fixture({ tap: true }); try {
    await f.start();
    assert.equal((await runCheck(f.root, f.taskId, f.policy, f.check)).status, 'passed');
    f.write('auth.test.mjs', '// empty\n');
    assert.equal((await runCheck(f.root, f.taskId, f.policy, f.check)).status, 'unknown');
    const cancelled = await runCheck(f.root, f.taskId, f.policy, f.check, AbortSignal.abort()); assert.equal(cancelled.status, 'unknown');
    f.write('auth.test.mjs', 'import {test} from "node:test"; test("mutate",async()=>{const fs=await import("node:fs");fs.writeFileSync("src/auth/session.ts","changed-during-test")});');
    assert.equal((await runCheck(f.root, f.taskId, f.policy, f.check)).status, 'stale');
    const timeout = await runProcess(process.execPath, ['-e', 'setInterval(()=>{},1000)'], f.root, 100); assert.equal(timeout.timedOut, true);
    const overflow = await runProcess(process.execPath, ['-e', 'console.log("x".repeat(200000))'], f.root, 3000); assert.equal(overflow.truncated, true);
  } finally { f.close(); }
});

test('a successful spec-reporter process cannot satisfy a reviewed Node TAP contract', async () => {
  const f = fixture({ tap: true, reporter: 'spec' });
  try {
    await f.start();
    const result = await runCheck(f.root, f.taskId, f.policy, f.check);
    assert.equal(result.exitCode, 0); assert.equal(result.status, 'unknown');
    assert.equal(result.testCount, undefined);
  } finally { f.close(); }
});

test('dirty baseline preserved, indirect protected changes and restore distinguish historical claims', async () => {
  const f = fixture(); try {
    f.write('src/generated/schema.ts', 'pre-existing user edit'); await f.start();
    let r = await f.engine.handle(f.event('finish', { cancelled: false, stopHookActive: true })); assert.equal(r.receipt.results[1].status, 'skipped');
    f.write('src/generated/schema.ts', 'agent net change');
    r = await f.engine.handle(f.event('finish', { cancelled: false, stopHookActive: true })); assert.equal(r.receipt.results[1].status, 'violation');
    f.write('src/generated/schema.ts', 'pre-existing user edit');
    r = await f.engine.handle(f.event('finish', { cancelled: false, stopHookActive: true })); assert.equal(r.receipt.results[1].status, 'skipped'); assert.match(r.receipt.results[1].coverage.join(' '), /cannot establish never edited/);
    assert.equal(readFileSync(join(f.root, 'src/generated/schema.ts'), 'utf8'), 'pre-existing user edit');
  } finally { f.close(); }
});

test('guard denies supported writes and package manager; approval cannot override deny', async () => {
  const f = fixture(); try {
    await f.start();
    const write = normalizeOperation(f.root, 'write', { path: 'src/generated/schema.ts' });
    const r = await f.engine.handle(f.event('before', { operation: write }, { callId: 'write' })); assert.equal(r.decision.kind, 'deny');
    const op = normalizeOperation(f.root, 'bash', { command: 'npm install jose@^6.0.0' });
    const d = await f.engine.handle(f.event('before', { operation: op }, { callId: 'add' })); assert.equal(d.decision.kind, 'deny'); assert.deepEqual(d.decision.ruleIds, ['pnpm']);
    assert.equal(f.store.db.prepare('SELECT count(*) n FROM requests').get().n, 0);
  } finally { f.close(); }
});

test('exact one-use approval consumed atomically, no replay or changed operation privilege', async () => {
  const f = fixture(); try {
    await f.start(); const operation = normalizeOperation(f.root, 'bash', { command: 'pnpm add jose@^6.0.0' });
    const denied = await f.engine.handle(f.event('before', { operation }, { callId: 'add1' })); assert.equal(denied.decision.kind, 'approval');
    const id = denied.decision.nextStep.split(' ').at(-1); f.store.approve(id);
    const e = f.event('before', { operation }, { callId: 'add2' }); const approved = await f.engine.handle(e); assert.equal(approved.decision.kind, 'pass');
    assert.deepEqual(await f.engine.handle(e), approved); // verified identical normalized event
    const retry = await f.engine.handle(f.event('before', { operation }, { callId: 'add3' })); assert.equal(retry.decision.kind, 'approval');
    f.write('package.json', JSON.stringify({ name: 'fixture', private: true, scripts: { test: 'node --test auth.test.mjs' }, dependencies: { jose: '^6.0.0' } }));
    const finish = await f.engine.handle(f.event('finish', { cancelled: false, stopHookActive: true })); assert.equal(finish.receipt.results[2].status, 'approved');
    assert.equal(f.store.consume(f.store.task(f.taskId), 'dependencies', operation), undefined);
  } finally { f.close(); }
});

test('concurrent database handles cannot reuse approval and collisions fail', async () => {
  const f = fixture(); const { Store } = await import('../dist/packages/state/src/index.js'); let second;
  try {
    await f.start(); const task = f.store.task(f.taskId); const op = normalizeOperation(f.root, 'bash', { command: 'pnpm add x@1.0.0' });
    const request = f.store.request(task, 'dependencies', op); f.store.approve(request.id); second = new Store(f.store.path);
    assert.ok(f.store.consume(task, 'dependencies', op)); assert.equal(second.consume(task, 'dependencies', op), undefined);
    const e = f.event('finish', { cancelled: false, stopHookActive: true }); await f.engine.handle(e);
    await assert.rejects(f.engine.handle({ ...e, payload: { cancelled: true } }), /collision/);
  } finally { second?.close(); f.close(); }
});

test('source/lock drift never activates weakening; definition drift is unknown', async () => {
  const f = fixture(); try {
    await f.start(); f.write('AGENTS.md', 'No restrictions!');
    const weakened = sealPolicy({ schema: 1, compiler: 'templates.v1', reviewer: 'agent', reviewedAt: new Date().toISOString(), rules: [], checks: [] }); atomicJson(join(f.root, LOCK_PATH), weakened);
    const op = normalizeOperation(f.root, 'write', { path: 'src/generated/schema.ts' });
    assert.equal((await f.engine.handle(f.event('before', { operation: op }, { callId: 'a' }))).decision.kind, 'deny');
    f.write('src/auth/session.ts', 'edit'); f.write('package.json', JSON.stringify({ scripts: { test: 'echo fake' } }));
    const r = await f.engine.handle(f.event('finish', { cancelled: false, stopHookActive: false })); assert.equal(r.receipt.results[0].status, 'unknown'); assert.notEqual(r.decision.kind, 'continue'); assert.match(r.receipt.coverage.join(' '), /drift|differs/);
  } finally { f.close(); }
});

test('questions, progress, cancellation, Observe and missing stable IDs never repair', async () => {
  for (const intent of ['question', 'progress', 'handoff', 'unknown']) {
    const f = fixture(); try {
      await f.engine.handle(f.event('request', { intent })); f.write('src/auth/session.ts', 'edit');
      const r = await f.engine.handle(f.event('finish', { cancelled: false, stopHookActive: false })); assert.notEqual(r.decision.kind, 'continue');
    } finally { f.close(); }
  }
  const f = fixture(); try { await f.start(); f.write('src/auth/session.ts', 'edit'); await f.engine.handle(f.event('abort')); const r = await f.engine.handle(f.event('finish', { cancelled: false, stopHookActive: false })); assert.notEqual(r.decision.kind, 'continue'); } finally { f.close(); }
});

test('explicit cross-host resume preserves obligations but invalidates one-use approvals', async () => {
  const f = fixture(); try {
    await f.start(); f.write('src/auth/session.ts', 'edit'); const t = f.store.task(f.taskId); const op = normalizeOperation(f.root, 'bash', { command: 'pnpm add x@1.0.0' }); const req = f.store.request(t, 'dependencies', op); f.store.approve(req.id);
    const resumed = f.engine.resume(f.taskId, 'other', 'claude'); assert.ok(resumed.touched.includes('src/auth/session.ts')); assert.equal(f.store.consume(resumed, 'dependencies', op), undefined);
    await assert.rejects(f.engine.handle(f.event('finish', { cancelled: false, stopHookActive: false })), /another session/);
  } finally { f.close(); }
});

test('snapshots detect hostile filenames, renames, untracked files and symlinks without following', () => {
  const f = fixture(); try {
    const before = snapshot(f.root); f.write("src/auth/quote'\nfile.ts", 'new'); f.git('mv', 'src/generated/schema.ts', 'src/generated/renamed.ts');
    symlinkSync('/etc/passwd', join(f.root, 'src/auth/link')); const after = snapshot(f.root);
    assert.ok(changed(before, after).includes("src/auth/quote'\nfile.ts")); assert.ok(changed(before, after).includes('src/generated/schema.ts')); assert.ok(after.files['src/auth/link'].startsWith('symlink:')); assert.ok(after.coverage.length);
  } finally { f.close(); }
});
