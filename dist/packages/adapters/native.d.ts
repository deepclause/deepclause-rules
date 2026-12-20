import { type Host, type Event } from '../contracts/src/index.js';
import { Engine } from '../engine/src/index.js';
import type { ProgramEngine } from '../engine/src/program.js';
import { type Store, type StoredResponse } from '../state/src/index.js';
export declare const fixtureVersions: {
    readonly codex: "0.179.0";
    readonly claude: "2.1.353";
    readonly pi: "1.10.0";
};
export declare function nativeEvent(root: string, store: Store, host: 'codex' | 'claude', version: string, raw: unknown, readTargets?: boolean): Event | undefined;
export declare function hostOutput(host: Host, eventName: string, response: StoredResponse): Record<string, unknown>;
export declare function handleNative(engine: Engine | ProgramEngine, host: 'codex' | 'claude', version: string, raw: unknown): Promise<Record<string, unknown>>;
export declare function degradedOutput(eventName: string, error: unknown, coveredGuard?: boolean): Record<string, unknown>;
