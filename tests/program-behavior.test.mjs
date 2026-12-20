import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ProgramEngine } from '../dist/packages/engine/src/program.js';
import { ProgramRepository } from '../dist/packages/state/src/program.js';
import { submitProgram } from '../dist/packages/compiler/src/program.js';
import { fixture } from './helpers.mjs';
import { harness } from './pi-helpers.mjs';
import { candidate, data, outcome, accept, program } from './program-helpers.mjs';
const docsCode = readFileSync(new URL('../skills/rules-authoring/examples/public-api-docs.dml', import.meta.url), 'utf8');

test('reviewed literal always/when/never behavior reaches normal pi turns without pre-run inference; pause removes it', async () => {
  const f = fixture(), h = harness(f), repo = new ProgramRepository(f.root, f.store);
  try {
    const instruction = 'When answering, always mention limitations; never invent test results.';
    const c = candidate(f, repo, { language: 'dml', code: 'rules_instruction(' + JSON.stringify(instruction) + ').\n' + program });
    await h.execute('rules_submit_proposal', { candidate: JSON.stringify(c) });
    assert.deepEqual(repo.active().validation.instructions, [instruction]); assert.match(h.dialogs[0][0], /BEHAVIOR INSTRUCTIONS/);
    await h.emit('input', { source: 'interactive', text: 'Explain this change' });
    const turn = await h.emit('before_agent_start'); assert.ok(turn.message.content.includes(instruction)); assert.equal(h.usages.length, 0);
    const extensionTurn = await h.emit('before_agent_start', { messageType: 'custom' }); assert.ok(extensionTurn.message.content.includes(instruction));
    await h.commands.get('dc-rules-active').handler('off', h.ctx);
    const paused = await h.emit('before_agent_start'); assert.equal(paused.message.content.includes(instruction), false);
    assert.equal(await h.emit('before_agent_start', { messageType: 'custom' }), undefined);
    assert.deepEqual(repo.active().validation.instructions, [instruction]);
  } finally { await h.close(); f.close(); }
});

test('paired successful write events support one conditional follow-up, not snapshots, failed writes or execution proof', async () => {
  const f = fixture(), repo = new ProgramRepository(f.root, f.store), e = new ProgramEngine(f.root, f.store);
  try {
    const p = await submitProgram(repo, candidate(f, repo, { language: 'dml', code: docsCode, fixtures: [
      { name: 'ordinary', category: 'positive', input: data(), expected: outcome('pass', 'No additional documentation follow-up') },
      { name: 'docs-needed', category: 'negative', input: data({}, { phase: 'finish', operation: null, observedPaths: ['src/public/api.ts'], repairAvailable: true }), expected: outcome('continue', 'Review and update the public API documentation, or explain why no documentation change is needed') },
      { name: 'no-budget', category: 'unknown', input: data({}, { phase: 'finish', operation: null, observedPaths: ['src/public/api.ts'] }), expected: outcome('advise', 'A public API write was observed but no documentation write was observed; verify the handoff') },
    ] })); await repo.review(p.id, accept);
    await e.handle(f.event('request', { intent: 'work' }));
    const write = async (path, id, failed = false) => { await e.handle(f.event('before', { operation: data({ paths: [path] }).operation }, { callId: id })); await e.handle(f.event('after', { failed, cancelled: false, exitCode: null }, { callId: id })); };
    await write('src/public/failed.ts', 'failed', true); assert.deepEqual(f.store.task(f.taskId).observedPaths ?? [], []);
    await e.handle(f.event('after', { failed: false, cancelled: false, exitCode: null }, { callId: 'orphan' })); assert.deepEqual(f.store.task(f.taskId).observedPaths ?? [], []);
    await write('src/public/api.ts', 'api'); assert.deepEqual(f.store.task(f.taskId).observedPaths, ['src/public/api.ts']);
    const first = await e.handle(f.event('finish', { cancelled: false, stopHookActive: false })); assert.equal(first.decision.kind, 'continue');
    const second = await e.handle(f.event('finish', { cancelled: false, stopHookActive: false })); assert.equal(second.decision.kind, 'advise');
    await write('docs/api.md', 'docs'); assert.equal((await e.handle(f.event('finish', { cancelled: false, stopHookActive: false }))).decision.kind, 'pass');
    assert.equal(existsSync(join(f.root, 'src/public/api.ts')), false); assert.deepEqual(f.store.task(f.taskId).baseline.files, {});
    f.nextTurn(); await e.handle(f.event('request', { intent: 'work' })); assert.deepEqual(f.store.task(f.taskId).observedPaths, []); assert.equal(f.store.task(f.taskId).repairUsed, false);
  } finally { e.close(); f.close(); }
});

