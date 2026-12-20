import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
// Actual native loader/RPC delivery only. No prompt/model call/project trust/installation.
const extension = fileURLToPath(new URL('../dist/packages/adapters/pi/src/index.js', import.meta.url));
const child = spawn('pi', ['--offline', '--no-extensions', '-e', extension, '--no-session', '--no-approve', '--mode', 'rpc'], { stdio: ['pipe', 'pipe', 'pipe'] });
let buffer = ''; let stderr = false; let response;
const timer = setTimeout(() => child.kill('SIGKILL'), 15000);
child.stderr.on('data', () => { stderr = true; });
child.stdout.setEncoding('utf8');
child.stdout.on('data', chunk => {
  buffer += chunk;
  if (Buffer.byteLength(buffer) > 1024 * 1024) { child.kill('SIGKILL'); return; }
  for (;;) {
    const newline = buffer.indexOf('\n'); if (newline < 0) break;
    const line = buffer.slice(0, newline); buffer = buffer.slice(newline + 1);
    try { const value = JSON.parse(line); if (value.id === 'rules-load' && value.type === 'response') { response = value; child.stdin.end(); } } catch { /* unrelated diagnostic is not protocol proof */ }
  }
});
try {
  const done = new Promise((resolve, reject) => { child.once('error', reject); child.once('exit', (code, signal) => resolve({ code, signal })); });
  child.stdin.on('error', () => {});
  child.stdin.write(JSON.stringify({ id: 'rules-load', type: 'get_commands' }) + '\n');
  const exited = await done;
  assert.equal(exited.code, 0, 'Native pi loader did not exit cleanly'); assert.equal(response?.success, true, 'Native get_commands did not succeed');
  const names = (response.data?.commands ?? response.data ?? []).filter(c => c.name?.startsWith('rules-') || ['dc-rules-active', 'dc-teach-rules'].includes(c.name)).map(c => c.name).sort();
  assert.deepEqual(names, ['dc-rules-active', 'dc-teach-rules']); assert.equal(stderr, false, 'Native loader emitted diagnostics; inspect before qualifying this probe');
  const result = { checkedAt: new Date().toISOString(), interface: 'actual offline pi RPC loader', passed: true, commands: names, projectTrustGranted: false, integrationInstalled: false, policyActivated: false, modelRequestStarted: false, humanConfirmation: 'NOT RUN', nativeToolDispatch: 'NOT RUN', endToEndTeaching: 'NOT RUN', releaseQualified: false, note: 'Explicit extension load in a subprocess with automatic extension discovery disabled. Not coexistence, human dialog, credentialed model or live Guard certification.' };
  writeFileSync(new URL('../docs/live-results/pi-load.json', import.meta.url), JSON.stringify(result, null, 2) + '\n'); console.log(JSON.stringify(result, null, 2));
} finally { clearTimeout(timer); child.stdin.end(); if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM'); }
