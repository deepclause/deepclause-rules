// Deterministic adapter smoke only. It deliberately makes no credentialed model calls.
import assert from 'node:assert/strict';
import { fixture } from '../tests/helpers.mjs';
import { fixtureVersions, handleNative } from '../dist/packages/adapters/native.js';
import { runCheck } from '../dist/packages/checks/src/index.js';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
const results = [];
for (const host of ['codex', 'claude', 'pi']) {
  const f = fixture();
  try {
    const common = { session_id: 'smoke', cwd: f.root, turn_id: 'turn', prompt_id: 'turn' };
    const run = (name, fields = {}) => handleNative(f.engine, host, fixtureVersions[host], { ...common, hook_event_name: name, ...fields });
    if (host === 'pi') await f.start(); else await run('UserPromptSubmit', { prompt: 'Fix auth' });
    const task = host === 'pi' ? f.store.task(f.taskId) : f.store.current('smoke', host);
    const event = (phase, payload, extra = {}) => f.event(phase, payload, { host, hostVersion: fixtureVersions[host], sessionId: task.sessionId, taskId: task.id, turnId: task.turnId, ...extra });
    const denied = await f.engine.handle(event('before', { operation: { tool: 'write', kind: 'write', paths: ['src/generated/schema.ts'], argv: [], cwd: '.', packages: [], dependencyClass: 'unknown', coverage: [] } }, { callId: 'denial' }));
    assert.equal(denied.decision.kind, 'deny');
    f.write('src/auth/session.ts', 'first edit'); f.store.addEvidence(await runCheck(f.root, task.id, f.policy, f.check)); f.write('src/auth/session.ts', 'final edit');
    const stale = await f.engine.handle(event('finish', { cancelled: false, stopHookActive: false })); assert.equal(stale.receipt.results[0].status, 'stale'); assert.equal(stale.decision.kind, 'continue');
    const bounded = await f.engine.handle(event('finish', { cancelled: false, stopHookActive: false })); assert.notEqual(bounded.decision.kind, 'continue');
    f.store.addEvidence(await runCheck(f.root, task.id, f.policy, f.check)); const final = await f.engine.handle(event('finish', { cancelled: false, stopHookActive: true })); assert.equal(final.receipt.results[0].status, 'passed');
    assert.equal(existsSync(join(f.root, '.deep' + 'clause')), false);
    results.push({ host, fixtureVersion: fixtureVersions[host], replay: 'passed', liveHost: 'NOT RUN', staleDetected: true, repairBudget: 1, finalFresh: true });
  } finally { f.close(); }
}
console.log(JSON.stringify({ schema: 1, kind: 'deterministic-replay-not-live', results, releaseQualified: false }, null, 2));
