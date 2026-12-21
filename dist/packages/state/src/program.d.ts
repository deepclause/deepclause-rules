import { ProgramCandidate, type ProgramBundle, type ProgramProposal } from '../../contracts/src/program.js';
import { Store } from './index.js';
import type { ContextAccess } from '../../contracts/src/session-context.js';
export type ReviewReply = {
    decision: 'accept' | 'reject';
    channel: 'pi-tui' | 'trusted-terminal';
    eventId: string;
} | undefined;
export interface ReviewView {
    id: string;
    baseRevision: string | null;
    revision: string;
    summary: string;
    mode: string;
    code: string;
    priorCode: string;
    workingCode: string;
    publishWorking: boolean;
    limitations: string[];
    fixtures: string[];
    scope: 'project';
    legacyReplacement: boolean;
    semantic: boolean;
    priorMode?: string;
    priorRuntime?: 'dml' | 'deterministic';
    instructions?: string[];
    contextAccess?: ContextAccess;
    priorContextAccess?: ContextAccess;
}
export declare class ProgramRepository {
    readonly root: string;
    readonly store: Store;
    constructor(root: string, store: Store);
    working(): {
        code: string;
        digest: string;
    } | undefined;
    active(): ProgramBundle | undefined;
    revision(id: string): ProgramBundle;
    proposal(id: string): ProgramProposal;
    pending(): ProgramProposal[];
    history(): unknown[];
    rememberMessage(id: string, hash: string): void;
    sourceCheck(candidate: ProgramCandidate): void;
    assertCurrent(candidate: ProgramCandidate): void;
    enabled(): boolean;
    setEnabled(value: boolean): void;
    save(bundle: ProgramBundle): ProgramProposal;
    artifactCheck(p: ProgramProposal): void;
    review(id: string, prompt: (view: Readonly<ReviewView>) => Promise<ReviewReply>, signal?: AbortSignal): Promise<{
        status: ProgramProposal['status'];
        revision?: string;
        workingCopy: string;
    }>;
    private publishWorking;
    status(): unknown;
}
