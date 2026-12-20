export interface AssessmentInput {
    request: string;
    rule: string;
    diff: string;
    paths: string[];
}
export interface Assessment {
    kind: 'ai_assessment';
    status: 'finding' | 'no_finding' | 'unknown';
    reason: string;
    paths: string[];
    uncertainty: string;
    model: string;
    basis: string;
    inputDigest: string;
    recordedAt: string;
}
export interface ReviewerBackend {
    model: string;
    basis: string;
    assess(input: AssessmentInput, signal: AbortSignal): Promise<unknown>;
}
export declare function assessScope(input: AssessmentInput, backend: ReviewerBackend, options: {
    authorized: boolean;
    signal?: AbortSignal;
    timeoutMs?: number;
    cache?: Map<string, Assessment>;
}): Promise<Assessment>;
