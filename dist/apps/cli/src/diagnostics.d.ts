import { runProcess } from '../../../packages/checks/src/index.js';
export interface SandboxDiagnostic {
    status: 'ready' | 'blocked' | 'unavailable' | 'not-applicable';
    reason: string;
    code: 'ok' | 'loopback-denied' | 'namespace-denied' | 'probe-failed' | 'probe-unavailable' | 'not-linux';
    exitCode: number | null;
    probe: {
        executable: string;
        args: string[];
        timeoutMs: number;
    };
    userNamespaceRestriction: 'enabled' | 'disabled' | 'unknown';
    apparmorMayBeInvolved: boolean;
    rootCauseConfirmed: false;
    nextStep?: string;
    modelRequestStarted: false;
    settingsChanged: false;
}
interface ProbeOptions {
    platform?: NodeJS.Platform;
    runner?: typeof runProcess;
    readRestriction?: () => string;
}
export declare function diagnoseCodexSandbox(root: string, options?: ProbeOptions): Promise<SandboxDiagnostic>;
export {};
