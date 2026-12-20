import { performance } from 'node:perf_hooks';
import { writeFileSync } from 'node:fs';
import { fixture } from '../tests/helpers.mjs';
import { candidate, accept, data } from '../tests/program-helpers.mjs';
import { ProgramRepository } from '../dist/packages/state/src/program.js';
import { submitProgram } from '../dist/packages/compiler/src/program.js';
import { ProgramEngine } from '../dist/packages/engine/src/program.js';
const f = fixture(); const repo = new ProgramRepository(f.root, f.store); const engine = new ProgramEngine(f.root, f.store);
try {
  const p = await submitProgram(repo, candidate(f, repo, { language: 'dml' })); await repo.review(p.id, accept);
  const start = performance.now(); await engine.handle(f.event('request', { intent: 'work' })); const coldMs = performance.now() - start;
  const times = [];
  for (let i = 0; i < 35; i++) {
    const before = performance.now(); const result = await engine.handle(f.event('before', { operation: data({ paths: ['src/generated/schema.ts'] }).operation }, { callId: 'benchmark-' + i }));
    if (result.decision.kind !== 'deny') throw new Error('Benchmark did not exercise guard');
    if (i >= 5) times.push(performance.now() - before);
  }
  times.sort((a, b) => a - b);
  const result = { checkedAt: new Date().toISOString(), fixture: 'Event-based DML direct-write rule; no model calls', samples: times.length, coldRequestMs: coldMs, medianMs: times[Math.floor(times.length / 2)], p95Ms: times[Math.ceil(times.length * .95) - 1], maxMs: times.at(-1), scope: 'Synthetic temporary-worktree engine path including event observations/SQLite/real SDK worker, without repository snapshots. Not native-host hook latency, generic policy performance or live qualification.', humanConfirmation: 'MOCK callback in isolated fixture', modelCalls: 0, liveHost: 'NOT RUN', releaseQualified: false };
  writeFileSync(new URL('../docs/benchmark-program-latest.json', import.meta.url), JSON.stringify(result, null, 2) + '\n'); console.log(JSON.stringify(result, null, 2));
} finally { engine.close(); f.close(); }
