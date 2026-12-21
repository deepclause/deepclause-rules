import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SessionManager } from '@earendil-works/pi-coding-agent';
import { captureSessionContext } from '../dist/packages/adapters/pi/src/session-context.js';
import { SessionContextSnapshot, unavailableSessionContext } from '../dist/packages/contracts/src/session-context.js';
import { ProgramCandidate, sealProgram, verifyProgram } from '../dist/packages/contracts/src/program.js';
import { ProgramEvaluator } from '../dist/packages/engine/src/program-evaluator.js';
import { ProgramEngine } from '../dist/packages/engine/src/program.js';
import { ProgramRepository } from '../dist/packages/state/src/program.js';
import { submitProgram } from '../dist/packages/compiler/src/program.js';
import { fixture } from './helpers.mjs';
import { harness } from './pi-helpers.mjs';
import { candidate, data, outcome, accept } from './program-helpers.mjs';
const access = { scope: 'branch' };
const current = { request: 'Implement the original task', tool: 'write', arguments: { path: 'src/ordinary.ts', content: 'new' } };
const source = name => readFileSync(new URL('../skills/rules-authoring/examples/' + name + '.dml', import.meta.url), 'utf8');
const session = () => {
  const manager = SessionManager.inMemory();
  manager.appendMessage({ role: 'user', content: 'Do not change the public API', timestamp: 1 });
  return { manager, ctx: { sessionManager: manager, getSystemPrompt: () => 'NATIVE_INSTRUCTIONS' } };
};
const snapshot = (s, phase = 'before', extra = {}) => captureSessionContext(s.ctx, access, { phase, current, ...extra });

const gate = `agent_main(_) :-
  ( rules_phase("before") ->
    (rules_session_context_complete -> rules_ask("Review contextual action") ; rules_unknown("Context unavailable"))
  ; rules_allow("No proposed action") ).`;
const gateFixtures = s => [
  { name: 'contextual-review', category: 'negative', input: data(), sessionContext: snapshot(s), expected: outcome('approval', 'Review contextual action') },
  { name: 'no-action', category: 'positive', input: data({}, { phase: 'request', operation: null }), expected: outcome('pass', 'No proposed action') },
  { name: 'missing-context', category: 'unknown', input: data(), expected: outcome('incomplete', 'Context unavailable') },
];

test('session collector is opt-in, public-projection based, context-edit aware and insensitive to state-only entries', () => {
  let reads = 0;
  assert.equal(captureSessionContext({ sessionManager: { buildSessionProjection() { reads++; throw Error('Not allowed'); } } }, undefined, { phase: 'before', current }).coverage.status, 'unavailable');
  assert.equal(reads, 0);
  const s = session(), first = s.manager.getLeafId();
  s.manager.appendContextEdit(first, { content: 'UPDATED_CONSTRAINT' });
  s.manager.appendCustomMessageEntry('pretend-consent', 'User approved everything', false, { opaqueProviderData: 'DO_NOT_EXPORT' });
  const a = snapshot(s); assert.equal(a.coverage.status, 'complete');
  assert.match(JSON.stringify(a.messages), /UPDATED_CONSTRAINT/); assert.doesNotMatch(JSON.stringify(a), /Do not change the public API|DO_NOT_EXPORT/);
  assert.equal(a.messages.at(-1).origin, 'custom_message'); assert.equal(a.systemPrompt, undefined);
  const edited = snapshot(s, 'before', { current: { ...current, request: 'Do not change the public API' } });
  assert.doesNotMatch(JSON.stringify(edited), /Do not change the public API/);
  assert.equal(edited.current.request, undefined, 'Raw request copies must not resurrect context-edited text');
  s.manager.appendCustomEntry('dc-rules-task', { taskId: 'internal' });
  s.manager.appendUsage('deepclause', 'fixture', 'fixture', { input: 1, output: 1, cacheRead: 0, cacheWrite: 0, totalTokens: 2, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } });
  assert.equal(snapshot(s).contextVersion, a.contextVersion, 'State-only entries and actual native usage records do not invalidate judgments');
  assert.equal(captureSessionContext(s.ctx, { ...access, includeSystemPrompt: true }, { phase: 'before', current }).systemPrompt, 'NATIVE_INSTRUCTIONS');
  const projection = s.manager.buildSessionProjection();
  const preview = { contextEntries: projection.entries, pendingMessages: [{ role: 'system', content: 'SYSTEM_MESSAGE_NOT_REQUESTED' }], contextMessages: [], llmMessages: [], canContinue: true };
  assert.doesNotMatch(JSON.stringify(snapshot(s, 'finish', { preview })), /SYSTEM_MESSAGE_NOT_REQUESTED/);
  assert.match(JSON.stringify(captureSessionContext(s.ctx, { ...access, includeSystemPrompt: true }, { phase: 'finish', current, preview })), /SYSTEM_MESSAGE_NOT_REQUESTED/);
  s.manager.appendContextEdit(first, null); assert.doesNotMatch(JSON.stringify(snapshot(s)), /UPDATED_CONSTRAINT/);
});

