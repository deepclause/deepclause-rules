import { performance } from 'node:perf_hooks';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fixture } from '../tests/helpers.mjs';
import { candidate, accept } from '../tests/program-helpers.mjs';
import { ProgramRepository } from '../dist/packages/state/src/program.js';
import { Store } from '../dist/packages/state/src/index.js';
import { submitProgram } from '../dist/packages/compiler/src/program.js';
import rulesExtension from '../dist/packages/adapters/pi/src/index.js';

const results = [];
for (const language of [undefined, 'dml']) for (const unborn of [false, true]) {
  const f = fixture(); const handlers = new Map();
  const pi = { on: (name, handler) => handlers.set(name, handler), registerCommand() {}, registerTool() {}, appendEntry() {}, sendMessage() {}, sendUserMessage() { throw new Error('Benchmark must not start a model turn'); } };
  const ctx = { cwd: f.root, mode: 'tui', hasUI: false, isProjectTrusted: () => true, signal: new AbortController().signal,
    sessionManager: { getSessionId: () => 'benchmark-pi-policy', getBranch: () => [] } };
  try {
    if (unborn) { rmSync(join(f.root, '.git'), { recursive: true }); f.git('init', '-q'); }
    f.store.db.prepare("DELETE FROM meta WHERE key='policy'").run();
    const repo = new ProgramRepository(f.root, f.store);
    const p = await submitProgram(repo, candidate(f, repo, language ? { language } : {})); await repo.review(p.id, accept);
    rulesExtension(pi, { storeFactory: () => new Store(f.store.path) });
    const invoke = i => handlers.get('tool_call')({ type: 'tool_call', toolName: 'edit', toolCallId: 'benchmark-' + i, input: { path: 'src/generated/schema.ts', oldText: '1', newText: '2' } }, ctx);
    const start = performance.now(); const first = await invoke('cold'); const coldMs = performance.now() - start;
    if (!first?.block || !first.reason.includes('Generated artifacts are protected')) throw new Error('Cold callback did not execute Guard');
    const times = [];
    for (let i = 0; i < 35; i++) {
      const start = performance.now(); const result = await invoke(i); const elapsed = performance.now() - start;
      if (!result?.block || !result.reason.includes('Generated artifacts are protected')) throw new Error('Warm callback did not execute Guard');
      if (i >= 5) times.push(elapsed);
    }
    times.sort((a, b) => a - b);
    results.push({ language: language ? 'event-based DML; no model calls' : 'archived deterministic DML with snapshots', repository: unborn ? 'unborn branch; no commit created' : 'committed fixture', samples: times.length, coldFirstToolCallMs: coldMs, medianMs: times[Math.floor(times.length / 2)], p95Ms: times[Math.ceil(times.length * .95) - 1], maxMs: times.at(-1) });
  } finally { await handlers.get('session_shutdown')?.({ type: 'session_shutdown', reason: 'quit' }, ctx); f.close(); }
}
const report = { checkedAt: new Date().toISOString(), scope: 'Synthetic pi tool_call callback including control-file protection, task initialization/reuse, SQLite and actual SDK. Archived mode retains snapshots; event-based DML does not scan repository files. Model latency/cost is not measured. Mock host context/UI confirmation, not real pi dispatch or human/model qualification.', modelCalls: 0, nativeToolDispatch: 'NOT RUN', humanConfirmation: 'MOCK', releaseQualified: false, results };
writeFileSync(new URL('../docs/benchmark-pi-policy-latest.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
