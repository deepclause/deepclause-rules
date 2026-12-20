import { type ExtensionAPI, type ExtensionContext } from '@earendil-works/pi-coding-agent';
import { Store } from '../../../state/src/index.js';
import { ProgramRepository } from '../../../state/src/program.js';
export interface AuthoringDependencies {
    storeFactory?: (root: string) => Store;
    resume?: (args: string, ctx: ExtensionContext) => Promise<void>;
}
export declare function registerAuthoring(pi: ExtensionAPI, dependencies?: AuthoringDependencies): {
    close: () => void;
    get: (ctx: ExtensionContext) => ProgramRepository;
    behavior: (ctx: ExtensionContext) => string;
    start(ctx: ExtensionContext): void;
    enabled(ctx: ExtensionContext): boolean;
    protection(ev: {
        toolName: string;
        input: Record<string, unknown>;
    }, ctx: ExtensionContext): {
        block: true;
        reason: string;
    } | {
        teaching: true;
    } | undefined;
    input(ev: {
        source: string;
        text: string;
    }, ctx: ExtensionContext): void;
    context(ctx: ExtensionContext): string;
};