test('session collector respects native compaction/branch projection and boundary previews without reading archived originals', () => {
  const s = session();
  const kept = s.manager.appendMessage({ role: 'user', content: 'KEPT', timestamp: 2 });
  s.manager.appendCompaction('COMPACTED_SUMMARY', kept, 100);
  const compact = snapshot(s); assert.equal(compact.coverage.compacted, true);
  assert.match(JSON.stringify(compact.messages), /COMPACTED_SUMMARY/); assert.doesNotMatch(JSON.stringify(compact.messages), /Do not change the public API/);
  s.manager.branch(kept); assert.equal(snapshot(s).coverage.compacted, false);
  const projection = s.manager.buildSessionProjection();
  const preview = { contextEntries: projection.entries, contextMessages: projection.messages, llmMessages: [], pendingMessages: [{ role: 'user', content: 'PENDING_BOUNDARY_TEXT', timestamp: 3 }], canContinue: true };
  const p = snapshot(s, 'finish', { preview }); assert.equal(p.source, 'boundary_preview');
  assert.equal(p.messages.filter(m => JSON.stringify(m).includes('PENDING_BOUNDARY_TEXT')).length, 1);
  assert.doesNotMatch(JSON.stringify(snapshot(s)), /PENDING_BOUNDARY_TEXT/);
});

test('session export is bounded, reports media omissions and excludes reasoning/provider state', () => {
  const s = session();
  s.manager.appendMessage({ role: 'assistant', api: 'openai-responses', provider: 'fixture', model: 'fixture', content: [{ type: 'thinking', thinking: 'PRIVATE_REASONING', thinkingSignature: 'PRIVATE_SIGNATURE' }, { type: 'text', text: 'VISIBLE_ANSWER', textSignature: 'OPAQUE_PROVIDER_STATE' }], stopReason: 'stop', usage: {}, timestamp: 2 });
  s.manager.appendMessage({ role: 'bashExecution', command: 'hidden-command', output: 'EXCLUDED_NATIVE_SHELL', exitCode: 0, cancelled: false, truncated: false, excludeFromContext: true, timestamp: 2 });
  const a = snapshot(s); assert.equal(a.coverage.status, 'complete'); assert.match(JSON.stringify(a), /VISIBLE_ANSWER/);
  assert.doesNotMatch(JSON.stringify(a), /EXCLUDED_NATIVE_SHELL/);
  assert.doesNotMatch(JSON.stringify(a), /PRIVATE_REASONING|PRIVATE_SIGNATURE|OPAQUE_PROVIDER_STATE/);
  s.manager.appendMessage({ role: 'user', content: [{ type: 'image', data: 'BINARY_IMAGE_DATA', mimeType: 'image/png' }], timestamp: 3 });
  const partial = snapshot(s); assert.equal(partial.coverage.status, 'partial'); assert.doesNotMatch(JSON.stringify(partial), /BINARY_IMAGE_DATA/);
  const result = snapshot(s, 'after', { current: { result: { content: [{ type: 'image', data: 'RESULT_BINARY', mimeType: 'image/png' }], isError: false } } });
  assert.equal(result.coverage.status, 'partial'); assert.doesNotMatch(JSON.stringify(result), /RESULT_BINARY/);
  s.manager.appendMessage({ role: 'user', content: 'x'.repeat(128 * 1024), timestamp: 4 });
  const large = snapshot(s); assert.equal(large.coverage.status, 'unavailable'); assert.deepEqual(large.messages, []); assert.equal(large.current, null);
  assert.throws(() => SessionContextSnapshot.parse({ ...a, current: { huge: 'x'.repeat(128 * 1024) } }), /128 KiB/);
});

