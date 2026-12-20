import { type Event, type Receipt, type Policy } from '../../contracts/src/index.js';
import { Store, type Task, type StoredResponse } from '../../state/src/index.js';
import type { Evaluator } from './local-worker.js';
export { DmlEvaluator } from './dml.js';
export { normalizeOperation } from '../../checks/src/index.js';
export { Store } from '../../state/src/index.js';
export declare function inferIntent(prompt: string): Task['intent'];
export declare class Engine {
    readonly root: string;
    readonly store: Store;
    readonly evaluator: Evaluator;
    constructor(root: string, store: Store, evaluator?: Evaluator);
    close(): void;
    drift(policy?: {
        schema: 1;
        compiler: "templates.v1";
        revision: string;
        reviewer: string;
        reviewedAt: string;
        rules: ({
            id: string;
            sources: {
                path: string;
                line: number;
                endLine: number;
                digest: string;
                text: string;
                heading: string;
                loadedBy: ("codex" | "claude" | "pi")[];
            }[];
            paths: string[];
            mode: "observe" | "assist" | "guard";
            hosts: ("codex" | "claude" | "pi")[];
            ci: boolean;
            template: "check_after_change.v1";
            checkId: string;
        } | {
            id: string;
            sources: {
                path: string;
                line: number;
                endLine: number;
                digest: string;
                text: string;
                heading: string;
                loadedBy: ("codex" | "claude" | "pi")[];
            }[];
            paths: string[];
            mode: "observe" | "assist" | "guard";
            hosts: ("codex" | "claude" | "pi")[];
            ci: boolean;
            template: "package_manager.v1";
            manager: "pnpm" | "npm" | "yarn" | "bun";
        } | {
            id: string;
            sources: {
                path: string;
                line: number;
                endLine: number;
                digest: string;
                text: string;
                heading: string;
                loadedBy: ("codex" | "claude" | "pi")[];
            }[];
            paths: string[];
            mode: "observe" | "assist" | "guard";
            hosts: ("codex" | "claude" | "pi")[];
            ci: boolean;
            template: "protected_paths.v1";
        } | {
            id: string;
            sources: {
                path: string;
                line: number;
                endLine: number;
                digest: string;
                text: string;
                heading: string;
                loadedBy: ("codex" | "claude" | "pi")[];
            }[];
            paths: string[];
            mode: "observe" | "assist" | "guard";
            hosts: ("codex" | "claude" | "pi")[];
            ci: boolean;
            template: "dependency_approval.v1";
            includeDev: boolean;
        } | {
            id: string;
            sources: {
                path: string;
                line: number;
                endLine: number;
                digest: string;
                text: string;
                heading: string;
                loadedBy: ("codex" | "claude" | "pi")[];
            }[];
            paths: string[];
            mode: "observe" | "assist" | "guard";
            hosts: ("codex" | "claude" | "pi")[];
            ci: boolean;
            template: "guidance.v1";
            guidance: string;
        })[];
        checks: {
            id: string;
            executable: string;
            args: string[];
            cwd: string;
            timeoutMs: number;
            success: "exit_code" | "node_tap";
            definition: string;
            volatile: string[];
        }[];
    }): string[];
    createTask(e: Event, policy: Policy): Task;
    handle(input: unknown, signal?: AbortSignal): Promise<StoredResponse>;
    private observeResult;
    private project;
    private decide;
    resume(taskId: string, sessionId: string, host: Event['host']): Task;
}
export declare function renderReceipt(r: Receipt): string;
