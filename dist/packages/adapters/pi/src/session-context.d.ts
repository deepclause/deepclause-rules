import type { ExtensionContext, BoundaryContextPreview } from '@earendil-works/pi-coding-agent';
import { SessionContextSnapshot, type ContextAccess } from '../../../contracts/src/session-context.js';
type Capture = {
    phase: SessionContextSnapshot['phase'];
    current: Record<string, unknown>;
    preview?: BoundaryContextPreview;
};
export declare function captureSessionContext(ctx: ExtensionContext, access: ContextAccess | undefined, capture: Capture): SessionContextSnapshot;
export {};
