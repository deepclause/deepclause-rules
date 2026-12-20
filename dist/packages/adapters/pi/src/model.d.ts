import type { ExtensionAPI, ExtensionContext } from '@earendil-works/pi-coding-agent';
import type { ProgramHost } from '../../../engine/src/program-host.js';
export declare function createPiHost(pi: ExtensionAPI, ctx: ExtensionContext, isCurrent?: () => boolean): ProgramHost;
