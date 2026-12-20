import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fixture } from './helpers.mjs';
import { program, candidate, accept, data } from './program-helpers.mjs';
import { PROGRAM_PATH, ProgramCandidate } from '../dist/packages/contracts/src/program.js';
import { ProgramRepository } from '../dist/packages/state/src/program.js';
import { submitProgram, structuralCheck } from '../dist/packages/compiler/src/program.js';
import { ProgramEvaluator } from '../dist/packages/engine/src/program-evaluator.js';
import { ProgramEngine } from '../dist/packages/engine/src/program.js';

test('DML-first: real SDK validation, pending-only submission, exact confirmation and recorded activation', async () => {
  const f = fixture(); const repo = new ProgramRepository(f.root, f.store);
  try {
    const p = await submitProgram(repo, candidate(f, repo));
    assert.equal(repo.active(), undefined); assert.equal(existsSync(join(f.root, PROGRAM_PATH)), false);
    assert.equal(p.status, 'pending'); let calls = 0;
    const result = await repo.review(p.id, async view => { calls++; assert.equal(view.code, program); assert.equal(view.mode, 'guard'); return accept(); });
    assert.equal(result.status, 'accepted'); assert.equal(calls, 1); assert.equal(repo.active().candidate.code, program);
    assert.equal(readFileSync(join(f.root, PROGRAM_PATH), 'utf8'), program); assert.equal(repo.history().length, 1);
    await assert.rejects(() => repo.review(p.id, accept), /no longer pending/);
    const evaluator = new ProgramEvaluator(); try { assert.equal((await evaluator.evaluate(program, data({ paths: ['src/generated/schema.ts'] }))).kind, 'deny'); } finally { evaluator.close(); }
  } finally { f.close(); }
});

test('DML-first: source, working copy, candidate artifact and base races cannot activate unseen bytes', async () => {
  const f = fixture(); const repo = new ProgramRepository(f.root, f.store);
  try {
    const p = await submitProgram(repo, candidate(f, repo));
    await assert.rejects(() => repo.review(p.id, async () => { f.write(PROGRAM_PATH, '% concurrent human save\n' + program); return accept(); }), /Working DML changed/);
    assert.equal(repo.active(), undefined); assert.match(repo.working().code, /concurrent human/);
    const p2 = await submitProgram(repo, candidate(f, repo));
    await assert.rejects(() => repo.review(p2.id, async () => { f.write('AGENTS.md', 'Changed instructions\n'); return accept(); }), /source changed/);
    assert.equal(repo.active(), undefined);
    const p3 = await submitProgram(repo, candidate(f, repo));
    writeFileSync(join(f.root, '.pi/deepclause/rules/proposals', p3.id, 'policy.dml'), program + '% altered');
    await assert.rejects(() => repo.review(p3.id, accept), /artifact changed/);
    assert.equal(repo.active(), undefined);
  } finally { f.close(); }
});

test('DML-first: dismissal/headless, rejection and cancellation retain accepted policy and remember declines', async () => {
  const f = fixture(); const repo = new ProgramRepository(f.root, f.store);
  try {
    const input = candidate(f, repo); const p = await submitProgram(repo, input);
    assert.equal((await repo.review(p.id, async () => undefined)).status, 'pending');
    const abort = new AbortController(); await assert.rejects(() => repo.review(p.id, async () => { abort.abort(); return accept(); }, abort.signal));
    assert.equal(repo.active(), undefined);
    await repo.review(p.id, async () => ({ decision: 'reject', channel: 'pi-tui', eventId: 'human-reject' }));
    assert.equal((await submitProgram(repo, input)).status, 'rejected'); assert.equal(repo.active(), undefined);
  } finally { f.close(); }
});

