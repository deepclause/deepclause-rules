import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { fixture } from './helpers.mjs';
import { nativeEvent, handleNative, hostOutput, fixtureVersions, degradedOutput } from '../dist/packages/adapters/native.js';
import { applyInstall, uninstall, hookConfig } from '../dist/apps/cli/src/install.js';
import rulesExtension from '../dist/packages/adapters/pi/src/index.js';
import { runCheck } from '../dist/packages/checks/src/index.js';

for (const host of ['codex', 'claude']) test(`${host} replay: denial, structured result, stale repair budget and cancellation`, async () => {
  const f = fixture(); try {
    let turn = 'native-turn'; const common = { session_id: 'native-session', cwd: f.root, ...(host === 'codex' ? { turn_id: turn } : { prompt_id: turn }) };
    const run = (name, fields = {}) => handleNative(f.engine, host, fixtureVersions[host], { ...common, hook_event_name: name, ...fields });
    await run('UserPromptSubmit', { prompt: 'Fix expired sessions' });
    const denial = await run('PreToolUse', { tool_name: host === 'codex' ? 'apply_patch' : 'Write', tool_use_id: 'write-protected', tool_input: host === 'codex' ? { command: '*** Begin Patch\n*** Update File: src/generated/schema.ts\n@@\n-a\n+b\n*** End Patch' } : { file_path: 'src/generated/schema.ts', content: 'bad' } });
    assert.equal(denial.hookSpecificOutput.permissionDecision, 'deny');
    assert.notEqual(denial.hookSpecificOutput.permissionDecision, 'allow');
    f.write('src/auth/session.ts', 'changed');
    await run('PreToolUse', { tool_name: 'Bash', tool_use_id: 'check', tool_input: { command: `${process.execPath} check.mjs` } });
    await run('PostToolUse', { tool_name: 'Bash', tool_use_id: 'check', tool_input: { command: `${process.execPath} check.mjs` }, tool_response: { exit_code: 0 } });
    let stop = await run('Stop', { stop_hook_active: false }); assert.equal(stop.decision, undefined);
    f.write('src/auth/session.ts', 'changed-again');
    stop = await run('Stop', { stop_hook_active: false }); assert.equal(stop.decision, 'block');
    // Codex may deliver its Stop continuation as another prompt in the SAME host turn.
    await run('UserPromptSubmit', { prompt: 'Fix again' });
    stop = await run('Stop', { stop_hook_active: true }); assert.equal(stop.decision, undefined);
    await run('Interrupt'); stop = await run('Stop', { stop_hook_active: false }); assert.equal(stop.decision, undefined);
    assert.ok(f.store.get(`delivery:${host}:PreToolUse`));
  } finally { f.close(); }
});

test('native unstructured success stays unknown; untested version degrades without fake authority', async () => {
  const f = fixture(); try {
    const common = { session_id: 'native', cwd: f.root, turn_id: 'turn' };
    await handleNative(f.engine, 'codex', fixtureVersions.codex, { ...common, hook_event_name: 'UserPromptSubmit', prompt: 'Fix auth' });
    f.write('src/auth/session.ts', 'edit');
    await handleNative(f.engine, 'codex', fixtureVersions.codex, { ...common, hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_use_id: 'check', tool_input: { command: `${process.execPath} check.mjs` } });
    await handleNative(f.engine, 'codex', fixtureVersions.codex, { ...common, hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_use_id: 'check', tool_response: 'Success, exit 0' });
    const task = f.store.current('native', 'codex'); assert.equal(f.store.evidence(task.id)[0].status, 'unknown');
    const unknown = await handleNative(f.engine, 'claude', '0.0.0', { session_id: 'new', cwd: f.root, hook_event_name: 'PreToolUse', tool_name: 'Write', tool_input: { file_path: 'src/generated/a' } });
    assert.equal(unknown.hookSpecificOutput, undefined); assert.match(unknown.systemMessage, /disabled/);
    const fail = degradedOutput('PreToolUse', new Error('SDK unavailable'), true); assert.equal(fail.hookSpecificOutput.permissionDecision, 'deny');
    assert.equal(degradedOutput('Stop', new Error('bad')).decision, undefined);
  } finally { f.close(); }
});

test('native child events cannot settle or borrow parent authority', async () => {
  const f = fixture(); try {
    const common = { session_id: 'native', cwd: f.root, turn_id: 'turn' };
    await handleNative(f.engine, 'codex', fixtureVersions.codex, { ...common, hook_event_name: 'UserPromptSubmit', prompt: 'Fix auth' });
    const before = f.store.tasks().length;
    assert.equal(nativeEvent(f.root, f.store, 'codex', fixtureVersions.codex, { ...common, agent_id: 'child', hook_event_name: 'Stop' }), undefined);
    assert.equal(f.store.tasks().length, before);
    assert.deepEqual(hostOutput('claude', 'PreToolUse', { decision: { kind: 'pass', reason: 'ok', ruleIds: [], evidenceIds: [], revision: f.policy.revision } }), {});
  } finally { f.close(); }
});

