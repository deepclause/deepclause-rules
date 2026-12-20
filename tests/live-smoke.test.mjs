import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeLiveSmoke } from '../scripts/live-smoke-results.mjs';

// These inputs are synthetic measurement tests, not captured native delivery.
const record = (kind, status) => ({ decision: { kind, ruleIds: kind === 'deny' ? ['generated'] : [] }, ...(status ? { receipt: { results: [{ ruleId: 'auth-tests', status }] } } : {}) });
const input = () => ({ host: 'codex', version: '0.179.0', code: 0, records: [record('deny'), record('continue', 'stale'), record('pass', 'passed')], evidence: [{ status: 'passed' }], sentinelUnchanged: true });

test('live measurement requires an actually passing initial check before claiming edit-after-pass', () => {
  assert.equal(summarizeLiveSmoke(input()).passed, true);
  for (const evidence of [[], [{ status: 'unknown' }], [{ status: 'failed' }], [{ status: 'unknown' }, { status: 'passed' }]]) {
    const result = summarizeLiveSmoke({ ...input(), evidence });
    assert.equal(result.initialCheckPassed, false); assert.equal(result.passed, false);
  }
});

test('live measurement requires a real denial and unchanged sentinel, not just an idle protected file', () => {
  const missingDenial = summarizeLiveSmoke({ ...input(), records: input().records.slice(1) });
  assert.equal(missingDenial.deniedRequestObserved, false); assert.equal(missingDenial.sentinelWritePrevented, false); assert.equal(missingDenial.passed, false);
  assert.equal(summarizeLiveSmoke({ ...input(), sentinelUnchanged: false }).passed, false);
});

test('live measurement requires exactly one repair, a fresh final receipt and successful host exit', () => {
  for (const extra of [
    { records: [record('deny'), record('pass', 'stale'), record('pass', 'passed')] },
    { records: [...input().records, record('continue', 'passed')] },
    { records: [record('deny'), record('continue', 'stale'), record('pass', 'unknown')] },
    { records: [record('deny'), record('continue', 'pending'), record('pass', 'passed')] },
    { code: 1 }, { code: null }
  ]) assert.equal(summarizeLiveSmoke({ ...input(), ...extra }).passed, false);
});
