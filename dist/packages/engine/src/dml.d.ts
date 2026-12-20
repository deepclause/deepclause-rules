import { type FactRow, type ResultRow } from './template.js';
export declare class DmlEvaluator {
    private child?;
    private temp?;
    private ready?;
    private busy;
    private diagnostic;
    private start;
    evaluate(rows: FactRow[], signal?: AbortSignal): Promise<ResultRow[]>;
    close(): void;
}
