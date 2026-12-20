import type { JudgeBackendRequest, JudgeBackendResponse, LLMBackendRequest, LLMBackendResponse } from 'deepclause-sdk';
export interface ProgramHost {
    complete(request: Omit<LLMBackendRequest, 'onText' | 'onReasoning'>): Promise<LLMBackendResponse>;
    judge(request: JudgeBackendRequest): Promise<JudgeBackendResponse>;
    resolve?(spec: unknown, signal: AbortSignal): Promise<NonNullable<LLMBackendRequest['target']>>;
    input?(prompt: string, signal: AbortSignal): Promise<string>;
    event?(event: {
        type: string;
        content?: string;
        taskDescription?: string;
        taskState?: string;
        judgeState?: string;
    }): void;
}