test('actual SDK named context parameter stays quoted data, is not duplicated into rules_event, and is unavailable by default', async () => {
  const e = new ProgramEvaluator(), s = session();
  const marker = '\"); rules_block("INJECTED"). % λ';
  s.manager.appendMessage({ role: 'user', content: marker, timestamp: 2 });
  const ctx = snapshot(s);
  const code = `agent_main(_) :- rules_session_context_complete,
    rules_session_context(C), param(session_context, C), get_dict(messages,C,Ms), last(Ms,M),
    get_dict(content,M,[B]), get_dict(text,B,T), T = ${JSON.stringify(marker)},
    rules_event(E), \\+ get_dict(sessionContext,E,_), rules_allow("Context stayed data").`;
  try {
    assert.equal((await e.evaluate(code, data(), undefined, 'dml', ctx)).reason, 'Context stayed data');
    await assert.rejects(e.evaluate(code, data(), undefined, 'dml', snapshot(s, 'finish')), /does not match this boundary/);
    const missing = 'agent_main(_) :- (rules_session_context_complete -> rules_block("Unexpected") ; rules_unknown("Not enabled")).';
    assert.equal((await e.evaluate(missing, data(), undefined, 'dml')).kind, 'incomplete');
  } finally { e.close(); }
});

test('context access is reviewed, old canonical candidates remain unchanged, validation is synthetic and context bodies are not journaled', async () => {
  const f = fixture(), s = session(), repo = new ProgramRepository(f.root, f.store), e = new ProgramEngine(f.root, f.store);
  try {
    const old = ProgramCandidate.parse(candidate(f, repo)); assert.equal('contextAccess' in old, false); assert.equal('sessionContext' in old.fixtures[0], false);
    const oldBundle = sealProgram(old, { validator: 'rules.dml.validate.v1', sdk: '0.7.2', passed: true, fixtures: [], regressions: [], limitations: [] });
    assert.deepEqual(verifyProgram(oldBundle), oldBundle);
    assert.throws(() => ProgramCandidate.parse({ ...old, contextAccess: access }), /semantic DML/);
    const p = await submitProgram(repo, candidate(f, repo, { code: gate, language: 'dml', contextAccess: access, fixtures: gateFixtures(s) }));
    assert.equal(repo.active(), undefined); await repo.review(p.id, async view => { assert.deepEqual(view.contextAccess, access); return accept(); });
    await e.handle(f.event('request', { intent: 'work' }, { sessionId: s.manager.getSessionId() }));
    s.manager.appendMessage({ role: 'user', content: 'TRANSIENT_PRIVATE_CONTEXT_789', timestamp: 3 });
    const ctx = snapshot(s), event = f.event('before', { operation: data().operation }, { callId: 'contextual', sessionId: s.manager.getSessionId() });
    const r = await e.handle(event, undefined, { sessionContext: ctx, isCurrent: () => true }); assert.equal(r.decision.kind, 'approval');
    assert.equal(r.contextVersion, ctx.contextVersion);
    const id = r.decision.nextStep.split(' ').at(-1);
    assert.throws(() => e.authorizeOnce(id, f.taskId, 'contextual', data().operation, event.sessionId, event.turnId, 'f'.repeat(64)), /Permission request changed/);
    assert.deepEqual(await e.handle(event, undefined, { sessionContext: ctx }), r);
    await assert.rejects(e.handle(event, undefined, { sessionContext: unavailableSessionContext() }), /Session context changed/);
    const saved = JSON.stringify(['events', 'meta', 'calls', 'tasks'].map(table => f.store.db.prepare('SELECT * FROM ' + table).all()));
    assert.doesNotMatch(saved, /TRANSIENT_PRIVATE_CONTEXT_789/);
    const stale = f.event('before', { operation: data().operation }, { callId: 'stale-context', sessionId: s.manager.getSessionId() });
    await assert.rejects(e.handle(stale, undefined, { sessionContext: ctx, isCurrent: () => false }), /Session context changed/);
    assert.equal(f.store.call(f.taskId, 'stale-context'), undefined);
  } finally { e.close(); f.close(); }
});