test('unrecognized operations cannot acquire a falsely scoped one-use permission', async () => {
  const f = fixture(), repo = new ProgramRepository(f.root, f.store), e = new ProgramEngine(f.root, f.store);
  try {
    const code = 'agent_main(_) :- (rules_kind("unknown") -> rules_ask("Allow custom operation") ; rules_allow("OK")).';
    const p = await submitProgram(repo, candidate(f, repo, { language: 'dml', code, fixtures: [
      { name: 'ordinary', category: 'positive', input: data(), expected: outcome('pass', 'OK') },
      { name: 'nonmatch', category: 'negative', input: data({ paths: ['other'] }), expected: outcome('pass', 'OK') },
      { name: 'unrecognized', category: 'unknown', input: data({ kind: 'unknown' }), expected: outcome('approval', 'Allow custom operation') },
    ] })); await repo.review(p.id, accept); await e.handle(f.event('request', { intent: 'work' }));
    const r = await e.handle(f.event('before', { operation: data({ kind: 'unknown' }).operation }, { callId: 'custom' }));
    assert.equal(r.decision.kind, 'deny'); assert.match(r.decision.reason, /no exact permission scope/); assert.equal(f.store.call(f.taskId, 'custom').data.allowed, false);
    assert.equal(f.store.db.prepare("SELECT COUNT(*) AS n FROM meta WHERE key LIKE 'dml.approval:%'").get().n, 0);
  } finally { e.close(); f.close(); }
});

test('a same-path native input change during permission review cannot acquire the old permission', async () => {
  const f = fixture(); const input = { path: 'src/generated/schema.ts', content: 'original body' }; let viewed = false;
  const h = harness(f, { select: title => {
    if (!title.includes('Permission needed')) return 'Apply';
    if (!viewed) { viewed = true; return 'View action'; }
    input.content = 'changed while the dialog was open'; return 'Allow once';
  } }), repo = new ProgramRepository(f.root, f.store);
  try {
    const c = candidate(f, repo, { code: program.replace('kind:"deny"', 'kind:"approval"') });
    c.fixtures[1].expected = outcome('approval', 'Generated artifacts are protected', ['generated-artifacts']);
    await h.execute('rules_submit_proposal', { candidate: JSON.stringify(c) });
    await h.emit('input', { source: 'interactive', text: 'Update generated schema with permission' }); await h.emit('before_agent_start');
    const r = await h.emit('tool_call', { toolName: 'write', toolCallId: 'changed-input', input });
    assert.equal(r.block, true); assert.match(r.reason, /Permission request changed/);
    assert.ok(h.notices.some(n => n.m.includes('original body')));
    assert.equal(f.store.call(f.store.tasks()[0].id, 'changed-input').data.allowed, false);
    assert.equal(readFileSync(join(f.root, 'src/generated/schema.ts'), 'utf8'), 'export const schema = 1;\n');
  } finally { await h.close(); f.close(); }
});

test('Observe does not inject behavioral instructions or ask for their execution', async () => {
  const f = fixture(), h = harness(f), repo = new ProgramRepository(f.root, f.store);
  try {
    const instruction = 'Always answer in a reviewed style.';
    const c = candidate(f, repo, { mode: 'observe', language: 'dml', code: 'rules_instruction(' + JSON.stringify(instruction) + ').\n' + program });
    const r = await h.execute('rules_submit_proposal', { candidate: JSON.stringify(c) });
    assert.match(h.dialogs[0][0], /not applied in Observe mode/); assert.equal(r.content[0].text.includes(instruction), false);
    await h.emit('input', { source: 'interactive', text: 'Explain the code' }); const turn = await h.emit('before_agent_start');
    assert.equal(turn.message.content.includes(instruction), false); assert.equal(await h.emit('before_agent_start', { messageType: 'custom' }), undefined);
  } finally { await h.close(); f.close(); }
});
