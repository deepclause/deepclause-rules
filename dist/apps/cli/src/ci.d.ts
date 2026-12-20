import { type Snapshot } from '../../../packages/checks/src/index.js';
import { type Receipt } from '../../../packages/contracts/src/index.js';
export declare function commitId(root: string, ref: string): string;
export declare function commitSnapshot(root: string, ref: string): Snapshot;
export interface CiReport {
    schema: 1;
    base: string;
    mergeBase: string;
    candidate: string;
    policyRevision: string;
    proposedPolicyChanged: boolean;
    inputs: string;
    receipt: Receipt;
    exitCode: 0 | 1 | 2;
    skippedRules: string[];
    errors: string[];
}
export declare function ciCheck(root: string, baseRef: string, headRef: string, authorizeRuns: boolean, signal?: AbortSignal): Promise<CiReport>;
