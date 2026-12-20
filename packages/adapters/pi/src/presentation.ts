import type { Receipt } from '../../../contracts/src/index.js';
export function cleanText(value: string, limit = 500): string {
  return String(value).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, limit);
}
export function safeCode(code: string): string { return code.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')); }
export function label(kind: string, text = ''): string { return `[DeepClause] ${kind}${text ? ' · ' + cleanText(text) : ''}`; }
export function statusText(status: { piEnabled?: boolean; activeRevision?: string | null; baseLegacyRevision?: string | null; mode?: string; pending?: unknown[]; drift?: string | null }): string {
  const description = status.activeRevision ? `${status.mode === 'guard' ? 'Guard' : status.mode === 'observe' ? 'Observe' : 'Assist'} rules` : status.baseLegacyRevision ? 'Your previously confirmed rule set' : 'No rules confirmed yet';
  const lines = [label(status.piEnabled ? 'Active' : 'Paused', description)];
  if (status.pending?.length) lines.push(`${status.pending.length} change${status.pending.length === 1 ? '' : 's'} waiting for your confirmation. Use /dc-rules-active review.`);
  if (status.drift) lines.push('The working file has unconfirmed edits. Your confirmed rules are still in force.');
  lines.push('Teach a change in normal chat. Direct editing: /dc-teach-rules.'); return lines.join('\n');
}
export function receiptNotice(receipt: Receipt): string | undefined {
  const unresolved = receipt.results.filter(r => r.required && !['passed', 'approved', 'guidance', 'skipped'].includes(r.status));
  const correlationGap = receipt.coverage?.some(s => s.includes('stable turn ID')) ? 'Host omitted stable turn ID; automatic follow-up is unavailable.' : undefined;
  const reasons = [...unresolved.slice(0, 3).map(r => r.reason), ...(correlationGap ? [correlationGap] : [])];
  return reasons.length ? label('Needs attention', reasons.join('; ')) : undefined;
}
