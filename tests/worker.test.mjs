import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, chmodSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { LocalEvaluator } from '../dist/packages/engine/src/local-worker.js';
import { Store } from '../dist/packages/state/src/index.js';
import { Engine } from '../dist/packages/engine/src/index.js';
import { fixture } from './helpers.mjs';

test('private warm socket serializes clients and resets all policy facts', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'dc-rules-socket-')); const e = new LocalEvaluator(directory);
  try {
    const cold = await e.evaluate([[0, 1, 1, 1, 3]]); assert.deepEqual(cold, [[0, 3, 4]]);
    const started = performance.now(); assert.deepEqual(await new LocalEvaluator(directory).evaluate([[0, 3, 2, 1, 5]]), [[0, 5, 2]]); assert.ok(performance.now() - started < 3000);
    const results = await Promise.all(Array.from({ length: 8 }, (_, i) => new LocalEvaluator(directory).evaluate([[0, 1, 1, 1, i % 2]])));
    results.forEach((r, i) => assert.equal(r[0][1], i % 2));
    await assert.rejects(e.evaluate([[0, 1, 1, 1, 1]], AbortSignal.abort()));
    chmodSync(directory, 0o755); await assert.rejects(e.evaluate([]), /private/); chmodSync(directory, 0o700);
  } finally {
    // The service is shared and deliberately owns its 30s idle lifetime. Removing the
    // socket doesn't grant another client access or force-kill unrelated work.
    e.close(); rmSync(directory, { recursive: true, force: true });
  }
});

test('restart retains pending obligations and orphaned calls without fabricated success', async () => {
  const f = fixture(); let reopened; let engine;
  try {
    await f.start(); f.write('src/auth/session.ts', 'edit');
    await f.engine.handle(f.event('before', { operation: { tool: 'bash', kind: 'command', paths: [], argv: [process.execPath, 'check.mjs'], cwd: '.', packages: [], dependencyClass: 'unknown', coverage: [] } }, { callId: 'orphan' }));
    f.engine.close(); reopened = new Store(f.store.path); engine = new Engine(f.root, reopened);
    const r = await engine.handle(f.event('finish', { cancelled: false, stopHookActive: true })); assert.equal(r.receipt.results[0].status, 'pending'); assert.match(r.receipt.coverage.join(' '), /no observed outcome/);
  } finally { engine?.close(); reopened?.close(); f.close(); }
});

test('independent worktree journals do not merge sessions, snapshots or approvals', async () => {
  const one = fixture(); const two = fixture();
  try {
    await one.start(); await two.start(); one.write('src/auth/session.ts', 'only first');
    const a = await one.engine.handle(one.event('finish', { cancelled: false, stopHookActive: true })); const b = await two.engine.handle(two.event('finish', { cancelled: false, stopHookActive: true }));
    assert.equal(a.receipt.results[0].status, 'pending'); assert.equal(b.receipt.results[0].status, 'skipped'); assert.notEqual(a.receipt.worktreeId, b.receipt.worktreeId);
    await assert.rejects(two.engine.handle(one.event('finish', { cancelled: false, stopHookActive: true })), /identity/);
  } finally { one.close(); two.close(); }
});
