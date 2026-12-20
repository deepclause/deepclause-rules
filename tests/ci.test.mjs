import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fixture } from './helpers.mjs';
import { ciCheck, commitId } from '../dist/apps/cli/src/ci.js';
import { atomicJson, LOCK_PATH, sealPolicy } from '../dist/packages/contracts/src/index.js';

async function scenario(edit, run = false) {
  const f = fixture(); try {
    const base = f.git('rev-parse', 'HEAD').trim(); edit(f); f.git('add', '.'); f.git('commit', '-qm', 'candidate');
    return await ciCheck(f.root, base, 'HEAD', run);
  } finally { f.close(); }
}
test('CI exit 2 with missing required evidence; explicit reviewed run gives exact snapshot success', async () => {
  const edit = f => f.write('src/auth/session.ts', 'candidate');
  const missing = await scenario(edit); assert.equal(missing.exitCode, 2); assert.equal(missing.receipt.results[0].status, 'pending');
  const passed = await scenario(edit, true); assert.equal(passed.exitCode, 0); assert.equal(passed.receipt.results[0].status, 'passed'); assert.ok(passed.base); assert.ok(passed.candidate);
});
test('CI reports protected changes and unapproved manifest changes as violations', async () => {
  assert.equal((await scenario(f => f.write('src/generated/schema.ts', 'net edit'))).exitCode, 1);
  const manifest = await scenario(f => f.write('package.json', JSON.stringify({ dependencies: { jose: '^6.0.0' }, scripts: { test: 'node --test auth.test.mjs' } })));
  assert.equal(manifest.exitCode, 1); assert.equal(manifest.receipt.results[2].status, 'violation');
});
test('CI incomplete takes priority over violations; advisory outcomes do not fail', async () => {
  const mixed = await scenario(f => { f.write('src/generated/schema.ts', 'edit'); f.write('src/auth/session.ts', 'edit'); });
  assert.equal(mixed.exitCode, 2); assert.ok(mixed.receipt.results.some(r => r.status === 'violation'));
  const unrelated = await scenario(f => f.write('README.md', 'unrelated docs')); assert.equal(unrelated.exitCode, 0); assert.ok(unrelated.skippedRules.length);
});
test('CI uses trusted base policy, not a candidate weakening, and reports proposed policy separately', async () => {
  const result = await scenario(f => {
    f.write('src/generated/schema.ts', 'edit'); atomicJson(join(f.root, LOCK_PATH), sealPolicy({ schema: 1, compiler: 'templates.v1', reviewer: 'candidate', reviewedAt: new Date().toISOString(), rules: [], checks: [] }));
  });
  assert.equal(result.exitCode, 1); assert.equal(result.proposedPolicyChanged, true); assert.equal(result.receipt.results[1].status, 'violation');
});
test('CI refuses absent/ambiguous base, wrong candidate checkout and dirty inputs', async () => {
  const f = fixture(); try {
    await assert.rejects(ciCheck(f.root, 'missing-ref', 'HEAD', false)); assert.throws(() => commitId(f.root, '--all'));
    const base = f.git('rev-parse', 'HEAD').trim(); f.write('untracked.txt', 'human'); await assert.rejects(ciCheck(f.root, base, 'HEAD', false), /clean isolated/);
    const result = spawnSync(process.execPath, [resolve('bin/dc-rules.mjs'), 'check', '--root=' + f.root, '--base=missing', '--format=json'], { encoding: 'utf8' });
    assert.equal(result.status, 2); assert.equal(JSON.parse(result.stdout).exitCode, 2); assert.equal(JSON.parse(result.stdout).schema, 1);
  } finally { f.close(); }
});
