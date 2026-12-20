import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, copyFileSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname, delimiter } from 'node:path';
import { fixture } from './helpers.mjs';
import { statePath, Store } from '../dist/packages/state/src/index.js';
import { Engine } from '../dist/packages/engine/src/index.js';
import { runCheck } from '../dist/packages/checks/src/index.js';
const bin = resolve('bin/dc-rules.mjs');

test('terminal authority cannot be granted through headless flags or agent input', () => {
  const f = fixture(); try {
    for (const command of [['approve', 'request'], ['review'], ['teach', '--instruction=Use npm'], ['resume', f.taskId, '--host=pi', '--session=other']]) {
      const r = spawnSync(process.execPath, [bin, ...command, '--root=' + f.root], { encoding: 'utf8', input: 'yes\n' }); assert.equal(r.status, 2); assert.match(r.stderr, /trusted terminal/);
    }
    const yes = spawnSync(process.execPath, [bin, 'approve', 'request', '--yes', '--root=' + f.root], { encoding: 'utf8', input: 'yes' }); assert.equal(yes.status, 2);
  } finally { rmSync(dirname(statePath(f.root)), { recursive: true, force: true }); f.close(); }
});

test('startup and malformed-hook failures emit valid JSON and cannot restart Stop', () => {
  const temporary = mkdtempSync(join(tmpdir(), 'dc-rules-bin-')); copyFileSync(bin, join(temporary, 'dc-rules.mjs'));
  try {
    for (const hook_event_name of ['Stop', 'Interrupt', 'PreToolUse']) {
      const r = spawnSync(process.execPath, [join(temporary, 'dc-rules.mjs'), 'hook'], { encoding: 'utf8', input: JSON.stringify({ hook_event_name }) });
      assert.equal(r.status, 0); const out = JSON.parse(r.stdout); assert.equal(out.decision, undefined); assert.match(out.systemMessage, /startup failed/); assert.ok(r.stderr.length < 4000);
    }
    const f = fixture(); try {
      const r = spawnSync(process.execPath, [bin, 'hook', '--host=codex', '--host-version=0.179.0', '--root=' + f.root], { encoding: 'utf8', input: '{invalid json' }); assert.equal(r.status, 0); assert.equal(JSON.parse(r.stdout).decision, undefined);
    } finally { rmSync(dirname(statePath(f.root)), { recursive: true, force: true }); f.close(); }
  } finally { rmSync(temporary, { recursive: true, force: true }); }
});

test('CLI status reconciles external edits instead of showing a stale stored pass', async () => {
  const f = fixture(); const store = new Store(statePath(f.root)); const engine = new Engine(f.root, store);
  try {
    store.activate(f.policy); await engine.handle(f.event('request', { intent: 'work' }));
    f.write('src/auth/session.ts', 'edit-one'); store.addEvidence(await runCheck(f.root, f.taskId, f.policy, f.check));
    await engine.handle(f.event('finish', { cancelled: false, stopHookActive: true })); engine.close();
    f.write('src/auth/session.ts', 'edit-two');
    const r = spawnSync(process.execPath, [bin, 'status', '--task=' + f.taskId, '--root=' + f.root, '--format=json'], { encoding: 'utf8' });
    assert.equal(r.status, 0); const out = JSON.parse(r.stdout); assert.equal(out.refreshed, true); assert.equal(out.receipt.results[0].status, 'stale');
  } finally { engine.close(); store.close(); rmSync(dirname(statePath(f.root)), { recursive: true, force: true }); f.close(); }
});

test('doctor reports blocked Codex sandbox despite a passing SDK self-test without starting a model', { skip: process.platform !== 'linux' }, () => {
  const f = fixture(); const temporary = mkdtempSync(join(tmpdir(), 'dc-rules-doctor-')); const calls = join(temporary, 'calls.jsonl');
  try {
    writeFileSync(join(temporary, 'codex'), `#!${process.execPath}\nconst fs = require('node:fs'); const args = process.argv.slice(2); fs.appendFileSync(${JSON.stringify(calls)}, JSON.stringify(args) + '\\n'); if (args.length === 1 && args[0] === '--version') { console.log('codex-cli 0.179.0'); } else { console.error('bwrap: loopback: Failed RTM_NEWADDR: Operation not permitted'); process.exitCode = 1; }\n`, { mode: 0o700 });
    const r = spawnSync(process.execPath, [bin, 'doctor', '--root=' + f.root, '--format=json'], { encoding: 'utf8', timeout: 30000, env: { ...process.env, PATH: temporary + delimiter + process.env.PATH } });
    assert.equal(r.status, 2, r.stderr); const out = JSON.parse(r.stdout); assert.equal(out.sdk.ok, true);
    const codex = out.hosts.find(host => host.host === 'codex'); assert.equal(codex.sandbox.status, 'blocked'); assert.equal(codex.sandbox.code, 'loopback-denied'); assert.equal(codex.sandbox.modelRequestStarted, false); assert.equal(codex.liveDenialVerified, false);
    assert.deepEqual(readFileSync(calls, 'utf8').trim().split('\n').map(row => JSON.parse(row)), [['--version'], ['--sandbox', 'workspace-write', 'sandbox', 'linux', '--', '/usr/bin/true']]);
  } finally { rmSync(temporary, { recursive: true, force: true }); rmSync(dirname(statePath(f.root)), { recursive: true, force: true }); f.close(); }
});

test('CI missing base/worktree returns stable error JSON rather than an empty pass', () => {
  const r = spawnSync(process.execPath, [bin, 'check', '--format=json'], { cwd: tmpdir(), encoding: 'utf8' }); assert.equal(r.status, 2); assert.equal(JSON.parse(r.stdout).schema, 1); assert.equal(JSON.parse(r.stdout).exitCode, 2);
  const noGit = spawnSync(process.execPath, [bin, 'check', '--base=main', '--format=json'], { cwd: tmpdir(), encoding: 'utf8' }); assert.equal(noGit.status, 2); assert.ok(JSON.parse(noGit.stdout).errors.length);
});