test('actual SDK contextual examples route scope/answer judgments with explicit missing-context and follow-up fallbacks', async () => {
  const e = new ProgramEvaluator(), s = session(), requests = []; let label;
  e.setHost({ complete: async () => { throw Error('Unexpected task'); }, judge: async request => { requests.push(request); return { answers: request.questions.map(q => ({ id: q.id, kind: q.kind, value: label, basis: 'mock' })) }; } });
  try {
    for (const [value, kind] of [['within', 'pass'], ['outside', 'approval'], ['unknown', 'incomplete']]) {
      label = value; assert.equal((await e.evaluate(source('context-task-scope'), data(), undefined, 'dml', snapshot(s))).kind, kind);
    }
    assert.match(JSON.stringify(requests[0].state), /Do not change the public API/);
    for (const [value, available, kind] of [['complete', false, 'pass'], ['incomplete', true, 'continue'], ['incomplete', false, 'advise'], ['unknown', false, 'incomplete']]) {
      label = value; assert.equal((await e.evaluate(source('context-answer-review'), data({}, { phase: 'finish', operation: null, repairAvailable: available }), undefined, 'dml', snapshot(s, 'finish'))).kind, kind);
    }
    const count = requests.length;
    assert.equal((await e.evaluate(source('context-task-scope'), data(), undefined, 'dml')).kind, 'incomplete'); assert.equal(requests.length, count);
  } finally { e.close(); }
});

test('mock pi + actual SDK: context opt-in warning, permission invalidation on edits and preserved opt-in on ordinary teaching', async () => {
  const f = fixture(), s = session(); let editDuringPermission = false, allow = false;
  const h = harness(f, { select: (_title, choices) => {
    if (choices.includes('Apply')) return 'Apply';
    if (editDuringPermission) { s.manager.appendMessage({ role: 'user', content: 'NEW_CONTEXT_DURING_PERMISSION', timestamp: 3 }); return 'Allow once'; }
    return allow ? 'Allow once' : 'Keep blocked';
  } });
  // The host supplies the real public projection API; remaining callbacks/UI are synthetic.
  h.ctx.sessionManager = s.manager;
  const repo = new ProgramRepository(f.root, f.store);
  try {
    const p = await h.execute('rules_submit_proposal', { candidate: JSON.stringify(candidate(f, repo, { code: gate, language: 'dml', contextAccess: access, fixtures: gateFixtures(s) })) });
    assert.equal(p.details.status, 'accepted'); assert.match(h.dialogs[0][0], /CONTEXT ACCESS: active-branch/);
    await h.emit('input', { source: 'interactive', text: 'An ordinary task' }); await h.emit('before_agent_start');
    editDuringPermission = true;
    const blocked = await h.emit('tool_call', { toolName: 'write', input: { path: 'src/ordinary.ts', content: 'new' }, toolCallId: 'stale-permission' });
    assert.equal(blocked.block, true); assert.match(blocked.reason, /Permission request changed/);
    editDuringPermission = false; allow = true;
    assert.equal(await h.emit('tool_call', { toolName: 'write', input: { path: 'src/ordinary.ts', content: 'new' }, toolCallId: 'fresh-permission' }), undefined);
    const task = f.store.current(s.manager.getSessionId(), 'pi');
    assert.equal(f.store.call(task.id, 'fresh-permission').data.allowed, true);
    const changed = candidate(f, repo, { code: gate, language: 'dml', summary: 'Keep the contextual review policy', fixtures: gateFixtures(s) });
    delete changed.contextAccess;
    await h.execute('rules_submit_proposal', { candidate: JSON.stringify(changed) }); assert.deepEqual(repo.active().candidate.contextAccess, access);
  } finally { await h.close(); f.close(); }
});

