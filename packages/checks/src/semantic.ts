import { z } from 'zod';
import { digest } from '../../contracts/src/index.js';
// An injected, explicitly authorized model integration. Never used on the tool path.
export interface AssessmentInput { request: string; rule: string; diff: string; paths: string[] }
export interface Assessment { kind: 'ai_assessment'; status: 'finding' | 'no_finding' | 'unknown'; reason: string; paths: string[]; uncertainty: string; model: string; basis: string; inputDigest: string; recordedAt: string }
export interface ReviewerBackend { model: string; basis: string; assess(input: AssessmentInput, signal: AbortSignal): Promise<unknown> }
const Output = z.object({ status: z.enum(['finding', 'no_finding', 'unknown']), reason: z.string().max(4000), paths: z.array(z.string().max(4096)).max(100), uncertainty: z.string().min(1).max(4000) }).strict();
export async function assessScope(input: AssessmentInput, backend: ReviewerBackend, options: { authorized: boolean; signal?: AbortSignal; timeoutMs?: number; cache?: Map<string, Assessment> }): Promise<Assessment> {
  if (!options.authorized) throw new Error('Semantic review is opt-in; preview and authorize external data first');
  const key = digest({ input, model: backend.model, basis: backend.basis }); const cached = options.cache?.get(key); if (cached) return cached;
  const base = { kind: 'ai_assessment' as const, model: backend.model, basis: backend.basis, inputDigest: key, recordedAt: new Date().toISOString() };
  const unknown = (reason: string): Assessment => ({ ...base, status: 'unknown', reason, paths: [], uncertainty: 'No deterministic evidence or authority is supplied by this assessment' });
  if (Buffer.byteLength(input.request + input.rule + input.diff) > 100000) return unknown('Input truncated/too large; review not run');
  if (options.signal?.aborted) return unknown('Cancelled');
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const abort = (): void => controller.abort(); options.signal?.addEventListener('abort', abort, { once: true });
  try {
    const deadline = new Promise<never>((_, reject) => { timer = setTimeout(() => { controller.abort(); reject(new Error('Model timeout')); }, options.timeoutMs ?? 15000); controller.signal.addEventListener('abort', () => reject(new Error('Model cancelled or timed out')), { once: true }); });
    const output = Output.parse(await Promise.race([backend.assess(input, controller.signal), deadline]));
    if (output.paths.some(p => !input.paths.includes(p)) || output.status === 'finding' && !output.paths.length) return unknown('Model cited paths outside supplied diff or omitted references');
    const assessment = { ...base, ...output }; options.cache?.set(key, assessment); return assessment;
  } catch (error) { return unknown(error instanceof Error ? error.message : 'Model offline, invalid or contradictory'); }
  finally { clearTimeout(timer); options.signal?.removeEventListener('abort', abort); }
}
