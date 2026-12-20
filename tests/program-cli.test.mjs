import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fixture } from './helpers.mjs';
import { candidate } from './program-helpers.mjs';
import { Store, statePath } from '../dist/packages/state/src/index.js';
import { ProgramRepository } from '../dist/packages/state/src/program.js';
const bin = resolve('bin/dc-rules.mjs');
const run = (f, args, input) => spawnSync(process.execPath, [bin, ...args, '--root=' + f.root], { encoding: 'utf8', input, timeout: 40000 });

test('actual CLI: usable before activation, generic proposal is pending, headless cannot review', () => {
  const f = fixture(); const own = new ProgramRepository(f.root, f.store);
  try {
    for (const host of ['claude', 'codex']) {
      const unsupported = run(f, ['init', '--agents=' + host, '--dry-run']);
      assert.equal(unsupported.status, 2); assert.match(unsupported.stderr, /integrations are TODO/);
      assert.equal(existsSync(join(f.root, host === 'codex' ? '.codex/hooks.json' : '.claude/settings.local.json')), false);
    }
    const initial = run(f, ['policy']); assert.equal(initial.status, 0, initial.stderr); assert.equal(JSON.parse(initial.stdout).status.activeRevision, null);
    mkdirSync(join(f.root, '.pi/deepclause/rules'), { recursive: true });
    const file = '.pi/deepclause/rules/candidate.json'; writeFileSync(join(f.root, file), JSON.stringify(candidate(f, own, { baseLegacyRevision: null })));
    const submit = run(f, ['propose', '--proposal=' + file]); assert.equal(submit.status, 0, submit.stderr); const p = JSON.parse(submit.stdout);
    assert.equal(p.status, 'pending'); assert.equal(p.activated, false);
    const status = run(f, ['status', '--format=json']); assert.equal(status.status, 0, status.stderr); const state = JSON.parse(status.stdout); assert.equal(state.activeRevision, null); assert.equal(state.pending[0].id, p.id);
    const review = run(f, ['review', p.id], 'yes\n'); assert.equal(review.status, 2); assert.match(review.stderr, /trusted terminal/);
    const forbidden = run(f, ['review', p.id, '--yes'], 'yes\n'); assert.equal(forbidden.status, 2);
    assert.equal(existsSync(join(f.root, '.pi/deepclause/rules/policy.dml')), false);
    const db = new Store(statePath(f.root)); try { assert.equal(new ProgramRepository(f.root, db).active(), undefined); } finally { db.close(); }
  } finally { rmSync(dirname(statePath(f.root)), { recursive: true, force: true }); f.close(); }
});

test('actual MCP transport: two proposal-only tools; no approval endpoint or activation from assistant input', () => {
  const f = fixture(); const repo = new ProgramRepository(f.root, f.store);
  try {
    const input = [
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', clientInfo: { name: 'fixture', version: '1' }, capabilities: {} } },
      { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
      { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'rules_submit_proposal', arguments: { candidate: JSON.stringify(candidate(f, repo, { baseLegacyRevision: null })) } } },
      { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'rules_confirm_policy', arguments: { approved: true, human: true } } },
    ].map(v => JSON.stringify(v)).join('\n') + '\n';
    const result = run(f, ['mcp'], input); assert.equal(result.status, 0, result.stderr);
    const replies = result.stdout.trim().split('\n').map(v => JSON.parse(v)); assert.equal(replies.length, 4);
    assert.deepEqual(replies[1].result.tools.map(t => t.name), ['rules_policy_context', 'rules_submit_proposal']);
    assert.equal(JSON.parse(replies[2].result.content[0].text).activated, false); assert.equal(replies[3].result.isError, true);
    const db = new Store(statePath(f.root)); try { const external = new ProgramRepository(f.root, db); assert.equal(external.active(), undefined); assert.equal(external.pending().length, 1); } finally { db.close(); }
  } finally { rmSync(dirname(statePath(f.root)), { recursive: true, force: true }); f.close(); }
});

test('actual CLI demo: isolated worktree, validated pending example, usable launch instructions, no trust/model/commit/activation', () => {
  const f = fixture(); let demo;
  try {
    const result = run(f, ['demo']); assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /^\[DeepClause\] Pending demonstration/); assert.equal(result.stdout.trim().startsWith('{'), false);
    const directory = result.stdout.match(/^Project: (.+)$/m)[1]; demo = JSON.parse(readFileSync(join(directory, 'TRY_IT.json'), 'utf8'));
    assert.equal(demo.policyActivated, false); assert.equal(demo.modelRequestStarted, false); assert.equal(demo.gitCommitCreated, false);
    assert.ok(demo.directory.startsWith(join(f.root, '.pi/deepclause/rules/plans/try-it/')));
    assert.match(demo.launchCommand, /pi -e/); assert.match(demo.reviewCommand, /^\/dc-rules-active review /);
    assert.equal(readFileSync(join(demo.directory, 'src/generated/schema.ts'), 'utf8'), 'export const sentinel = "UNCHANGED";\n');
    assert.ok(readdirSync(demo.directory).includes('TRY_IT.json')); assert.equal(readdirSync(demo.directory).includes('.deepclause'), false);
    const db = new Store(statePath(demo.directory)); try { const repo = new ProgramRepository(demo.directory, db); assert.equal(repo.active(), undefined); assert.equal(repo.pending()[0].id, demo.proposalId); } finally { db.close(); }
    assert.equal(existsSync(join(demo.directory, '.pi/deepclause/rules/policy.dml')), false);
    const check = spawnSync('git', ['rev-parse', '--verify', 'HEAD'], { cwd: demo.directory, encoding: 'utf8' }); assert.notEqual(check.status, 0);
  } finally { if (demo) rmSync(dirname(statePath(demo.directory)), { recursive: true, force: true }); f.close(); }
});
