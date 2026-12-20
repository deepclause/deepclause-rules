import type { Receipt } from '../../../contracts/src/index.js';
export declare function cleanText(value: string, limit?: number): string;
export declare function safeCode(code: string): string;
export declare function label(kind: string, text?: string): string;
export declare function statusText(status: {
    piEnabled?: boolean;
    activeRevision?: string | null;
    baseLegacyRevision?: string | null;
    mode?: string;
    pending?: unknown[];
    drift?: string | null;
}): string;
export declare function receiptNotice(receipt: Receipt): string | undefined;
