// Prototype DATA boundary only. No policy decisions, classifications or DML assembly.
import { z } from 'zod';

const id = z.string().min(1).max(128);
export const RelativePath = z.string().min(1).max(512).refine(p =>
  !p.startsWith('/') && !p.includes('\\') && !p.includes('\0') &&
  p.split('/').every(part => part && part !== '.' && part !== '..'), 'Noncanonical workspace path');
const cwd = z.union([z.literal('.'), RelativePath]);
const argv = z.array(z.string().max(2048)).max(64);
export const Operation = z.object({
  coverage: z.enum(['direct', 'unknown']), argv, cwd,
  write_paths: z.array(RelativePath).max(64),
}).strict();
const binding = { task: id, revision: id, snapshot: id };
const Change = z.object({ paths: z.array(RelativePath).max(64), diff: z.string().max(32768) }).strict();
const truth = z.enum(['yes', 'no', 'unknown']);
export const Assessment = z.object({
  ...binding, auth_scope: truth, basis: z.literal('semantic_assessment_not_execution_evidence'),
  review: z.object({
    state: z.enum(['complete', 'unavailable', 'not_applicable']), concern: truth, coverage_gap: truth,
    findings: z.string().max(8192), read_paths: z.array(RelativePath).max(4),
  }).strict(),
}).strict();
const Attempt = z.object({
  id, task: id, revision: id, sequence: z.number().int().positive().safe(), check: id,
  argv, cwd, definition: id, before: id.nullable(), after: id.nullable(),
  exit_code: z.number().int().min(0).max(255).nullable(), cancelled: z.boolean(), truncated: z.boolean(),
}).strict();
const Receipt = z.object({
  id, task: id, turn: id, call: id, revision: id, operation: Operation,
  issued_by: z.enum(['trusted_user', 'assistant']), state: z.enum(['approved', 'consumed', 'revoked']),
  expires_at: z.number().int().nonnegative().safe(),
}).strict();
export const Event = z.discriminatedUnion('phase', [
  z.object({ ...binding, phase: z.literal('before_tool'), turn: id, call: id,
    now: z.number().int().nonnegative().safe(), operation: Operation,
    approvals: z.array(Receipt).max(32) }).strict(),
  z.object({ ...binding, phase: z.literal('analyze_change'), change: Change,
    readable_paths: z.array(RelativePath).max(64) }).strict(),
  z.object({ ...binding, phase: z.literal('finish'), change: Change,
    assessment: Assessment.nullable(), intent: z.enum(['work', 'read_only']),
    cancelled: z.boolean(), stop_hook_active: z.boolean(), repair_used: z.boolean(),
    definitions: z.array(z.object({ id, reviewed: id, current: id.nullable() }).strict()).max(16),
    checks: z.array(Attempt).max(128) }).strict(),
  z.object({ ...binding, phase: z.literal('explain'), outcome: z.record(z.unknown()) }).strict(),
]);
export function parseEvent(value) {
  const event = Event.parse(value);
  if (event.phase === 'finish') {
    const sequences = event.checks.map(c => c.sequence);
    if (new Set(sequences).size !== sequences.length) throw new Error('Duplicate check sequence');
    const definitions = event.definitions.map(d => d.id);
    if (new Set(definitions).size !== definitions.length) throw new Error('Duplicate check definition');
  }
  return event;
}
export const ReadReply = z.object({ snapshot: id, path: RelativePath, content: z.string().max(8192) }).strict();
export const Result = z.discriminatedUnion('action', [
  z.object({ action: z.literal('deny'), rules: z.array(z.string()) }).strict(),
  z.object({ action: z.literal('request_approval'), rule: z.literal('dependency_approval') }).strict(),
  z.object({ action: z.literal('assessment'), assessment: Assessment }).strict(),
  z.object({ action: z.literal('explanation'), authoritative: z.literal(false), text: z.string().max(8192), outcome: z.record(z.unknown()) }).strict(),
  z.object({ action: z.literal('no_objection'), approval_receipts: z.array(id).optional(), reason: z.string().optional(),
    auth_tests: z.literal('passed').optional(), auth_review: z.literal('clear').optional(), proposed_check: z.object({ argv, cwd }).strict().optional() }).strict(),
  z.object({ action: z.literal('incomplete'), reason: z.string().optional(),
    auth_tests: z.enum(['passed', 'pending', 'stale', 'failed', 'unknown']).optional(),
    auth_review: z.enum(['clear', 'unresolved', 'missing_or_stale']).optional(),
    proposed_check: z.object({ argv, cwd }).strict().optional() }).strict(),
  z.object({ action: z.literal('continue_once'), auth_tests: z.enum(['pending', 'stale']),
    auth_review: z.enum(['clear', 'unresolved', 'missing_or_stale']),
    proposed_check: z.object({ argv, cwd }).strict() }).strict(),
]);
