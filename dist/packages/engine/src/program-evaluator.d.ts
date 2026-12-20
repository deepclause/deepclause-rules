import type { ProgramHost } from './program-host.js';
import { ProgramInput, ProgramResult, type ProgramCandidate, type ProgramBundle, type ProgramValidation } from '../../contracts/src/program.js';
export declare class ProgramEvaluator {
    private host?;
    private effects?;
    setHost(host: ProgramHost): void;
    private child?;
    private temp?;
    private busy;
    private ready?;
    private codeDigest?;
    private start;
    private request;
    validate(candidate: ProgramCandidate, prior?: ProgramBundle, signal?: AbortSignal): Promise<ProgramValidation>;
    evaluate(code: string, input: ProgramInput, signal?: AbortSignal, language?: 'dml'): Promise<ProgramResult>;
    close(): void;
}
