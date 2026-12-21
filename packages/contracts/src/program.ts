import { z } from 'zod';
import { digest, Id, Mode, Operation, Status } from './index.js';
import { ContextAccess, SessionContextSnapshot } from './session-context.js';

export const PROGRAM_PATH = '.pi/deepclause/rules/policy.dml';
export const PROGRAM_META_PATH = '.pi/deepclause/rules/policy.meta.json';
export const PROGRAM_CONTRACT = 'rules.event.v1' as const;
export const Hash = z.string().regex(/^[0-9a-f]{64}$/);
export const ProgramSource = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('file'), path: z.enum(['AGENTS.md', 'CLAUDE.md']), digest: Hash }).strict(),
  z.object({ kind: z.literal('working'), path: z.literal(PROGRAM_PATH), digest: Hash }).strict(),
  z.object({ kind: z.literal('message'), id: Id, digest: Hash }).strict(),
]);
const Text = z.string().min(1).max(1600).refine(s => !/[\x00-\x08\x0b-\x1f\x7f]/.test(s), 'Control characters are not allowed');
export const ProgramResult = z.object({
  kind: z.enum(['pass', 'advise', 'deny', 'approval', 'continue', 'incomplete']),
  reason: Text, ruleIds: z.array(Id).max(100).default([]), evidenceIds: z.array(Id).max(100).default([]),
  nextStep: Text.optional(),
  results: z.array(z.object({ ruleId: Id, status: Status, reason: Text, evidenceIds: z.array(Id).max(100).default([]), paths: z.array(z.string().max(512)).max(200).default([]), required: z.boolean(), coverage: z.array(Text).max(30).default([]) }).strict()).max(100).default([]),
}).strict();
export type ProgramResult = z.infer<typeof ProgramResult>;
// Observations, not applicability/satisfaction labels. No shell or source evaluation.
export const ProgramInput = z.object({
  schema: z.literal(1), phase: z.enum(['start', 'request', 'before', 'after', 'finish', 'abort']),
  host: z.enum(['pi', 'codex', 'claude']), revision: Hash, task: Id, turn: Id,
  mode: Mode, intent: z.enum(['work', 'handoff', 'question', 'progress', 'unknown']),
  operation: Operation.nullable(),
  baseline: Hash, snapshot: Hash, changedPaths: z.array(z.string().max(512)).max(20000),
  observations: z.object({ files: z.record(z.string().max(512), z.string().max(200)), coverage: z.array(z.string().max(1600)).max(200) }).strict(),
  outcome: z.object({ callId: z.string().max(300).nullable(), exitCode: z.number().int().nullable(), failed: z.boolean(), cancelled: z.boolean() }).strict().nullable(),
  repairAvailable: z.boolean(),
  context: z.string().max(16000).optional(),
  observedPaths: z.array(z.string().max(512)).max(200).optional(),
}).strict();
export type ProgramInput = z.infer<typeof ProgramInput>;
export const ProgramFixture = z.object({
  name: Id, category: z.enum(['positive', 'negative', 'unknown']), input: ProgramInput,
  expected: ProgramResult,
  sessionContext: SessionContextSnapshot.optional(),
  judgeReplies: z.array(z.array(z.object({ value: z.string().max(1600).optional(), probability: z.number().min(0).max(1).optional() }).strict()).max(32)).max(16).optional(),
  modelReplies: z.array(z.object({ text: z.string().max(32768), toolCalls: z.array(z.object({ id: Id, name: Id, arguments: z.record(z.unknown()) }).strict()).max(20).optional() }).strict()).max(16).optional(),
}).strict();
export type ProgramFixture = z.infer<typeof ProgramFixture>;
export const ProgramCandidate = z.object({
  schema: z.literal(1), contract: z.literal(PROGRAM_CONTRACT),
  baseRevision: Hash.nullable(), baseLegacyRevision: Hash.nullable().default(null), expectedWorkingDigest: Hash.nullable(),
  code: z.string().min(1).max(32768).refine(s => Buffer.byteLength(s) <= 32768, 'DML exceeds 32 KiB').refine(s => !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/.test(s), 'DML contains terminal control characters'),
  publishWorking: z.literal(true).optional(),
  language: z.literal('dml').optional(),
  contextAccess: ContextAccess.optional(),
  summary: Text.refine(s => s.length <= 400, 'Keep the review summary within 400 characters'), mode: Mode.default('assist'),
  scope: z.literal('project'), sources: z.array(ProgramSource).min(1).max(30),
  limitations: z.array(Text).max(30),
  // Host capabilities are not implied by language support; no arbitrary external tools.
  capabilities: z.array(z.never()).max(0),
  fixtures: z.array(ProgramFixture).min(3).max(20),
  retiredFixtures: z.array(Id).max(20).default([]),
}).strict().superRefine((p, ctx) => {
  if (p.contextAccess && p.language !== 'dml') ctx.addIssue({ code: 'custom', message: 'Session context requires semantic DML' });
  if (new Set(p.fixtures.map(f => f.name)).size !== p.fixtures.length) ctx.addIssue({ code: 'custom', message: 'Duplicate fixture names' });
  for (const category of ['positive', 'negative', 'unknown']) if (!p.fixtures.some(f => f.category === category)) ctx.addIssue({ code: 'custom', message: `Missing ${category} fixture` });
});
export type ProgramCandidate = z.infer<typeof ProgramCandidate>;
export interface ProgramValidation { validator: 'rules.dml.validate.v1'; sdk: '0.7.2'; passed: true; fixtures: string[]; regressions: string[]; limitations: string[]; instructions?: string[] }
export interface ProgramBundle { schema: 1; revision: string; candidate: ProgramCandidate; validation: ProgramValidation }
export interface ProgramProposal { id: string; bundle: ProgramBundle; status: 'pending' | 'accepted' | 'rejected' | 'superseded'; createdAt: number; workingDigest: string | null }
export function sealProgram(candidate: ProgramCandidate, validation: ProgramValidation): ProgramBundle {
  return { schema: 1, revision: digest({ candidate, validation }), candidate, validation };
}
export function verifyProgram(bundle: ProgramBundle): ProgramBundle {
  const candidate = ProgramCandidate.parse(bundle.candidate);
  if (bundle.schema !== 1 || bundle.validation?.validator !== 'rules.dml.validate.v1' || bundle.validation?.sdk !== '0.7.2' || bundle.validation?.passed !== true || digest({ candidate, validation: bundle.validation }) !== bundle.revision) throw new Error('Accepted DML bundle integrity mismatch');
  return { ...bundle, candidate };
}
