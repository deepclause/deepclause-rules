import { type Check, type Operation, type Policy, type Rule } from '../../contracts/src/index.js';
export declare function git(root: string, args: string[]): Buffer;
export declare function gitRoot(cwd: string): string;
export type Manifest = {
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
    optionalDependencies: Record<string, string>;
    peerDependencies: Record<string, string>;
    scripts: Record<string, string>;
    packageManager?: string;
};
export interface Snapshot {
    digest: string;
    head: string;
    index: string;
    files: Record<string, string>;
    manifests: Record<string, Manifest>;
    capturedAt: number;
    coverage: string[];
}
export declare function manifest(value: unknown): Manifest;
export declare function snapshot(root: string, volatile?: string[]): Snapshot;
export declare function changed(before: Snapshot, after: Snapshot): string[];
export declare function executablePath(executable: string): string;
export declare function definitionDigest(root: string, check: Pick<Check, 'executable' | 'args' | 'cwd' | 'success' | 'volatile' | 'timeoutMs'>, inputs?: Snapshot): string;
export interface Evidence {
    id: string;
    taskId: string;
    checkId: string;
    definition: string;
    revision: string;
    before: string;
    after: string;
    status: 'passed' | 'failed' | 'stale' | 'unknown';
    exitCode: number | null;
    testCount?: number;
    startedAt: number;
    finishedAt: number;
    checker: 'independent' | 'host-observed';
    reason: string;
}
export declare function runCheck(root: string, taskId: string, policy: Policy, check: Check, signal?: AbortSignal): Promise<Evidence>;
export interface ProcessResult {
    exitCode: number | null;
    output: string;
    cancelled: boolean;
    timedOut: boolean;
    truncated: boolean;
    unavailable: boolean;
}
export declare function runProcess(executable: string, args: string[], cwd: string, timeoutMs: number, signal?: AbortSignal): Promise<ProcessResult>;
export declare function shellWords(command: string): string[] | undefined;
export declare function normalizeOperation(root: string, tool: string, input: Record<string, unknown>, readTargets?: boolean): Operation;
export interface ManifestAddition {
    path: string;
    name: string;
    range: string;
    dependencyClass: string;
}
export declare function manifestAdditions(before: Snapshot, after: Snapshot): ManifestAddition[];
export declare function packageSpec(spec: string): {
    name: string;
    range?: string;
};
export declare function coversGuardBoundary(policy: Policy, host: string, op: Operation): boolean;
export declare function scopePaths(rule: Rule, paths: string[]): string[];
