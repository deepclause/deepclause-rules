import { type Host } from '../../../packages/contracts/src/index.js';
import { Store } from '../../../packages/state/src/index.js';
export interface Installation {
    host: Host;
    path: string;
    command?: string;
    loader?: string;
    owned: boolean;
    ownedEvents?: string[];
    version: string;
}
export interface InstallPlan {
    host: Host;
    version: string;
    available: boolean;
    supported: boolean;
    path: string;
    preview: unknown;
    command?: string;
    loader?: string;
}
export declare const hookEvents: {
    readonly codex: readonly ["SessionStart", "UserPromptSubmit", "PreToolUse", "PostToolUse", "Stop", "Interrupt", "SessionEnd"];
    readonly claude: readonly ["SessionStart", "UserPromptSubmit", "PreToolUse", "PostToolUse", "PostToolUseFailure", "Stop", "Interrupt", "StopFailure", "SessionEnd"];
};
export declare function probeHost(host: Host): Promise<{
    available: boolean;
    version: string;
    supported: boolean;
}>;
export declare function hookConfig(current: unknown, host: 'codex' | 'claude', command: string, remove?: boolean, ownedEvents?: string[]): {
    config: Record<string, unknown>;
    changed: boolean;
};
export declare function planInstall(root: string, hosts: Host[]): Promise<InstallPlan[]>;
export declare function applyInstall(root: string, plans: InstallPlan[], store: Store): string[];
export declare function uninstall(root: string, store: Store): string[];
