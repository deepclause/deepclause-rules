export declare const TEMPLATE: string;
export declare const statusNames: readonly ["passed", "pending", "failed", "stale", "unknown", "violation", "approved", "guidance", "skipped"];
export type FactRow = [number, number, number, number, number];
export type ResultRow = [number, number, number];
export declare function encodeFacts(rows: FactRow[]): string;
export declare function decodeAnswer(answer: string, count: number): ResultRow[];
