import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diagnoseCodexSandbox } from '../dist/apps/cli/src/diagnostics.js';

const normal = { exitCode: 0, output: '', cancelled: false, timedOut: false, truncated: false, unavailable: false };
const options = (result, restriction = '1\n') => ({ platform: 'linux', runner: async () => ({ ...normal, ...result }), readRestriction: () => restriction });

test('Codex sandbox preflight executes only a bounded native no-op without permission or model flags', async () => {
  let calls = 0;
  const result = await diagnoseCodexSandbox('/fixture', {
    ...options({}),
    runner: async (executable, args, cwd, timeoutMs, signal) => {
      calls++;
      assert.equal(executable, 'codex');
      assert.deepEqual(args, ['--sandbox', 'workspace-write', 'sandbox', 'linux', '--', '/usr/bin/true']);
      assert.equal(cwd, '/fixture'); assert.equal(timeoutMs, 5000); assert.equal(signal, undefined);
      return normal;
    }
  });
  assert.equal(calls, 1); assert.equal(result.status, 'ready'); assert.equal(result.code, 'ok');
  assert.equal(result.modelRequestStarted, false); assert.equal(result.settingsChanged, false);
  assert.match(result.reason, /does not certify hook delivery/);
});

test('Codex preflight recognizes loopback denial without claiming AppArmor causality or leaking output', async () => {
  const result = await diagnoseCodexSandbox('/fixture', options({ exitCode: 1, output: 'private-token=do-not-record\nbwrap: loopback: Failed RTM_NEWADDR: Operation not permitted\n' }));
  assert.equal(result.status, 'blocked'); assert.equal(result.code, 'loopback-denied'); assert.equal(result.exitCode, 1);
  assert.equal(result.userNamespaceRestriction, 'enabled'); assert.equal(result.apparmorMayBeInvolved, true);
  assert.equal(result.rootCauseConfirmed, false); assert.doesNotMatch(JSON.stringify(result), /private-token|do-not-record/);
  assert.match(result.nextStep, /Do not disable the sandbox/);
});

test('Codex preflight separates namespace denial, generic failure and unavailable execution', async () => {
  const denied = await diagnoseCodexSandbox('/fixture', options({ exitCode: 1, output: 'bwrap: Creating new namespace failed: Operation not permitted' }, '0'));
  assert.equal(denied.code, 'namespace-denied'); assert.equal(denied.apparmorMayBeInvolved, false);
  const generic = await diagnoseCodexSandbox('/fixture', options({ exitCode: 2, output: 'private parser configuration contents' }));
  assert.equal(generic.code, 'probe-failed'); assert.equal(generic.status, 'blocked'); assert.equal(generic.apparmorMayBeInvolved, false);
  assert.doesNotMatch(JSON.stringify(generic), /private parser/);
  for (const result of [{ timedOut: true }, { truncated: true }, { cancelled: true }, { unavailable: true }, { exitCode: null }]) {
    const unavailable = await diagnoseCodexSandbox('/fixture', options(result));
    assert.equal(unavailable.status, 'unavailable'); assert.equal(unavailable.code, 'probe-unavailable');
  }
});

test('Codex preflight treats missing kernel metadata and runner failures as unknown', async () => {
  for (const readRestriction of [() => { throw Error('unreadable'); }, () => 'unexpected']) {
    const result = await diagnoseCodexSandbox('/fixture', { ...options({}), readRestriction });
    assert.equal(result.userNamespaceRestriction, 'unknown'); assert.equal(result.status, 'ready');
  }
  const failure = await diagnoseCodexSandbox('/fixture', { ...options({}), runner: async () => { throw Error('private error'); } });
  assert.equal(failure.status, 'unavailable'); assert.doesNotMatch(JSON.stringify(failure), /private error/);
});

test('Codex Linux preflight never invokes a Linux helper on other platforms', async () => {
  for (const platform of ['darwin', 'win32']) {
    const result = await diagnoseCodexSandbox('/fixture', { platform, runner: async () => { assert.fail('must not execute'); }, readRestriction: () => { assert.fail('must not read'); } });
    assert.equal(result.status, 'not-applicable'); assert.equal(result.rootCauseConfirmed, false);
  }
});
