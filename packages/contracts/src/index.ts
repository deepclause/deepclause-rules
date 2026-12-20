import { z } from 'zod';
import { createHash, randomUUID } from 'node:crypto';
import { lstatSync, realpathSync, existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, unlinkSync } from 'node:fs';
import { resolve, relative, dirname, isAbsolute, sep } from 'node:path';

export const Host = z.enum(['codex', 'claude', 'pi']);
export type Host = z.infer<typeof Host>;
export const Mode = z.enum(['observe', 'assist', 'guard']);
export type Mode = z.infer<typeof Mode>;
export const Id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,127}$/);
export const PathPattern = z.string().min(1).max(512).refine(p =>
  !isAbsolute(p) && !p.includes('\\') && !p.split('/').includes('..') && !/[\x00-\x1f\[\]{}!]/.test(p), 'Use a relative path; only * and ** wildcards are supported');
const Source = z.object({ path: PathPattern, line: z.number().int().positive(), endLine: z.number().int().positive(), digest: z.string().length(64), text: z.string().max(12000), heading: z.string().max(1000).default(''), loadedBy: z.array(Host).default([]) }).strict();
const BaseRule = z.object({ id: Id, sources: z.array(Source).min(1).max(50), paths: z.array(PathPattern).min(1).max(100), mode: Mode, hosts: z.array(Host).min(1).default(['codex', 'claude', 'pi']), ci: z.boolean().default(false) });
export const Rule = z.discriminatedUnion('template', [
  BaseRule.extend({ template: z.literal('check_after_change.v1'), checkId: Id }).strict(),
  BaseRule.extend({ template: z.literal('package_manager.v1'), manager: z.enum(['pnpm', 'npm', 'yarn', 'bun']) }).strict(),
  BaseRule.extend({ template: z.literal('protected_paths.v1') }).strict(),
  BaseRule.extend({ template: z.literal('dependency_approval.v1'), includeDev: z.boolean() }).strict(),
  BaseRule.extend({ template: z.literal('guidance.v1'), guidance: z.string().max(12000) }).strict(),
]);
export type Rule = z.infer<typeof Rule>;
export const Check = z.object({ id: Id, executable: z.string().min(1).max(512).refine(s => !s.includes('\0')), args: z.array(z.string().max(4000)).max(100), cwd: PathPattern.default('.'), timeoutMs: z.number().int().min(100).max(600000).default(120000), success: z.enum(['exit_code', 'node_tap']).default('exit_code'), definition: z.string().length(64), volatile: z.array(PathPattern).max(100).default([]) }).strict();
export type Check = z.infer<typeof Check>;
export const Policy = z.object({ schema: z.literal(1), compiler: z.literal('templates.v1'), revision: z.string().length(64), reviewer: z.string().min(1).max(200), reviewedAt: z.string().datetime(), rules: z.array(Rule).max(500), checks: z.array(Check).max(100) }).strict().superRefine((p, ctx) => {
  for (const group of [p.rules, p.checks]) if (new Set(group.map(x => x.id)).size !== group.length) ctx.addIssue({ code: 'custom', message: 'Duplicate IDs' });
  for (const rule of p.rules) if (rule.template === 'check_after_change.v1' && !p.checks.some(c => c.id === rule.checkId)) ctx.addIssue({ code: 'custom', message: `Unknown check ${rule.checkId}` });
});
export type Policy = z.infer<typeof Policy>;
export const Operation = z.object({ inputDigest: z.string().regex(/^[0-9a-f]{64}$/).optional(), tool: z.string().min(1).max(200), kind: z.enum(['read', 'write', 'command', 'dependency', 'unknown']), paths: z.array(z.string().max(4096)).max(200), argv: z.array(z.string().max(10000)).max(200).default([]), cwd: z.string().max(4096).default('.'), manager: z.string().optional(), packages: z.array(z.string().max(2000)).max(100).default([]), dependencyClass: z.enum(['production', 'development', 'optional', 'peer', 'unknown']).default('unknown'), coverage: z.array(z.string().max(1000)).max(100).default([]) }).strict();
export type Operation = z.infer<typeof Operation>;
export const Event = z.object({ schema: z.literal(1), host: Host, hostVersion: z.string().min(1).max(100), worktreeId: z.string().min(1).max(200), sessionId: z.string().min(1).max(200), taskId: z.string().min(1).max(200), turnId: z.string().min(1).max(200), eventId: z.string().min(1).max(300), callId: z.string().max(300).optional(), parentAgentId: z.string().max(300).optional(), phase: z.enum(['start', 'request', 'before', 'after', 'finish', 'abort']), payload: z.unknown() }).strict();
export type Event = z.infer<typeof Event>;
export const Payload = {
  start: z.object({}).strict(),
  request: z.object({ intent: z.enum(['work', 'handoff', 'question', 'progress', 'unknown']).default('unknown') }).strict(),
  before: z.object({ operation: Operation }).strict(),
  after: z.object({ failed: z.boolean(), exitCode: z.number().int().nullable(), cancelled: z.boolean().default(false) }).strict(),
  finish: z.object({ cancelled: z.boolean().default(false), stopHookActive: z.boolean().default(false) }).strict(),
  abort: z.object({}).strict(),
};
export const Status = z.enum(['passed', 'pending', 'failed', 'stale', 'unknown', 'violation', 'approved', 'guidance', 'skipped']);
export type Status = z.infer<typeof Status>;
export const Decision = z.object({ kind: z.enum(['pass', 'advise', 'deny', 'approval', 'continue', 'incomplete']), ruleIds: z.array(Id), evidenceIds: z.array(z.string()), revision: z.string(), reason: z.string(), nextStep: z.string().optional() }).strict();
export type Decision = z.infer<typeof Decision>;
export interface RuleResult { ruleId: string; status: Status; reason: string; evidenceIds: string[]; paths: string[]; required: boolean; coverage: string[] }
export interface Receipt { schema: 1; taskId: string; worktreeId: string; revision: string; snapshot: string; results: RuleResult[]; coverage: string[]; localObservation: true }

