import { type FactRow, type ResultRow } from './template.js';
export interface Evaluator {
    evaluate(rows: FactRow[], signal?: AbortSignal): Promise<ResultRow[]>;
    close(): void;
}
export declare function checkPrivate(path: string, directory?: boolean): void;
export declare class LocalEvaluator implements Evaluator {
    readonly directory: string;
    readonly socket: string;
    constructor(directory: string);
    evaluate(rows: FactRow[], signal?: AbortSignal): Promise<ResultRow[]>;
    private request;
    close(): void;
}
