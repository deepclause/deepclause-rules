import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cases } from '../.pi/deepclause/rules/plans/dml-first/fixtures.mjs';

const directory = new URL('../.pi/deepclause/rules/plans/dml-first/', import.meta.url);
const project = new URL('../', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', directory), 'utf8'));

test('DML-first reference manifest binds the exact review draft, not an activation', () => {
  assert.equal(manifest.activation, 'not_activated');
  assert.equal(manifest.sdk, 'deepclause-sdk@0.7.2');
  assert.deepEqual(manifest.nativeEffectsPerformed, []);
  for (const artifact of manifest.artifacts) {
    assert.match(artifact.path, /^(AGENTS\.md|policy\.dml|contract\.mjs|fixtures\.mjs)$/);
    const digest = createHash('sha256').update(readFileSync(new URL(artifact.path, directory))).digest('hex');
    assert.equal(digest, artifact.sha256, `${artifact.path}: draft bindings need explicit regeneration/review`);
  }
  const lines = readFileSync(new URL('AGENTS.md', directory), 'utf8').split('\n');
  assert.deepEqual(manifest.sourceMap.map(s => s.lines[0]), [3, 4, 5, 6, 7, 8, 9]);
  for (const span of manifest.sourceMap) assert.ok(lines[span.lines[0] - 1].startsWith('- '));
  assert.deepEqual(manifest.phases.before_tool, { model: false, tools: [] });
  assert.deepEqual(manifest.phases.finish, { model: false, tools: [] });
});

test('reference policy: published SDK execution with synthetic observations and mocked models', { timeout: 180000 }, async t => {
  const lock = new URL('../.pi/deepclause/rules/rules.lock.json', import.meta.url);
  const before = existsSync(lock) ? readFileSync(lock, 'utf8') : null;
  const child = spawnSync(process.execPath, ['--max-old-space-size=384',
    fileURLToPath(new URL('../scripts/dml-policy-fixtures.mjs', import.meta.url)), '--json'],
  { cwd: project, encoding: 'utf8', timeout: 170000, maxBuffer: 8 * 1024 * 1024 });
  assert.equal(child.error, undefined);
  assert.equal(child.signal, null, child.stderr);
  assert.equal(child.status, 0, child.stderr || child.stdout);
  const line = child.stdout.split('\n').find(s => s.startsWith('DML_REFERENCE_RESULT '));
  assert.ok(line, 'Missing fixture report');
  const report = JSON.parse(line.slice('DML_REFERENCE_RESULT '.length));
  assert.equal(report.kind, 'published-sdk-with-mocked-models-and-snapshot-reader');
  assert.equal(report.activated, false);
  assert.equal(report.networkAttempts, 0);
  assert.equal(report.cases.length, cases.length);
  assert.equal(existsSync(lock) ? readFileSync(lock, 'utf8') : null, before, 'Active project policy changed');
  for (const fixture of report.cases) await t.test(fixture.name, () => {
    if (fixture.rejectedByContract) { assert.equal(fixture.result, undefined); return; }
    if (fixture.responseOrigin === 'host_runtime_failure') {
      assert.equal(fixture.result.action, 'incomplete');
      assert.equal(fixture.result.reason, 'runtime_unavailable');
    } else {
      assert.equal(fixture.responseOrigin, 'dml_answer');
      assert.equal(fixture.sdkAnswers, 1);
      assert.equal(fixture.sdkErrors, 0);
    }
    if (['before_tool', 'finish'].includes(fixture.phase)) {
      assert.equal(fixture.trace.modelCalls + fixture.trace.judgeCalls + fixture.trace.readCalls, 0);
    }
  });
  t.diagnostic(`${report.cases.length} reference fixtures; local fixture hot-path p95 ${report.localFixtureHotPathP95Ms} ms, not a live-host benchmark.`);
});
