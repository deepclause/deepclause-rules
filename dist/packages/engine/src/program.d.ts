import { type Event, type Operation, type Decision } from '../../contracts/src/index.js';
import { SessionContextSnapshot } from '../../contracts/src/session-context.js';
import { Store, type Task, type StoredResponse } from '../../state/src/index.js';
import { ProgramRepository } from '../../state/src/program.js';
import { ProgramEvaluator } from './program-evaluator.js';
import type { ProgramHost } from './program-host.js';
import { inferIntent } from './index.js';
export { inferIntent };
export interface ProgramApproval {
    id: string;
    binding: string;
    task: string;
    turn: string;
    session: string;
    revision: string;
    operation: Operation;
    ruleIds: string[];
    expiresAt: number;
    approved: boolean;
    consumed: boolean;
    contextVersion?: string;
}
export interface ProgramEvaluationContext {
    context?: string;
    sessionContext?: SessionContextSnapshot;
    isCurrent?: () => boolean;
}
export declare class ProgramEngine {
    readonly root: string;
    readonly store: Store;
    readonly evaluator: ProgramEvaluator;
    readonly repository: ProgramRepository;
    private context;
    setHost(host: ProgramHost): void;
    setContext(context: string): void;
    constructor(root: string, store: Store, evaluator?: ProgramEvaluator);
    close(): void;
    drift(): string[];
    resume(id: string, sessionId: string, host: Event['host']): Task;
    approval(id: string): ProgramApproval;
    approve(id: string): void;
    authorizeOnce(id: string, taskId: string, callId: string, operation: Operation, sessionId: string, turnId: string, contextVersion?: string): Decision;
    private approvalFor;
    handle(raw: unknown, signal?: AbortSignal, evaluation?: ProgramEvaluationContext): Promise<StoredResponse>;
}
