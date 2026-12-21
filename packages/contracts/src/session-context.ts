import { z } from 'zod';
import { digest } from './index.js';

export const SESSION_CONTEXT_MAX_BYTES = 128 * 1024;
// No defaults: old accepted candidates retain byte-for-byte canonical identities.
export const ContextAccess = z.object({ scope: z.literal('branch'), includeSystemPrompt: z.literal(true).optional() }).strict();
export type ContextAccess = z.infer<typeof ContextAccess>;
export const SessionContextSnapshot = z.object({
  schema: z.literal(1), source: z.enum(['session_projection', 'boundary_preview', 'unavailable']),
  sessionId: z.string().nullable(), contextVersion: z.string().regex(/^[0-9a-f]{64}$/),
  phase: z.enum(['start', 'request', 'before', 'after', 'finish', 'abort']),
  current: z.record(z.unknown()).nullable(),
  messages: z.array(z.object({ entryId: z.string().nullable(), origin: z.string(), role: z.string(), content: z.array(z.record(z.unknown())) }).strict()).max(1000),
  systemPrompt: z.string().optional(),
  model: z.object({ provider: z.string(), id: z.string() }).strict().optional(),
  coverage: z.object({ status: z.enum(['complete', 'partial', 'unavailable']), compacted: z.boolean(), omissions: z.array(z.string()).max(30), providerEquivalent: z.literal(false) }).strict(),
}).strict().refine(s => Buffer.byteLength(JSON.stringify(s)) <= SESSION_CONTEXT_MAX_BYTES, 'Session context exceeds 128 KiB');
export type SessionContextSnapshot = z.infer<typeof SessionContextSnapshot>;
export function unavailableSessionContext(reason = 'Session context was not enabled', phase: SessionContextSnapshot['phase'] = 'before'): SessionContextSnapshot {
  const data = { schema: 1 as const, source: 'unavailable' as const, sessionId: null, phase, current: null, messages: [], coverage: { status: 'unavailable' as const, compacted: false, omissions: [reason], providerEquivalent: false as const } };
  return { ...data, contextVersion: digest(data) };
}