test('DML-first: arbitrary source strings never become effects; unsupported capabilities and forged source IDs fail', async () => {
  const f = fixture(); const repo = new ProgramRepository(f.root, f.store);
  try {
    for (const code of [':- initialization(halt).\n' + program, program + '\nrun :- exec(bash(command:"bad"), R).', program + '\na :- call(X).', program + '\nb :- read_file_to_string("file", R, []).', "agent_main(X) :- 'exec'(X,R).", 'agent_main(X) :- X =.. [shell,"bad"], call(X).']) assert.throws(() => structuralCheck(code));
    assert.doesNotThrow(() => structuralCheck(program + '\n% exec, halt, call in comments are data\nnote("exec(shell(command:bad))").\n'));
    for (const goal of ['atom_string(G,"halt"), G', 'atom_string(G,"halt"), once(G)', 'atom_string(G,"halt"), findall(X,G,L)', 'atom_string(G,"halt"), (true), G, (true)', 'atom_string(G,"halt"), \\+ G', 'atom_string(G,"halt"), {G}', 'sh', 'format("~@",[G])', 'use_module("file")', '[] >> (atom_string(G,"halt"),G)']) assert.throws(() => structuralCheck(`agent_main(X) :- ${goal}.`), goal);
    for (const clause of ['agent_main(X) => atom_string(G,"halt"), G.', 'agent_main(X) --> {atom_string(G,"halt"),G}.']) assert.throws(() => structuralCheck(clause));
    assert.doesNotThrow(() => structuralCheck('agent_main(X) :- safe, answer(X).\nsafe :- true.'));
    assert.doesNotThrow(() => structuralCheck(':- use_module(library(clpfd)).\nagent_main(X) :- N in 1..5, N #>= 2, N #\\= 4, answer(X).'));
    assert.throws(() => ProgramCandidate.parse(candidate(f, repo, { capabilities: ['shell'] })));
    await assert.rejects(() => submitProgram(repo, candidate(f, repo, { sources: [{ kind: 'message', id: 'invented-user', digest: 'a'.repeat(64) }] })), /not observed/);
    assert.equal(repo.active(), undefined);
  } finally { f.close(); }
});

test('DML-first: invalid/mismatching programs cannot be submitted and manual edits are never overwritten', async () => {
  const f = fixture(); const repo = new ProgramRepository(f.root, f.store);
  try {
    await assert.rejects(() => submitProgram(repo, candidate(f, repo, { code: program.replace('answer(Answer)', 'answer("not JSON")') })), /JSON|Unexpected/);
    await assert.rejects(() => submitProgram(repo, candidate(f, repo, { code: program.replace('src/generated/', 'elsewhere/') })), /fixture failed/);
    f.write(PROGRAM_PATH, '% human comment\n' + program);
    await assert.rejects(() => submitProgram(repo, candidate(f, repo, { code: program })), /will not overwrite/);
    const manual = candidate(f, repo, { sources: [{ kind: 'working', path: PROGRAM_PATH, digest: repo.working().digest }] });
    const p = await submitProgram(repo, manual); await repo.review(p.id, accept);
    assert.match(repo.active().candidate.code, /human comment/); assert.match(repo.working().code, /human comment/);
  } finally { f.close(); }
});

test('DML-first: live revision refresh preserves task baseline and no restart or explicit resume is required', async () => {
  const f = fixture(); const repo = new ProgramRepository(f.root, f.store); const engine = new ProgramEngine(f.root, f.store);
  try {
    const first = await submitProgram(repo, candidate(f, repo)); await repo.review(first.id, accept);
    await engine.handle(f.event('request', { intent: 'work' })); const baseline = f.store.task(f.taskId).baseline.digest;
    const op = data({ paths: ['src/generated/schema.ts'] }).operation;
    assert.equal((await engine.handle(f.event('before', { operation: op }, { callId: 'blocked-1' }))).decision.kind, 'deny');
    f.write(PROGRAM_PATH, '% preserved manual annotation\n' + program);
    const next = await submitProgram(repo, candidate(f, repo, { summary: 'Preserve human annotation; same restrictions' })); await repo.review(next.id, accept);
    const after = await engine.handle(f.event('before', { operation: op }, { callId: 'blocked-2' }));
    assert.equal(after.decision.kind, 'deny'); assert.equal(after.decision.revision, next.bundle.revision);
    assert.equal(f.store.task(f.taskId).baseline.digest, baseline);
    assert.equal(repo.history().length, 2);
  } finally { engine.close(); f.close(); }
});