export function canonical(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + canonical((value as Record<string, unknown>)[k])).join(',') + '}';
}
export const digest = (value: unknown): string => createHash('sha256').update(typeof value === 'string' || Buffer.isBuffer(value) ? value : canonical(value)).digest('hex');
export const uid = (): string => randomUUID();
export function sealPolicy(input: Omit<Policy, 'revision'>): Policy {
  const normalized = Policy.parse({ ...input, revision: '0'.repeat(64) });
  const { revision: _, ...body } = normalized;
  return { ...body, revision: digest(body) };
}
export function validatePolicy(input: unknown): Policy {
  const p = Policy.parse(input); const { revision, ...body } = p;
  if (digest(body) !== revision) throw new Error('Policy revision digest mismatch');
  return p;
}
export const RULES_DIR = '.pi/deepclause/rules';
export const LOCK_PATH = RULES_DIR + '/rules.lock.json';
export function inside(root: string, path: string): string {
  const base = realpathSync(root); const full = resolve(base, path);
  const rel = relative(base, full);
  if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) throw new Error(`Path escapes workspace: ${path}`);
  let part = base;
  for (const segment of rel.split(sep).filter(Boolean)) {
    part = resolve(part, segment);
    let st;
    try { st = lstatSync(part); } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e; }
    if (st?.isSymbolicLink()) throw new Error(`Symlink boundary unsupported: ${path}`);
  }
  return full;
}
export function matches(path: string, patterns: string[]): boolean {
  return patterns.some(pattern => {
    let re = '^';
    for (let i = 0; i < pattern.length; i++) {
      const c = pattern[i]!;
      if (c === '*' && pattern[i + 1] === '*') { i++; if (pattern[i + 1] === '/') { i++; re += '(?:.*/)?'; } else re += '.*'; }
      else if (c === '*') re += '[^/]*';
      else re += c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
    return new RegExp(re + '$', 'u').test(path);
  });
}
export function readJson(path: string): unknown {
  const s = readFileSync(path); if (s.length > 2 * 1024 * 1024) throw new Error('JSON exceeds 2 MiB'); return JSON.parse(s.toString('utf8'));
}
export function atomicJson(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const tmp = path + '.' + uid() + '.tmp';
  try { writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode: 0o600 }); renameSync(tmp, path); }
  finally { try { unlinkSync(tmp); } catch {} }
}
