import test from 'node:test';
import assert from 'node:assert/strict';
import { ProgramEngine } from '../dist/packages/engine/src/program.js';
import { ProgramRepository } from '../dist/packages/state/src/program.js';
import { submitProgram } from '../dist/packages/compiler/src/program.js';
import { fixture } from './helpers.mjs';
import { candidate, data, accept } from './program-helpers.mjs';

test('explicit runtime restoration cannot invent a repository baseline for earlier event-only work or carry observations into another turn', async () => {
  const f = fixture(), repo = new ProgramRepository(f.root, f.store), e = new ProgramEngine(f.root, f.store), inputs = [];
  const evaluate = e.evaluator.evaluate.bind(e.evaluator);
  e.evaluator.evaluate = async (code, input, ...rest) => { inputs.push(structuredClone(input)); return evaluate(code, input, ...rest); };
  try {
    const full = await submitProgram(repo, candidate(f, repo, { language: 'dml' })); await repo.review(full.id, accept);
    await e.handle(f.event('request', { intent: 'work' }));
    await e.handle(f.event('before', { operation: data({ paths: ['src/auth/session.ts'] }).operation }, { callId: 'write' }));
    f.write('src/auth/session.ts', 'export const accepted = true;\n');
    await e.handle(f.event('after', { failed: false, cancelled: false, exitCode: null }, { callId: 'write' }));
    assert.deepEqual(inputs.at(-1).changedPaths, []); assert.deepEqual(f.store.task(f.taskId).observedPaths, ['src/auth/session.ts']);
    const restored = await submitProgram(repo, candidate(f, repo));
    await repo.review(restored.id, async view => { assert.equal(view.priorRuntime, 'dml'); assert.equal(view.semantic, false); return accept(); });
    await e.handle(f.event('before', { operation: data().operation }, { callId: 'after-restore' }));
    assert.deepEqual(inputs.at(-1).changedPaths, []); assert.notEqual(f.store.task(f.taskId).baseline.head, 'events-only');
    assert.ok(inputs.at(-1).observations.coverage.some(s => s.includes('earlier task changes are not covered')));
    f.nextTurn(); await e.handle(f.event('request', { intent: 'work' })); assert.deepEqual(f.store.task(f.taskId).observedPaths, []);
  } finally { e.close(); f.close(); }
});
