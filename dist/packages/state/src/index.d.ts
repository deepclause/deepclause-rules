import { DatabaseSync } from 'node:sqlite';
import { type Policy, type Event, type Operation, type Receipt, type Decision } from '../../contracts/src/index.js';
import type { Snapshot, Evidence } from '../../checks/src/index.js';
export interface Task {
    id: string;
    worktreeId: string;
    sessionId: string;
    host: string;
    revision: string;
    baseline: Snapshot;
    touched: string[];
    turnId: string;
    repairUsed: boolean;
    intent: 'work' | 'handoff' | 'question' | 'progress' | 'unknown';
    aborted: boolean;
    createdAt: number;
    coverage: string[];
    resumed: boolean;
    observedPaths?: string[];
}
export interface ApprovalRequest {
    id: string;
    taskId: string;
    worktreeId: string;
    sessionId: string;
    ruleId: string;
    revision: string;
    operation: Operation;
    expiresAt: number;
    createdAt: number;
}
export interface StoredResponse {
    decision: Decision;
    receipt?: Receipt;
    contextVersion?: string;
}
export declare class Store {
    readonly path: string;
    readonly db: DatabaseSync;
    constructor(path: string);
    close(): void;
    transaction<T>(fn: () => T): T;
    get<T>(key: string): T | undefined;
    set(key: string, value: unknown): void;
    activePolicy(): Policy;
    activate(p: Policy): void;
    task(id: string): Task | undefined;
    tasks(): Task[];
    saveTask(t: Task): void;
    current(session: string, host: string): Task | undefined;
    addEvidence(e: Evidence): void;
    evidence(taskId: string, checkId?: string): Evidence[];
    intent(taskId: string, callId: string, data: unknown): void;
    call(taskId: string, callId: string): {
        data: unknown;
        done: boolean;
    } | undefined;
    finishCall(taskId: string, callId: string): void;
    orphanCount(taskId: string): number;
    eventKey(e: Event): string;
    replay(e: Event): StoredResponse | undefined;
    record(e: Event, result: StoredResponse): void;
    request(task: Task, ruleId: string, operation: Operation): ApprovalRequest;
    approvalRequest(id: string): ApprovalRequest;
    binding(r: Omit<ApprovalRequest, 'id' | 'expiresAt' | 'createdAt'>): string;
    approve(id: string): void;
    consume(task: Task, ruleId: string, operation: Operation): string | undefined;
    consumeAll(task: Task, rules: string[], operation: Operation): string[] | undefined;
    consumed(task: Task, ruleId: string): ApprovalRequest[];
    revokePending(taskId: string): void;
    lease(id: string): () => void;
    purgeExpired(now?: number): void;
}
export declare function worktreeId(root: string): string;
export declare function statePath(root: string): string;