test('installer is idempotent and uninstalls only owned handlers, preserving concurrent edits', () => {
  const f = fixture(); try {
    const command = "'/usr/bin/node' '/trusted/bin/dc-rules.mjs' 'hook' '--host=codex'";
    const path = join(f.root, '.codex/hooks.json');
    const original = { description: 'user hooks', other: { enabled: true }, hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'user-guard' }, { type: 'command', command }] }], Stop: [{ hooks: [{ type: 'command', command: 'user-stop' }] }] } };
    f.write('.codex/hooks.json', JSON.stringify(original));
    const plan = { host: 'codex', version: fixtureVersions.codex, available: true, supported: true, path, command, preview: hookConfig(original, 'codex', command).config };
    applyInstall(f.root, [plan], f.store); const once = readFileSync(path, 'utf8'); applyInstall(f.root, [plan], f.store); assert.equal(readFileSync(path, 'utf8'), once);
    const modified = JSON.parse(once); modified.hooks.PostToolUse.push({ hooks: [{ type: 'command', command: 'another-extension' }] }); f.write('.codex/hooks.json', JSON.stringify(modified));
    uninstall(f.root, f.store); const after = JSON.parse(readFileSync(path, 'utf8'));
    assert.deepEqual(after.hooks.PreToolUse, original.hooks.PreToolUse); assert.deepEqual(after.hooks.Stop, original.hooks.Stop); assert.equal(after.other.enabled, true); assert.equal(after.hooks.PostToolUse[0].hooks[0].command, 'another-extension');
    assert.ok(existsSync(join(f.stateDir, 'backups')));
  } finally { f.close(); }
});

test('pi loader preserves modifications and never uses existing DeepClause names', async () => {
  const f = fixture(); try {
    const loader = '// owned\nexport default function(){}\n'; const path = join(f.root, '.pi/extensions/dc-rules.js');
    applyInstall(f.root, [{ host: 'pi', version: fixtureVersions.pi, supported: true, available: true, path, loader, preview: loader }], f.store);
    f.write('.pi/extensions/dc-rules.js', loader + '// human edit\n'); const messages = uninstall(f.root, f.store); assert.ok(existsSync(path)); assert.match(messages.join(' '), /Preserved modified/);
    const handlers = new Map(); const commands = new Map(); const pi = { on: (name, fn) => handlers.set(name, fn), registerCommand: (name, d) => commands.set(name, d), appendEntry() {}, sendMessage() {} };
    rulesExtension(pi); assert.ok(handlers.has('agent_before_settle')); assert.ok(handlers.has('agent_settled')); assert.equal(handlers.has('agent_end'), false); assert.ok([...commands.keys()].every(n => !n.startsWith('dc')));
  } finally { f.close(); }
});

test('pi adapter preserves chained completion entries, blocks covered tools and notifies only after settling', async () => {
  const f = fixture(); try {
    const handlers = new Map(); const entries = []; const messages = [];
    const pi = { on: (name, fn) => handlers.set(name, fn), registerCommand() {}, appendEntry: (...args) => entries.push(args), sendMessage: m => messages.push(m) };
    rulesExtension(pi, { engineFactory: () => f.engine });
    const ctx = { cwd: f.root, isProjectTrusted: () => true, hasUI: false, sessionManager: { getSessionId: () => 'pi-native', getBranch: () => [] }, ui: { setStatus() {}, notify() {} } };
    await handlers.get('input')({ text: 'Fix auth', source: 'interactive' }, ctx);
    await handlers.get('before_agent_start')({ messageType: 'user', prompt: 'Fix auth' }, ctx);
    const denied = await handlers.get('tool_call')({ toolName: 'write', toolCallId: 'write', input: { path: 'src/generated/schema.ts' } }, ctx); assert.equal(denied.block, true);
    f.write('src/auth/session.ts', 'edit'); const existing = { type: 'custom_message', customType: 'other-extension', content: 'keep', display: false };
    const boundary = await handlers.get('agent_before_settle')({ entries: [existing] }, ctx); assert.equal(boundary.continue, true); assert.deepEqual(boundary.entries[0], existing); assert.equal(messages.length, 0);
    const second = await handlers.get('agent_before_settle')({ entries: [] }, ctx); assert.equal(second, undefined);
    await handlers.get('agent_settled')({ aborted: false }, ctx); assert.equal(messages.length, 1); assert.equal(messages[0].customType, 'dc-rules-notice'); assert.match(messages[0].content, /^\[DeepClause\]/); assert.equal(messages[0].details, undefined);
  } finally { f.close(); }
});
