import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
// Actual native loader/RPC only. Isolated, credential-free profile; no model prompt or approval.
const extension = fileURLToPath(new URL('../dist/packages/adapters/pi/src/index.js', import.meta.url));
const directory = mkdtempSync(join(tmpdir(), 'dc-rules-pi-load-'));
const workspace = join(directory, 'workspace'); mkdirSync(workspace);
execFileSync('git', ['init', '-q'], { cwd: workspace });
const env = { PATH: process.env.PATH, HOME: directory, LANG: 'C.UTF-8', PI_CODING_AGENT_DIR: join(directory, 'agent') };
const child = spawn('pi', ['--offline', '--no-extensions', '-e', extension, '--no-session', '--no-approve', '--mode', 'rpc'], { cwd: workspace, env, stdio: ['pipe', 'pipe', 'pipe'] });
let buffer = '', stderr = '', response;
const timer = setTimeout(() => child.kill('SIGKILL'), 20000);
child.stderr.on('data', chunk => { stderr += chunk; if (Buffer.byteLength(stderr) > 128 * 1024) child.kill('SIGKILL'); });
child.stdout.setEncoding('utf8');
child.stdout.on('data', chunk => {
  buffer += chunk;
  if (Buffer.byteLength(buffer) > 1024 * 1024) { child.kill('SIGKILL'); return; }
  for (;;) {
    const newline = buffer.indexOf('\n'); if (newline < 0) break;
    const line = buffer.slice(0, newline); buffer = buffer.slice(newline + 1);
    try { const value = JSON.parse(line); if (value.id === 'rules-load' && value.type === 'response') { response = value; child.stdin.end(); } } catch { /* Other diagnostics are not protocol proof. */ }
  }
});
try {
  const done = new Promise((resolve, reject) => { child.once('error', reject); child.once('exit', (code, signal) => resolve({ code, signal })); });
  child.stdin.on('error', () => {});
  child.stdin.write(JSON.stringify({ id: 'rules-load', type: 'get_commands' }) + '\n');
  const exited = await done;
  assert.equal(exited.code, 0, 'Native pi loader did not exit cleanly'); assert.equal(response?.success, true, 'Native get_commands did not succeed');
  const commands = response.data?.commands ?? response.data ?? [];
  const names = commands.filter(c => c.name?.startsWith('rules-') || ['dc-rules-active', 'dc-teach-rules'].includes(c.name)).map(c => c.name).sort();
  assert.deepEqual(names, ['dc-rules-active', 'dc-teach-rules']);
  assert.ok(commands.some(c => c.name === 'skill:rules-authoring'), 'Bundled authoring skill was not discovered');
  // Native pi warns about absent credentials in a fresh profile. Allow only this exact warning,
  // never arbitrary diagnostics, fake credentials, login automation or a model invocation.
  if (stderr) assert.match(stderr, /^Warning: No models available\.[^\n]*\n\s+[^\n]+\/docs\/providers\.md\n\s+[^\n]+\/docs\/models\.md\n$/, 'Unexpected native loader diagnostics');
  const result = {
    checkedAt: new Date().toISOString(), interface: 'actual isolated offline pi RPC loader', passed: true,
    commands: names, authoringSkillDiscovered: true, isolatedConfiguration: true, providerCredentialsSupplied: false,
    expectedNativeWarning: stderr ? 'No models configured in credential-free profile' : null, unexpectedDiagnostics: 0,
    projectTrustGranted: false, integrationInstalled: false, policyActivated: false, modelRequestStarted: false,
    humanConfirmation: 'NOT RUN', nativeToolDispatch: 'NOT RUN', endToEndTeaching: 'NOT RUN', releaseQualified: false,
    note: 'Explicit extension load with automatic discovery disabled, separate HOME/configuration and no credentials. Not coexistence, human dialog, credentialed model or live Guard certification.',
  };
  mkdirSync(new URL('../docs/live-results/', import.meta.url), { recursive: true });
  writeFileSync(new URL('../docs/live-results/pi-load.json', import.meta.url), JSON.stringify(result, null, 2) + '\n'); console.log(JSON.stringify(result, null, 2));
} finally {
  clearTimeout(timer); child.stdin.end(); if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
  rmSync(directory, { recursive: true, force: true });
}
