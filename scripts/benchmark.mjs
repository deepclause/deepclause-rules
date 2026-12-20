import { performance } from 'node:perf_hooks';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DmlEvaluator } from '../dist/packages/engine/src/dml.js';
import { LocalEvaluator } from '../dist/packages/engine/src/local-worker.js';
import { fixture } from '../tests/helpers.mjs';
const samples = async (run, count = 40) => { const result = []; for (let i = 0; i < count; i++) { const start = performance.now(); await run(i); result.push(performance.now() - start); } return result; };
const summary = values => { const sorted = [...values].sort((a, b) => a - b); return { count: values.length, medianMs: sorted[Math.floor(sorted.length / 2)], p95Ms: sorted[Math.ceil(sorted.length * .95) - 1], samplesMs: values }; };
const evaluator = new DmlEvaluator(); const f = fixture(); const directory = mkdtempSync(join(tmpdir(), 'dc-rules-bench-')); const local = new LocalEvaluator(directory);
try {
  const rows = Array.from({ length: 100 }, (_, i) => [i, i % 5, i % 3, 1, i % 9]);
  const cold = await samples(() => evaluator.evaluate(rows), 1); const warm = await samples(() => evaluator.evaluate(rows));
  const serviceCold = await samples(() => local.evaluate(rows), 1); const serviceWarm = await samples(() => new LocalEvaluator(directory).evaluate(rows));
  await f.start();
  const full = await samples(i => f.engine.handle(f.event('before', { operation: { tool: 'read', kind: 'read', paths: [], argv: [], cwd: '.', packages: [], dependencyClass: 'unknown', coverage: [] } }, { callId: 'bench-' + i })));
  const result = { schema: 1, recordedAt: new Date().toISOString(), node: process.version, platform: process.platform, sdk: '0.7.2', fixture: { rules: 4, files: 7 }, dmlRows: 100, dmlCold: summary(cold), dmlWarm: summary(warm), socketCold: summary(serviceCold), socketWarm: summary(serviceWarm), enginePreToolWarm: summary(full), excludes: ['Host startup', 'Host model latency', 'CLI process launch', 'Large-repository performance', 'Credentialed host delivery'], targetWarmPreToolP95Ms: 100, measuredFixtureTargetMet: summary(full).p95Ms < 100, releaseQualified: false };
  mkdirSync('docs', { recursive: true }); writeFileSync('docs/benchmark-latest.json', JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
} finally { evaluator.close(); local.close(); f.close(); rmSync(directory, { recursive: true, force: true }); }
