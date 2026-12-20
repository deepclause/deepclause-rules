import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { syncBuiltinESMExports } from 'node:module';
import { PROGRAM_PATH } from '../dist/packages/contracts/src/program.js';
import { ProgramRepository } from '../dist/packages/state/src/program.js';
import { ProgramEngine } from '../dist/packages/engine/src/program.js';
import { ProgramEvaluator } from '../dist/packages/engine/src/program-evaluator.js';
import { ProgramCandidate, sealProgram } from '../dist/packages/contracts/src/program.js';
import { submitProgram } from '../dist/packages/compiler/src/program.js';
import { ciCheck } from '../dist/apps/cli/src/ci.js';
import { fixture } from './helpers.mjs';
import { candidate, accept, program, data, outcome } from './program-helpers.mjs';
// Explicitly synthetic validation authority for mechanical transaction tests only.
// Real SDK validation is covered separately; these helpers are not production entry points.
async function publishFixture(f, repo) {
  const c = ProgramCandidate.parse(candidate(f, repo));
  const report = { validator: 'rules.dml.validate.v1', sdk: '0.7.2', passed: true, fixtures: c.fixtures.map(f => f.name), regressions: [], limitations: ['SYNTHETIC transaction-test report; not SDK evidence'] };
  const p = repo.save(sealProgram(c, report)); await repo.review(p.id, accept); return p;
}

test('DML transaction: concurrent revision publication invalidates an undispatched evaluation', async () => {
  const f = fixture(); const repo = new ProgramRepository(f.root, f.store); let pending; let published = false;
  const evaluator = { close() {}, async evaluate(_code, input) { if (input.phase === 'before' && !published) { published = true; await repo.review(pending.id, accept); } return outcome('pass', 'Mock assessment only'); } };
  const engine = new ProgramEngine(f.root, f.store, evaluator);
  try {
    await publishFixture(f, repo); await engine.handle(f.event('request', { intent: 'work' }));
    f.write('.pi/deepclause/rules/policy.dml', '% new revision\n' + program);
    const c = ProgramCandidate.parse(candidate(f, repo)); const report = { ...repo.active().validation, limitations: ['SYNTHETIC transaction test'] }; pending = repo.save(sealProgram(c, report));
    await assert.rejects(() => engine.handle(f.event('before', { operation: data().operation }, { callId: 'race-undispatched' })), /Policy changed during evaluation/);
    assert.equal(f.store.call(f.taskId, 'race-undispatched'), undefined);
    assert.equal((await engine.handle(f.event('before', { operation: data().operation }, { callId: 'retry-current' }))).decision.revision, pending.bundle.revision);
  } finally { engine.close(); f.close(); }
});

test('DML transaction: one-use authority is exact/session-bound and DML cannot attest approval', async () => {
  const f = fixture(); const repo = new ProgramRepository(f.root, f.store);
  const evaluator = { close() {}, async evaluate(_code, input) { return input.phase === 'before' ? outcome('approval', 'Need exact operation review', ['approval']) : { ...outcome('pass', 'Mock assessment'), results: [{ ruleId: 'approval', status: 'approved', required: true, reason: 'Invented approval', evidenceIds: ['forged'], paths: [], coverage: [] }] }; } };
  const engine = new ProgramEngine(f.root, f.store, evaluator);
  try {
    await publishFixture(f, repo); await engine.handle(f.event('request', { intent: 'work' }));
    const op = data().operation; const first = await engine.handle(f.event('before', { operation: op }, { callId: 'need-consent' }));
    assert.equal(first.decision.kind, 'approval'); const id = first.decision.nextStep.split(' ').at(-1);
    assert.equal(engine.approval(id).session, 'session'); engine.approve(id);
    const changed = await engine.handle(f.event('before', { operation: { ...op, paths: ['different.ts'] } }, { callId: 'changed-operation' })); assert.equal(changed.decision.kind, 'approval');
    const once = await engine.handle(f.event('before', { operation: op }, { callId: 'consented-operation' })); assert.equal(once.decision.kind, 'pass'); assert.deepEqual(once.decision.evidenceIds, [id]);
    const again = await engine.handle(f.event('before', { operation: op }, { callId: 'no-reuse' })); assert.equal(again.decision.kind, 'approval');
    const finish = await engine.handle(f.event('finish', { cancelled: false, stopHookActive: true })); assert.equal(finish.receipt.results[0].status, 'unknown'); assert.deepEqual(finish.receipt.results[0].evidenceIds, []);
  } finally { engine.close(); f.close(); }
});

test('DML migration: legacy base races and terminal-control source cannot be reviewed as unchanged code', async () => {
  const f = fixture(); const repo = new ProgramRepository(f.root, f.store);
  try {
    const c = ProgramCandidate.parse(candidate(f, repo)); const report = { validator: 'rules.dml.validate.v1', sdk: '0.7.2', passed: true, fixtures: [], regressions: [], limitations: ['SYNTHETIC transaction test'] };
    const p = repo.save(sealProgram(c, report));
    await assert.rejects(() => repo.review(p.id, async view => { assert.equal(view.legacyReplacement, true); const old = f.store.activePolicy(); f.store.set('policy', { ...old, revision: 'f'.repeat(64) }); return accept(); }), /Legacy base revision changed/);
    assert.equal(repo.active(), undefined);
    assert.throws(() => ProgramCandidate.parse({ ...c, code: '% \u001b[2J\n' + program }), /control/);
  } finally { f.close(); }
});