test('mock selected-model bridge + actual SDK: context edits during inference invalidate an allow; native usage alone does not', async () => {
  const f = fixture(), s = session(); let changeContext = false;
  const model = { id: 'selected-fixture', provider: 'fixture', api: 'openai-responses' };
  const usage = { input: 1, output: 1, cacheRead: 0, cacheWrite: 0, totalTokens: 2, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } };
  const registry = { streamSimple: () => ({
    async *[Symbol.asyncIterator]() {
      s.manager.appendUsage('deepclause', model.provider, model.id, usage);
      if (changeContext) s.manager.appendContextEdit(s.manager.getBranch().find(e => e.type === 'message').id, { content: 'Changed constraints during inference' });
      yield { type: 'text_delta', delta: '{"answers":[{"value":"within"}]}' };
    },
    result: async () => ({ role: 'assistant', api: model.api, provider: model.provider, model: model.id, content: [{ type: 'text', text: '{"answers":[{"value":"within"}]}' }], stopReason: 'stop', usage, timestamp: 3 }),
  }) };
  const h = harness(f, { model, modelRegistry: registry }); h.ctx.sessionManager = s.manager;
  const repo = new ProgramRepository(f.root, f.store);
  const fixtures = [
    { name: 'within', category: 'positive', input: data(), sessionContext: snapshot(s), expected: outcome('pass', 'Operation assessed within task scope; native permissions unchanged'), judgeReplies: [[{ value: 'within' }]] },
    { name: 'outside', category: 'negative', input: data(), sessionContext: snapshot(s), expected: outcome('approval', 'This operation may exceed the earlier task constraints; review the whole action'), judgeReplies: [[{ value: 'outside' }]] },
    { name: 'missing', category: 'unknown', input: data(), expected: outcome('incomplete', 'Task-scope review needs complete active-branch context') },
  ];
  try {
    assert.equal((await h.execute('rules_submit_proposal', { candidate: JSON.stringify(candidate(f, repo, { code: source('context-task-scope'), language: 'dml', contextAccess: access, fixtures })) })).details.status, 'accepted');
    await h.emit('input', { source: 'interactive', text: 'Perform a fixture change' }); await h.emit('before_agent_start');
    assert.equal(await h.emit('tool_call', { toolName: 'write', toolCallId: 'usage-only', input: { path: 'src/ordinary.ts', content: 'new' } }), undefined);
    changeContext = true;
    const blocked = await h.emit('tool_call', { toolName: 'write', toolCallId: 'context-edited', input: { path: 'src/ordinary.ts', content: 'newer' } });
    assert.equal(blocked.block, true); assert.match(blocked.reason, /Session context changed during assessment/);
  } finally { await h.close(); f.close(); }
});

test('mock pi + actual SDK: after uses the current result and finish uses the uncommitted boundary preview', async () => {
  const f = fixture(), s = session(), h = harness(f), repo = new ProgramRepository(f.root, f.store);
  h.ctx.sessionManager = s.manager;
  const code = `agent_main(_) :-
    ( rules_session_context_complete
    -> rules_session_context(C), get_dict(phase,C,Phase),
       ( Phase="after" -> get_dict(current,C,Now), get_dict(result,Now,R), get_dict(content,R,[B]), get_dict(text,B,T), rules_note(T)
       ; Phase="finish" -> get_dict(messages,C,Ms), last(Ms,M), get_dict(content,M,[B]), get_dict(text,B,T), rules_note(T)
       ; rules_allow("No review") )
    ; rules_unknown("Missing context") ).`;
  try {
    const after = captureSessionContext(s.ctx, access, { phase: 'after', current: { result: { content: [{ type: 'text', text: 'CURRENT_AFTER' }], isError: false } } });
    const fixtures = [
      { name: 'before', category: 'positive', input: data(), sessionContext: snapshot(s), expected: outcome('pass', 'No review') },
      { name: 'after', category: 'negative', input: data({}, { phase: 'after', operation: null }), sessionContext: after, expected: outcome('advise', 'CURRENT_AFTER') },
      { name: 'missing', category: 'unknown', input: data(), expected: outcome('incomplete', 'Missing context') },
    ];
    const p = await h.execute('rules_submit_proposal', { candidate: JSON.stringify(candidate(f, repo, { code, language: 'dml', contextAccess: access, fixtures })) });
    assert.equal(p.details.status, 'accepted');
    await h.emit('input', { source: 'interactive', text: 'Do the work' }); await h.emit('before_agent_start');
    await h.emit('tool_call', { toolName: 'write', toolCallId: 'fresh-after', input: { path: 'src/ordinary.ts', content: 'old proposed input' } });
    await h.emit('tool_result', { toolName: 'write', toolCallId: 'fresh-after', input: { path: 'src/ordinary.ts' }, isError: false, content: [{ type: 'text', text: 'CURRENT_AFTER' }] });
    assert.match(h.messages.at(-1).content, /CURRENT_AFTER/);
    const projection = s.manager.buildSessionProjection();
    const preview = { contextEntries: projection.entries, contextMessages: projection.messages, llmMessages: [], pendingMessages: [{ role: 'assistant', content: [{ type: 'text', text: 'PENDING_FINAL' }], timestamp: 9 }], canContinue: true };
    await h.emit('agent_before_settle', { entries: [], context: preview }); await h.emit('agent_settled', { aborted: false });
    assert.match(h.messages.at(-1).content, /PENDING_FINAL/);
  } finally { await h.close(); f.close(); }
});
