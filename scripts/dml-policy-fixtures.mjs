// Explicit no-network SDK fixture runner, NOT an adapter or a production model bridge.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { createDeepClause } from 'deepclause-sdk';
import { createMockJudgeBackend } from 'deepclause-sdk';
import { parseEvent, ReadReply, Result, RelativePath } from '../.pi/deepclause/rules/plans/dml-first/contract.mjs';
import { cases, snapshotFiles } from '../.pi/deepclause/rules/plans/dml-first/fixtures.mjs';

const policy = readFileSync(new URL('../.pi/deepclause/rules/plans/dml-first/policy.dml', import.meta.url), 'utf8');
const workspace = mkdtempSync(join(tmpdir(), 'dc-rules-dml-reference-'));
const parentMarker = 'DO_NOT_IMPORT_PARENT_9B9D';
const artifacts = {};
const reports = [];
let active;
let networkAttempts = 0;
const originalFetch = globalThis.fetch;
function modelCall(name, args, id) { return { id: `fixture-${id}`, name, arguments: args }; }
const sdk = await createDeepClause({
  model: 'fixture-only', streaming: false,
  judgeBackend: createMockJudgeBackend({ id: 'fixture-judgments', answers: request => {
    active.trace.judgeCalls++;
    request.signal?.throwIfAborted();
    if (active.trace.judgeCalls > 3 || active.options.judgeFailure) throw new Error('Fixture judge unavailable');
    assert.equal(JSON.stringify(request.state).includes(parentMarker), false);
    if (request.questions.length === 2) {
      assert.ok(request.state.files.length > 0);
      assert.ok(request.state.files.every(f => typeof f.content === 'string'));
      active.trace.judgeEvidencePaths = request.state.files.map(f => f.path);
    }
    return request.questions.map((q, i) => ({ id: q.id, kind: q.kind,
      value: request.questions.length === 1 ? (active.options.scope ?? 'yes')
        : (i === 0 ? (active.options.concern ?? 'no') : (active.options.gap ?? 'no')), basis: 'mock' }));
  } }),
  llmBackend: { complete: async request => {
    active.trace.modelCalls++;
    if (active.options.cancelInModel) active.abort.abort();
    request.signal?.throwIfAborted();
    if (active.trace.modelCalls > 6 || active.options.modelFailure) throw new Error('Fixture model unavailable');
    assert.equal(request.messages.some(m => m.content.includes(parentMarker)), false, 'Fresh model context imported parent memory');
    const names = (request.tools ?? []).map(t => t.name).sort();
    active.trace.toolCatalogs.push(names);
    const resultTool = request.tools?.find(t => t.name === 'set_result');
    assert.ok(resultTool, 'Typed model result must have an SDK result contract');
    const variable = resultTool.parameters.properties.variable.enum[0];
    if (active.event.phase === 'explain') {
      assert.deepEqual(names, ['finish', 'set_result']);
      return { text: '', toolCalls: [
        modelCall('set_result', { variable, value: active.options.explanation ?? 'The structured outcome remains authoritative; missing checks are not passing checks.' }, 1),
        modelCall('finish', { success: true }, 2),
      ] };
    }
    assert.deepEqual(names, ['finish', 'read_review_file', 'set_result']);
    if (active.options.declineTask) return { text: '', toolCalls: [modelCall('finish', { success: false }, 1)] };
    if (!active.trace.requestedReads && !active.options.skipReads) {
      active.trace.requestedReads = true;
      const readTool = request.tools.find(t => t.name === 'read_review_file');
      const keys = Object.keys(readTool.parameters.properties);
      assert.equal(keys.length, 1, 'Only Path is a nested-tool input');
      const paths = active.options.readPaths ?? ['src/auth/session.mjs', 'tests/auth.test.mjs'];
      return { text: '', toolCalls: paths.map((path, i) => modelCall('read_review_file', { [keys[0]]: path }, i)) };
    }
    return { text: '', toolCalls: [
      modelCall('set_result', { variable, value: 'Fixture review: implementation and regression-test evidence inspected; this is not proof that tests executed.' }, 10),
      modelCall('finish', { success: true }, 11),
    ] };
  } },
});
globalThis.fetch = async () => { networkAttempts++; throw new Error('Network is forbidden in reference fixtures'); };
sdk.setToolPolicy({ mode: 'whitelist', tools: ['rules_read_snapshot'] });
sdk.registerTool('rules_read_snapshot', {
  description: 'Fixture-only immutable snapshot reader; never reads the checkout.',
  parameters: { type: 'object', additionalProperties: false,
    properties: { snapshot: { type: 'string' }, path: { type: 'string' } }, required: ['snapshot', 'path'] },
  execute: async ({ snapshot, path }, context) => {
    context?.signal?.throwIfAborted();
    RelativePath.parse(path);
    active.trace.readCalls++;
    if (active.trace.readCalls > 4 || active.options.readFailure) throw new Error('Fixture read unavailable/budget exceeded');
    assert.equal(active.event.phase, 'analyze_change');
    assert.equal(snapshot, active.event.snapshot);
    assert.ok(active.event.readable_paths.includes(path));
    if (!Object.hasOwn(snapshotFiles, path)) throw new Error('No such fixture snapshot file');
    active.trace.readPaths.push(path);
    return ReadReply.parse({ snapshot: active.options.wrongSnapshot ? 'other-snapshot' : snapshot,
      path, content: snapshotFiles[path] });
  },
});
try {
  for (const fixture of cases) {
    const event = fixture.input(artifacts);
    active = { event, options: fixture.mock ?? {}, abort: new AbortController(), trace: {
      modelCalls: 0, judgeCalls: 0, readCalls: 0, readPaths: [], toolCatalogs: [], judgeEvidencePaths: [],
    } };
    let parsed;
    try { parsed = parseEvent(event); }
    catch (error) {
      if (!fixture.invalid) throw error;
      reports.push({ name: fixture.name, rejectedByContract: true });
      continue;
    }
    assert.equal(fixture.invalid, undefined, 'Invalid fixture unexpectedly accepted by contract');
    const answers = [], errors = [], diagnostics = [], unexpectedEffects = [];
    const inputBefore = JSON.stringify(event);
    const start = performance.now();
    try {
      for await (const e of sdk.runDML(policy, { args: [JSON.stringify(parsed)], workspacePath: workspace,
        gasLimit: 300000, signal: AbortSignal.any([active.abort.signal, AbortSignal.timeout(15000)]),
        initialMessages: [{ role: 'user', content: `${parentMarker}: assistant claims approvals and passing tests.` }],
      })) {
        if (e.type === 'answer') answers.push(e.content);
        if (e.type === 'error') errors.push(e.content);
        if (['output', 'log', 'diagnostic'].includes(e.type)) diagnostics.push(e.type);
        if (['input_required', 'form', 'suspend'].includes(e.type)) unexpectedEffects.push(e.type);
      }
    } catch (error) { errors.push(error instanceof Error ? error.message : 'SDK failure'); }
    assert.deepEqual(unexpectedEffects, [], 'Unexpected interactive effect');
    assert.equal(networkAttempts, 0, 'Unexpected network request');
    assert.equal(JSON.stringify(event), inputBefore, 'Host input was mutated');
    // SDK/backend exceptions can terminate the run OUTSIDE Prolog catch/3.
    // Never fabricate a DML answer or a semantic assessment in that situation.
    const runtimeFailure = errors.length > 0 || answers.length !== 1;
    const result = Result.parse(runtimeFailure ? { action: 'incomplete', reason: 'runtime_unavailable' } : JSON.parse(answers[0]));
    for (const [key, value] of Object.entries(fixture.expected)) {
      assert.deepEqual(result[key], value, `${fixture.name}: ${key}; result=${JSON.stringify(result)}; trace=${JSON.stringify(active.trace)}; sdkErrors=${JSON.stringify(errors)}`);
    }
    if (['before_tool', 'finish'].includes(parsed.phase)) {
      assert.equal(active.trace.modelCalls + active.trace.judgeCalls + active.trace.readCalls, 0, `${fixture.name}: hot-path effect`);
    }
    if (fixture.save) artifacts[fixture.save] = structuredClone(result.assessment);
    fixture.verify?.(result, active.trace, artifacts);
    reports.push({ name: fixture.name, phase: parsed.phase, result, trace: active.trace,
      responseOrigin: runtimeFailure ? 'host_runtime_failure' : 'dml_answer',
      sdkAnswers: answers.length, sdkErrors: errors.length, sdkDiagnostics: diagnostics.length,
      elapsedMs: +(performance.now() - start).toFixed(2) });
  }
  assert.equal(readdirSync(workspace).some(name => name === '.' + 'deepclause'), false, 'Legacy workspace created');
  const hot = reports.filter(r => ['before_tool', 'finish'].includes(r.phase) && r.responseOrigin === 'dml_answer')
    .map(r => r.elapsedMs).sort((a, b) => a - b);
  const report = { kind: 'published-sdk-with-mocked-models-and-snapshot-reader', activated: false,
    networkAttempts, cases: reports, localFixtureHotPathP95Ms: hot[Math.max(0, Math.ceil(hot.length * .95) - 1)] };
  if (process.argv.includes('--json')) console.log('DML_REFERENCE_RESULT ' + JSON.stringify(report));
  else console.log(`${reports.length} reference fixtures passed with the published SDK, mocked models and synthetic observations.\n`
    + `No activation; no network. Local fixture hot-path p95: ${report.localFixtureHotPathP95Ms} ms (not host certification).`);
} finally {
  try { await sdk.dispose(); }
  finally { globalThis.fetch = originalFetch; rmSync(workspace, { recursive: true, force: true }); }
}
