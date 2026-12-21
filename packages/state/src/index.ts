import { DatabaseSync } from 'node:sqlite';
import { chmodSync, mkdirSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { homedir } from 'node:os';
import { digest, uid, canonical, validatePolicy, type Policy, type Event, type Operation, type Receipt, type Decision } from '../../contracts/src/index.js';
import type { Snapshot, Evidence } from '../../checks/src/index.js';

export interface Task {
  id: string; worktreeId: string; sessionId: string; host: string; revision: string;
  baseline: Snapshot; touched: string[]; turnId: string; repairUsed: boolean;
  intent: 'work' | 'handoff' | 'question' | 'progress' | 'unknown'; aborted: boolean; createdAt: number;
  coverage: string[]; resumed: boolean; observedPaths?: string[];
}
export interface ApprovalRequest { id: string; taskId: string; worktreeId: string; sessionId: string; ruleId: string; revision: string; operation: Operation; expiresAt: number; createdAt: number }
export interface StoredResponse { decision: Decision; receipt?: Receipt; contextVersion?: string }
export class Store {
  readonly db: DatabaseSync;
  constructor(readonly path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(path); if (path !== ':memory:') chmodSync(path, 0o600);
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, session TEXT NOT NULL, host TEXT NOT NULL, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS evidence (id TEXT PRIMARY KEY, task TEXT NOT NULL, check_id TEXT NOT NULL, data TEXT NOT NULL, created INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS calls (task TEXT NOT NULL, call_id TEXT NOT NULL, data TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(task,call_id));
      CREATE TABLE IF NOT EXISTS events (seq INTEGER PRIMARY KEY AUTOINCREMENT, event_key TEXT UNIQUE NOT NULL, fingerprint TEXT NOT NULL, result TEXT NOT NULL, created INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS requests (id TEXT PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS approvals (id TEXT PRIMARY KEY, binding TEXT NOT NULL, expires INTEGER NOT NULL, consumed INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS leases (id TEXT PRIMARY KEY, token TEXT NOT NULL, expires INTEGER NOT NULL);`);
    this.purgeExpired();
  }
  close(): void { this.db.close(); }
  transaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try { const result = fn(); this.db.exec('COMMIT'); return result; }
    catch (e) { this.db.exec('ROLLBACK'); throw e; }
  }
  get<T>(key: string): T | undefined { const r = this.db.prepare('SELECT value FROM meta WHERE key=?').get(key); return r ? JSON.parse(r.value as string) as T : undefined; }
  set(key: string, value: unknown): void { this.db.prepare('INSERT OR REPLACE INTO meta VALUES (?,?)').run(key, canonical(value)); }
  activePolicy(): Policy { const p = this.get('policy'); if (!p) throw new Error('No trusted policy. Run dc-rules review from a trusted terminal.'); return validatePolicy(p); }
  activate(p: Policy): void { validatePolicy(p); this.set('policy', p); }
  task(id: string): Task | undefined { const r = this.db.prepare('SELECT data FROM tasks WHERE id=?').get(id); return r ? JSON.parse(r.data as string) as Task : undefined; }
  tasks(): Task[] { return this.db.prepare('SELECT data FROM tasks ORDER BY rowid DESC').all().map(r => JSON.parse(r.data as string) as Task); }
  saveTask(t: Task): void { this.db.prepare('INSERT OR REPLACE INTO tasks VALUES (?,?,?,?)').run(t.id, t.sessionId, t.host, canonical(t)); }
  current(session: string, host: string): Task | undefined { return this.tasks().find(t => t.sessionId === session && t.host === host); }
  addEvidence(e: Evidence): void { this.db.prepare('INSERT INTO evidence VALUES (?,?,?,?,?)').run(e.id, e.taskId, e.checkId, canonical(e), e.finishedAt); }
  evidence(taskId: string, checkId?: string): Evidence[] {
    const rows = checkId ? this.db.prepare('SELECT data FROM evidence WHERE task=? AND check_id=? ORDER BY created DESC, rowid DESC').all(taskId, checkId) : this.db.prepare('SELECT data FROM evidence WHERE task=? ORDER BY created DESC, rowid DESC').all(taskId);
    return rows.map(r => JSON.parse(r.data as string) as Evidence);
  }
  intent(taskId: string, callId: string, data: unknown): void {
    const r = this.db.prepare('SELECT data FROM calls WHERE task=? AND call_id=?').get(taskId, callId);
    if (r) throw new Error('Repeated call identity without verified duplicate delivery; dispatch requires a new call ID');
    this.db.prepare('INSERT INTO calls VALUES (?,?,?,0)').run(taskId, callId, canonical(data));
  }
  call(taskId: string, callId: string): { data: unknown; done: boolean } | undefined {
    const r = this.db.prepare('SELECT data,done FROM calls WHERE task=? AND call_id=?').get(taskId, callId);
    return r ? { data: JSON.parse(r.data as string), done: Boolean(r.done) } : undefined;
  }
  finishCall(taskId: string, callId: string): void { this.db.prepare('UPDATE calls SET done=1 WHERE task=? AND call_id=?').run(taskId, callId); }
  orphanCount(taskId: string): number { return Number(this.db.prepare('SELECT count(*) n FROM calls WHERE task=? AND done=0').get(taskId)!.n); }
  eventKey(e: Event): string { return canonical([e.host, e.sessionId, e.eventId]); }
  replay(e: Event): StoredResponse | undefined {
    const r = this.db.prepare('SELECT fingerprint,result FROM events WHERE event_key=?').get(this.eventKey(e));
    if (!r) return;
    if (r.fingerprint !== digest(e)) throw new Error('Event identity collision');
    return JSON.parse(r.result as string) as StoredResponse;
  }
  record(e: Event, result: StoredResponse): void { this.db.prepare('INSERT INTO events(event_key,fingerprint,result,created) VALUES (?,?,?,?)').run(this.eventKey(e), digest(e), canonical(result), Date.now()); }
  request(task: Task, ruleId: string, operation: Operation): ApprovalRequest {
    const bound = { taskId: task.id, worktreeId: task.worktreeId, sessionId: task.sessionId, ruleId, revision: task.revision, operation };
    const existing = this.db.prepare('SELECT data FROM requests').all().map(r => JSON.parse(r.data as string) as ApprovalRequest).find(r => r.expiresAt > Date.now() && !this.db.prepare('SELECT id FROM approvals WHERE id=? AND consumed=1').get(r.id) && canonical({ taskId: r.taskId, worktreeId: r.worktreeId, sessionId: r.sessionId, ruleId: r.ruleId, revision: r.revision, operation: r.operation }) === canonical(bound));
    if (existing) return existing;
    const request = { ...bound, id: uid(), createdAt: Date.now(), expiresAt: Date.now() + 15 * 60_000 };
    this.db.prepare('INSERT INTO requests VALUES (?,?)').run(request.id, canonical(request)); return request;
  }
  approvalRequest(id: string): ApprovalRequest {
    const r = this.db.prepare('SELECT data FROM requests WHERE id=?').get(id); if (!r) throw new Error('Approval request not found');
    const req = JSON.parse(r.data as string) as ApprovalRequest;
    const t = this.task(req.taskId);
    if (!t || t.aborted || t.sessionId !== req.sessionId || this.activePolicy().revision !== req.revision || req.expiresAt <= Date.now()) throw new Error('Request expired, aborted, resumed or revision changed');
    return req;
  }
  binding(r: Omit<ApprovalRequest, 'id' | 'expiresAt' | 'createdAt'>): string { return digest({ taskId: r.taskId, worktreeId: r.worktreeId, sessionId: r.sessionId, ruleId: r.ruleId, revision: r.revision, operation: r.operation }); }
  approve(id: string): void {
    const r = this.approvalRequest(id);
    this.db.prepare('INSERT INTO approvals VALUES (?,?,?,0)').run(id, this.binding(r), r.expiresAt);
  }
  consume(task: Task, ruleId: string, operation: Operation): string | undefined {
    const binding = this.binding({ taskId: task.id, worktreeId: task.worktreeId, sessionId: task.sessionId, ruleId, revision: task.revision, operation });
    return this.transaction(() => {
      const r = this.db.prepare('SELECT id FROM approvals WHERE binding=? AND consumed=0 AND expires>? LIMIT 1').get(binding, Date.now());
      if (!r) return;
      this.db.prepare('UPDATE approvals SET consumed=1 WHERE id=? AND consumed=0').run(r.id!); return r.id as string;
    });
  }
  consumeAll(task: Task, rules: string[], operation: Operation): string[] | undefined {
    return this.transaction(() => {
      const ids: string[] = [];
      for (const ruleId of rules) {
        const binding = this.binding({ taskId: task.id, worktreeId: task.worktreeId, sessionId: task.sessionId, ruleId, revision: task.revision, operation });
        const r = this.db.prepare('SELECT id FROM approvals WHERE binding=? AND consumed=0 AND expires>? LIMIT 1').get(binding, Date.now());
        if (!r) return undefined;
        ids.push(r.id as string);
      }
      for (const id of ids) this.db.prepare('UPDATE approvals SET consumed=1 WHERE id=? AND consumed=0').run(id);
      return ids;
    });
  }
  consumed(task: Task, ruleId: string): ApprovalRequest[] {
    return this.db.prepare('SELECT r.data FROM requests r JOIN approvals a ON a.id=r.id WHERE a.consumed=1').all().map(r => JSON.parse(r.data as string) as ApprovalRequest).filter(r => r.taskId === task.id && r.ruleId === ruleId && r.revision === task.revision);
  }
  revokePending(taskId: string): void {
    this.transaction(() => {
      for (const row of this.db.prepare('SELECT id,data FROM requests').all()) {
        const request = JSON.parse(row.data as string) as ApprovalRequest;
        if (request.taskId !== taskId || this.db.prepare('SELECT id FROM approvals WHERE id=? AND consumed=1').get(request.id)) continue;
        this.db.prepare('DELETE FROM approvals WHERE id=? AND consumed=0').run(request.id);
        request.expiresAt = 0;
        this.db.prepare('UPDATE requests SET data=? WHERE id=?').run(canonical(request), request.id);
      }
    });
  }
  lease(id: string): () => void {
    const token = uid();
    this.transaction(() => {
      this.db.prepare('DELETE FROM leases WHERE expires<?').run(Date.now());
      if (this.db.prepare('SELECT id FROM leases WHERE id=?').get(id)) throw new Error('Concurrent workspace evaluation; retry with a new event');
      this.db.prepare('INSERT INTO leases VALUES (?,?,?)').run(id, token, Date.now() + 120000);
    });
    return () => { this.db.prepare('DELETE FROM leases WHERE id=? AND token=?').run(id, token); };
  }
  purgeExpired(now = Date.now()): void {
    const cutoff = now - 30 * 86400000;
    this.db.prepare('DELETE FROM events WHERE created<?').run(cutoff);
    this.db.prepare('DELETE FROM evidence WHERE created<?').run(cutoff);
    this.db.prepare('DELETE FROM approvals WHERE expires<?').run(now);
    // Requests contain normalized operations, not raw host payloads.
    for (const r of this.db.prepare('SELECT id,data FROM requests').all()) if ((JSON.parse(r.data as string) as ApprovalRequest).expiresAt < cutoff) this.db.prepare('DELETE FROM requests WHERE id=?').run(r.id!);
  }
}
export function worktreeId(root: string): string { return digest(realpathSync(root)); }
export function statePath(root: string): string { return join(homedir(), '.local', 'state', 'deepclause-rules', worktreeId(root), 'journal.sqlite'); }