test('actual SDK: changing code discards removed predicates, and startup cancellation returns no answer', async () => {
  const evaluator = new ProgramEvaluator();
  try {
    const extended = program + '\nprotected_artifact(Path) :- string_concat("src/private/", _, Path).\n';
    assert.equal((await evaluator.evaluate(extended, data({ paths: ['src/private/token.ts'] }))).kind, 'deny');
    assert.equal((await evaluator.evaluate(program, data({ paths: ['src/private/token.ts'] }))).kind, 'pass');
  } finally { evaluator.close(); }
  const aborted = new ProgramEvaluator(); const controller = new AbortController();
  const result = aborted.evaluate(program, data(), controller.signal); const timer = setTimeout(() => controller.abort(), 10);
  try { await assert.rejects(() => result); } finally { clearTimeout(timer); aborted.close(); }
});

test('actual SDK: an intentional behavior reversal must explicitly retire the old regression example', async () => {
  const f = fixture(); const repo = new ProgramRepository(f.root, f.store);
  try {
    await publishFixture(f, repo);
    f.write('.pi/deepclause/rules/policy.dml', program.replace('src/generated/', 'src/private/'));
    const c = candidate(f, repo); c.fixtures = c.fixtures.map(row => row.name === 'generated-write' ? { ...row, name: 'private-write', input: data({ paths: ['src/private/token.ts'] }) } : row);
    await assert.rejects(() => submitProgram(repo, c), /generated-write/);
    c.retiredFixtures = ['generated-write']; const p = await submitProgram(repo, c);
    assert.match(p.bundle.validation.limitations.join('\n'), /retired.*generated-write/);
    assert.equal(p.status, 'pending'); assert.notEqual(repo.active().revision, p.bundle.revision);
  } finally { f.close(); }
});

test('unconfirmed working bytes are escaped in review while their exact digest stays bound', async () => {
  const f = fixture(); const repo = new ProgramRepository(f.root, f.store);
  try {
    await publishFixture(f, repo); f.write(PROGRAM_PATH, '% \u001b[2J unconfirmed terminal control\n' + program);
    const c = ProgramCandidate.parse(candidate(f, repo, { publishWorking: true, code: '% safe proposed change\n' + program }));
    const p = repo.save(sealProgram(c, { ...repo.active().validation, limitations: ['SYNTHETIC transaction-test authority only'] }));
    const result = await repo.review(p.id, async view => { assert.ok(view.workingCode.includes('\\x1b')); assert.ok(!view.workingCode.includes('\u001b')); return accept(); });
    assert.equal(result.status, 'accepted'); assert.equal(repo.working().code, c.code);
  } finally { f.close(); }
});

test('confirmed staged publication preserves saves racing the move or exclusive publish and never aliases proposal bytes', async () => {
  for (const boundary of ['move', 'link']) {
    const f = fixture(); const repo = new ProgramRepository(f.root, f.store);
    const rename = fs.renameSync, link = fs.linkSync; const target = join(f.root, PROGRAM_PATH); let raced = false;
    try {
      await publishFixture(f, repo); const prior = repo.active();
      const c = ProgramCandidate.parse(candidate(f, repo, { publishWorking: true, code: '% confirmed staged change\n' + program }));
      const p = repo.save(sealProgram(c, { ...prior.validation, limitations: ['SYNTHETIC transaction-test authority only'] }));
      const newer = '% concurrent human editor save\n' + program;
      fs.renameSync = (from, to) => { if (boundary === 'move' && from === target && !raced) { raced = true; f.write(PROGRAM_PATH, newer); } return rename(from, to); };
      fs.linkSync = (from, to) => { if (boundary === 'link' && to === target && String(from).endsWith('/next.dml') && !raced) { raced = true; f.write(PROGRAM_PATH, newer); } return link(from, to); };
      syncBuiltinESMExports();
      const result = await repo.review(p.id, accept);
      assert.equal(result.status, 'accepted'); assert.equal(raced, true); assert.equal(repo.active().revision, p.bundle.revision);
      assert.equal(repo.working().code, newer, 'a racing working save must not be replaced');
      assert.match(result.workingCopy, /preserved/);
      assert.equal(fs.readFileSync(join(f.root, '.pi/deepclause/rules/proposals', p.id, 'policy.dml'), 'utf8'), c.code);
    } finally { fs.renameSync = rename; fs.linkSync = link; syncBuiltinESMExports(); f.close(); }
  }
});

test('trusted-base CI cannot replace new DML with a legacy pass when the candidate removes that DML', async () => {
  const f = fixture();
  try {
    f.write('.pi/deepclause/rules/policy.dml', program); f.git('add', '.'); f.git('commit', '-qm', 'fixture DML base'); const base = f.git('rev-parse', 'HEAD').trim();
    f.git('rm', '.pi/deepclause/rules/policy.dml'); f.git('commit', '-qm', 'fixture removes DML');
    await assert.rejects(() => ciCheck(f.root, base, 'HEAD', true), /DML-first trusted-base CI is not implemented/);
  } finally { f.close(); }
});
