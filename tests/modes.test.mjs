import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { fixture } from './helpers.mjs';
import { sealPolicy, atomicJson, LOCK_PATH } from '../dist/packages/contracts/src/index.js';
import { normalizeOperation, coversGuardBoundary } from '../dist/packages/checks/src/index.js';
import { handleNative, fixtureVersions } from '../dist/packages/adapters/native.js';

for (const mode of ['observe', 'assist']) test(`${mode} does not deny tools, ask authoritative approvals or broaden permissions`, async () => {
  const f = fixture(); try {
    const { revision, ...body } = f.policy; const p = sealPolicy({ ...body, rules: body.rules.map(r => ({ ...r, mode })) }); atomicJson(join(f.root, LOCK_PATH), p); f.store.activate(p);
    await f.start();
    for (const [callId, tool, input] of [['write', 'write', { path: 'src/generated/schema.ts' }], ['package', 'bash', { command: 'npm add jose@^6.0.0' }]]) {
      const r = await f.engine.handle(f.event('before', { operation: normalizeOperation(f.root, tool, input) }, { callId })); assert.notEqual(r.decision.kind, 'deny'); assert.notEqual(r.decision.kind, 'approval');
    }
    f.write('src/auth/session.ts', 'edit'); const finish = await f.engine.handle(f.event('finish', { cancelled: false, stopHookActive: false }));
    assert.equal(finish.decision.kind === 'continue', mode === 'assist'); assert.equal(finish.receipt.results[0].required, mode === 'assist');
    assert.equal(f.store.db.prepare('SELECT count(*) n FROM requests').get().n, 0);
  } finally { f.close(); }
});

test('Guard is host/scoped; evaluation errors are never blanket authority', async () => {
  const f = fixture(); try {
    const direct = normalizeOperation(f.root, 'write', { path: 'src/generated/schema.ts' });
    const read = normalizeOperation(f.root, 'read', { path: 'src/generated/schema.ts' });
    assert.ok(coversGuardBoundary(f.policy, 'pi', direct)); assert.equal(coversGuardBoundary(f.policy, 'pi', read), false);
    assert.equal(coversGuardBoundary(f.policy, 'pi', normalizeOperation(f.root, 'custom', {})), false);
    const { revision, ...body } = f.policy; const p = sealPolicy({ ...body, rules: body.rules.map(r => ({ ...r, hosts: ['claude'] })) }); atomicJson(join(f.root, LOCK_PATH), p); f.store.activate(p);
    await f.start(); const response = await f.engine.handle(f.event('before', { operation: direct }, { callId: 'write' })); assert.equal(response.decision.kind, 'pass');
  } finally { f.close(); }
});

test('native missing stable turn suppresses repair without collapsing identical human text', async () => {
  const f = fixture(); try {
    const common = { session_id: 'missing-turn', cwd: f.root };
    const run = (name, extra = {}) => handleNative(f.engine, 'claude', fixtureVersions.claude, { ...common, hook_event_name: name, ...extra });
    await run('UserPromptSubmit', { prompt: 'Fix auth' }); const first = f.store.current('missing-turn', 'claude').turnId;
    await run('UserPromptSubmit', { prompt: 'Fix auth' }); const second = f.store.current('missing-turn', 'claude').turnId; assert.notEqual(first, second);
    f.write('src/auth/session.ts', 'edit'); const stop = await run('Stop', { stop_hook_active: false }); assert.equal(stop.decision, undefined); assert.match(stop.systemMessage, /omitted stable turn/);
  } finally { f.close(); }
});

test('ordinary unsupported shell coverage does not suppress a safe missing-check reminder', async () => {
  const f = fixture(); try {
    await f.start();
    await f.engine.handle(f.event('before', { operation: normalizeOperation(f.root, 'bash', { command: 'git status' }) }, { callId: 'investigate' }));
    await f.engine.handle(f.event('after', { failed: false, exitCode: 0, cancelled: false }, { callId: 'investigate' }));
    f.write('src/auth/session.ts', 'edit'); const stop = await f.engine.handle(f.event('finish', { cancelled: false, stopHookActive: false })); assert.equal(stop.decision.kind, 'continue'); assert.match(stop.receipt.coverage.join(' '), /arbitrary commands/);
    const stored = f.store.call(f.taskId, 'investigate'); assert.deepEqual(stored.data.operation.argv, []);
  } finally { f.close(); }
});
