import { type ProgramBundle, type ProgramValidation } from '../../contracts/src/program.js';
import { ProgramRepository } from '../../state/src/program.js';
import { ProgramEvaluator } from '../../engine/src/program-evaluator.js';
export declare function structuralCheck(code: string, language?: 'dml'): void;
export declare function submitProgram(repository: ProgramRepository, input: unknown, evaluator?: ProgramEvaluator, signal?: AbortSignal): Promise<ReturnType<ProgramRepository['save']>>;
export declare function authoringContext(repository: ProgramRepository): unknown;
export type { ProgramBundle, ProgramValidation };
