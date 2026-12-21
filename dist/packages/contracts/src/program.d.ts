import { z } from 'zod';
export declare const PROGRAM_PATH = ".pi/deepclause/rules/policy.dml";
export declare const PROGRAM_META_PATH = ".pi/deepclause/rules/policy.meta.json";
export declare const PROGRAM_CONTRACT: "rules.event.v1";
export declare const Hash: z.ZodString;
export declare const ProgramSource: z.ZodDiscriminatedUnion<"kind", [z.ZodObject<{
    kind: z.ZodLiteral<"file">;
    path: z.ZodEnum<["AGENTS.md", "CLAUDE.md"]>;
    digest: z.ZodString;
}, "strict", z.ZodTypeAny, {
    path: "AGENTS.md" | "CLAUDE.md";
    digest: string;
    kind: "file";
}, {
    path: "AGENTS.md" | "CLAUDE.md";
    digest: string;
    kind: "file";
}>, z.ZodObject<{
    kind: z.ZodLiteral<"working">;
    path: z.ZodLiteral<".pi/deepclause/rules/policy.dml">;
    digest: z.ZodString;
}, "strict", z.ZodTypeAny, {
    path: ".pi/deepclause/rules/policy.dml";
    digest: string;
    kind: "working";
}, {
    path: ".pi/deepclause/rules/policy.dml";
    digest: string;
    kind: "working";
}>, z.ZodObject<{
    kind: z.ZodLiteral<"message">;
    id: z.ZodString;
    digest: z.ZodString;
}, "strict", z.ZodTypeAny, {
    digest: string;
    id: string;
    kind: "message";
}, {
    digest: string;
    id: string;
    kind: "message";
}>]>;
export declare const ProgramResult: z.ZodObject<{
    kind: z.ZodEnum<["pass", "advise", "deny", "approval", "continue", "incomplete"]>;
    reason: z.ZodEffects<z.ZodString, string, string>;
    ruleIds: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    evidenceIds: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    nextStep: z.ZodOptional<z.ZodEffects<z.ZodString, string, string>>;
    results: z.ZodDefault<z.ZodArray<z.ZodObject<{
        ruleId: z.ZodString;
        status: z.ZodEnum<["passed", "pending", "failed", "stale", "unknown", "violation", "approved", "guidance", "skipped"]>;
        reason: z.ZodEffects<z.ZodString, string, string>;
        evidenceIds: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        paths: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        required: z.ZodBoolean;
        coverage: z.ZodDefault<z.ZodArray<z.ZodEffects<z.ZodString, string, string>, "many">>;
    }, "strict", z.ZodTypeAny, {
        status: "unknown" | "guidance" | "failed" | "passed" | "pending" | "stale" | "violation" | "approved" | "skipped";
        paths: string[];
        coverage: string[];
        evidenceIds: string[];
        reason: string;
        ruleId: string;
        required: boolean;
    }, {
        status: "unknown" | "guidance" | "failed" | "passed" | "pending" | "stale" | "violation" | "approved" | "skipped";
        reason: string;
        ruleId: string;
        required: boolean;
        paths?: string[] | undefined;
        coverage?: string[] | undefined;
        evidenceIds?: string[] | undefined;
    }>, "many">>;
}, "strict", z.ZodTypeAny, {
    kind: "pass" | "advise" | "deny" | "approval" | "continue" | "incomplete";
    ruleIds: string[];
    evidenceIds: string[];
    reason: string;
    results: {
        status: "unknown" | "guidance" | "failed" | "passed" | "pending" | "stale" | "violation" | "approved" | "skipped";
        paths: string[];
        coverage: string[];
        evidenceIds: string[];
        reason: string;
        ruleId: string;
        required: boolean;
    }[];
    nextStep?: string | undefined;
}, {
    kind: "pass" | "advise" | "deny" | "approval" | "continue" | "incomplete";
    reason: string;
    ruleIds?: string[] | undefined;
    evidenceIds?: string[] | undefined;
    nextStep?: string | undefined;
    results?: {
        status: "unknown" | "guidance" | "failed" | "passed" | "pending" | "stale" | "violation" | "approved" | "skipped";
        reason: string;
        ruleId: string;
        required: boolean;
        paths?: string[] | undefined;
        coverage?: string[] | undefined;
        evidenceIds?: string[] | undefined;
    }[] | undefined;
}>;
export type ProgramResult = z.infer<typeof ProgramResult>;
export declare const ProgramInput: z.ZodObject<{
    schema: z.ZodLiteral<1>;
    phase: z.ZodEnum<["start", "request", "before", "after", "finish", "abort"]>;
    host: z.ZodEnum<["pi", "codex", "claude"]>;
    revision: z.ZodString;
    task: z.ZodString;
    turn: z.ZodString;
    mode: z.ZodEnum<["observe", "assist", "guard"]>;
    intent: z.ZodEnum<["work", "handoff", "question", "progress", "unknown"]>;
    operation: z.ZodNullable<z.ZodObject<{
        inputDigest: z.ZodOptional<z.ZodString>;
        tool: z.ZodString;
        kind: z.ZodEnum<["read", "write", "command", "dependency", "unknown"]>;
        paths: z.ZodArray<z.ZodString, "many">;
        argv: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        cwd: z.ZodDefault<z.ZodString>;
        manager: z.ZodOptional<z.ZodString>;
        packages: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        dependencyClass: z.ZodDefault<z.ZodEnum<["production", "development", "optional", "peer", "unknown"]>>;
        coverage: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    }, "strict", z.ZodTypeAny, {
        paths: string[];
        cwd: string;
        tool: string;
        kind: "unknown" | "read" | "write" | "command" | "dependency";
        argv: string[];
        packages: string[];
        dependencyClass: "unknown" | "production" | "development" | "optional" | "peer";
        coverage: string[];
        manager?: string | undefined;
        inputDigest?: string | undefined;
    }, {
        paths: string[];
        tool: string;
        kind: "unknown" | "read" | "write" | "command" | "dependency";
        manager?: string | undefined;
        cwd?: string | undefined;
        inputDigest?: string | undefined;
        argv?: string[] | undefined;
        packages?: string[] | undefined;
        dependencyClass?: "unknown" | "production" | "development" | "optional" | "peer" | undefined;
        coverage?: string[] | undefined;
    }>>;
    baseline: z.ZodString;
    snapshot: z.ZodString;
    changedPaths: z.ZodArray<z.ZodString, "many">;
    observations: z.ZodObject<{
        files: z.ZodRecord<z.ZodString, z.ZodString>;
        coverage: z.ZodArray<z.ZodString, "many">;
    }, "strict", z.ZodTypeAny, {
        coverage: string[];
        files: Record<string, string>;
    }, {
        coverage: string[];
        files: Record<string, string>;
    }>;
    outcome: z.ZodNullable<z.ZodObject<{
        callId: z.ZodNullable<z.ZodString>;
        exitCode: z.ZodNullable<z.ZodNumber>;
        failed: z.ZodBoolean;
        cancelled: z.ZodBoolean;
    }, "strict", z.ZodTypeAny, {
        callId: string | null;
        failed: boolean;
        exitCode: number | null;
        cancelled: boolean;
    }, {
        callId: string | null;
        failed: boolean;
        exitCode: number | null;
        cancelled: boolean;
    }>>;
    repairAvailable: z.ZodBoolean;
    context: z.ZodOptional<z.ZodString>;
    observedPaths: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
}, "strict", z.ZodTypeAny, {
    mode: "observe" | "assist" | "guard";
    schema: 1;
    revision: string;
    host: "codex" | "claude" | "pi";
    phase: "start" | "request" | "before" | "after" | "finish" | "abort";
    intent: "unknown" | "work" | "handoff" | "question" | "progress";
    operation: {
        paths: string[];
        cwd: string;
        tool: string;
        kind: "unknown" | "read" | "write" | "command" | "dependency";
        argv: string[];
        packages: string[];
        dependencyClass: "unknown" | "production" | "development" | "optional" | "peer";
        coverage: string[];
        manager?: string | undefined;
        inputDigest?: string | undefined;
    } | null;
    snapshot: string;
    task: string;
    turn: string;
    baseline: string;
    changedPaths: string[];
    observations: {
        coverage: string[];
        files: Record<string, string>;
    };
    outcome: {
        callId: string | null;
        failed: boolean;
        exitCode: number | null;
        cancelled: boolean;
    } | null;
    repairAvailable: boolean;
    context?: string | undefined;
    observedPaths?: string[] | undefined;
}, {
    mode: "observe" | "assist" | "guard";
    schema: 1;
    revision: string;
    host: "codex" | "claude" | "pi";
    phase: "start" | "request" | "before" | "after" | "finish" | "abort";
    intent: "unknown" | "work" | "handoff" | "question" | "progress";
    operation: {
        paths: string[];
        tool: string;
        kind: "unknown" | "read" | "write" | "command" | "dependency";
        manager?: string | undefined;
        cwd?: string | undefined;
        inputDigest?: string | undefined;
        argv?: string[] | undefined;
        packages?: string[] | undefined;
        dependencyClass?: "unknown" | "production" | "development" | "optional" | "peer" | undefined;
        coverage?: string[] | undefined;
    } | null;
    snapshot: string;
    task: string;
    turn: string;
    baseline: string;
    changedPaths: string[];
    observations: {
        coverage: string[];
        files: Record<string, string>;
    };
    outcome: {
        callId: string | null;
        failed: boolean;
        exitCode: number | null;
        cancelled: boolean;
    } | null;
    repairAvailable: boolean;
    context?: string | undefined;
    observedPaths?: string[] | undefined;
}>;
export type ProgramInput = z.infer<typeof ProgramInput>;
export declare const ProgramFixture: z.ZodObject<{
    name: z.ZodString;
    category: z.ZodEnum<["positive", "negative", "unknown"]>;
    input: z.ZodObject<{
        schema: z.ZodLiteral<1>;
        phase: z.ZodEnum<["start", "request", "before", "after", "finish", "abort"]>;
        host: z.ZodEnum<["pi", "codex", "claude"]>;
        revision: z.ZodString;
        task: z.ZodString;
        turn: z.ZodString;
        mode: z.ZodEnum<["observe", "assist", "guard"]>;
        intent: z.ZodEnum<["work", "handoff", "question", "progress", "unknown"]>;
        operation: z.ZodNullable<z.ZodObject<{
            inputDigest: z.ZodOptional<z.ZodString>;
            tool: z.ZodString;
            kind: z.ZodEnum<["read", "write", "command", "dependency", "unknown"]>;
            paths: z.ZodArray<z.ZodString, "many">;
            argv: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
            cwd: z.ZodDefault<z.ZodString>;
            manager: z.ZodOptional<z.ZodString>;
            packages: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
            dependencyClass: z.ZodDefault<z.ZodEnum<["production", "development", "optional", "peer", "unknown"]>>;
            coverage: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        }, "strict", z.ZodTypeAny, {
            paths: string[];
            cwd: string;
            tool: string;
            kind: "unknown" | "read" | "write" | "command" | "dependency";
            argv: string[];
            packages: string[];
            dependencyClass: "unknown" | "production" | "development" | "optional" | "peer";
            coverage: string[];
            manager?: string | undefined;
            inputDigest?: string | undefined;
        }, {
            paths: string[];
            tool: string;
            kind: "unknown" | "read" | "write" | "command" | "dependency";
            manager?: string | undefined;
            cwd?: string | undefined;
            inputDigest?: string | undefined;
            argv?: string[] | undefined;
            packages?: string[] | undefined;
            dependencyClass?: "unknown" | "production" | "development" | "optional" | "peer" | undefined;
            coverage?: string[] | undefined;
        }>>;
        baseline: z.ZodString;
        snapshot: z.ZodString;
        changedPaths: z.ZodArray<z.ZodString, "many">;
        observations: z.ZodObject<{
            files: z.ZodRecord<z.ZodString, z.ZodString>;
            coverage: z.ZodArray<z.ZodString, "many">;
        }, "strict", z.ZodTypeAny, {
            coverage: string[];
            files: Record<string, string>;
        }, {
            coverage: string[];
            files: Record<string, string>;
        }>;
        outcome: z.ZodNullable<z.ZodObject<{
            callId: z.ZodNullable<z.ZodString>;
            exitCode: z.ZodNullable<z.ZodNumber>;
            failed: z.ZodBoolean;
            cancelled: z.ZodBoolean;
        }, "strict", z.ZodTypeAny, {
            callId: string | null;
            failed: boolean;
            exitCode: number | null;
            cancelled: boolean;
        }, {
            callId: string | null;
            failed: boolean;
            exitCode: number | null;
            cancelled: boolean;
        }>>;
        repairAvailable: z.ZodBoolean;
        context: z.ZodOptional<z.ZodString>;
        observedPaths: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    }, "strict", z.ZodTypeAny, {
        mode: "observe" | "assist" | "guard";
        schema: 1;
        revision: string;
        host: "codex" | "claude" | "pi";
        phase: "start" | "request" | "before" | "after" | "finish" | "abort";
        intent: "unknown" | "work" | "handoff" | "question" | "progress";
        operation: {
            paths: string[];
            cwd: string;
            tool: string;
            kind: "unknown" | "read" | "write" | "command" | "dependency";
            argv: string[];
            packages: string[];
            dependencyClass: "unknown" | "production" | "development" | "optional" | "peer";
            coverage: string[];
            manager?: string | undefined;
            inputDigest?: string | undefined;
        } | null;
        snapshot: string;
        task: string;
        turn: string;
        baseline: string;
        changedPaths: string[];
        observations: {
            coverage: string[];
            files: Record<string, string>;
        };
        outcome: {
            callId: string | null;
            failed: boolean;
            exitCode: number | null;
            cancelled: boolean;
        } | null;
        repairAvailable: boolean;
        context?: string | undefined;
        observedPaths?: string[] | undefined;
    }, {
        mode: "observe" | "assist" | "guard";
        schema: 1;
        revision: string;
        host: "codex" | "claude" | "pi";
        phase: "start" | "request" | "before" | "after" | "finish" | "abort";
        intent: "unknown" | "work" | "handoff" | "question" | "progress";
        operation: {
            paths: string[];
            tool: string;
            kind: "unknown" | "read" | "write" | "command" | "dependency";
            manager?: string | undefined;
            cwd?: string | undefined;
            inputDigest?: string | undefined;
            argv?: string[] | undefined;
            packages?: string[] | undefined;
            dependencyClass?: "unknown" | "production" | "development" | "optional" | "peer" | undefined;
            coverage?: string[] | undefined;
        } | null;
        snapshot: string;
        task: string;
        turn: string;
        baseline: string;
        changedPaths: string[];
        observations: {
            coverage: string[];
            files: Record<string, string>;
        };
        outcome: {
            callId: string | null;
            failed: boolean;
            exitCode: number | null;
            cancelled: boolean;
        } | null;
        repairAvailable: boolean;
        context?: string | undefined;
        observedPaths?: string[] | undefined;
    }>;
    expected: z.ZodObject<{
        kind: z.ZodEnum<["pass", "advise", "deny", "approval", "continue", "incomplete"]>;
        reason: z.ZodEffects<z.ZodString, string, string>;
        ruleIds: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        evidenceIds: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        nextStep: z.ZodOptional<z.ZodEffects<z.ZodString, string, string>>;
        results: z.ZodDefault<z.ZodArray<z.ZodObject<{
            ruleId: z.ZodString;
            status: z.ZodEnum<["passed", "pending", "failed", "stale", "unknown", "violation", "approved", "guidance", "skipped"]>;
            reason: z.ZodEffects<z.ZodString, string, string>;
            evidenceIds: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
            paths: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
            required: z.ZodBoolean;
            coverage: z.ZodDefault<z.ZodArray<z.ZodEffects<z.ZodString, string, string>, "many">>;
        }, "strict", z.ZodTypeAny, {
            status: "unknown" | "guidance" | "failed" | "passed" | "pending" | "stale" | "violation" | "approved" | "skipped";
            paths: string[];
            coverage: string[];
            evidenceIds: string[];
            reason: string;
            ruleId: string;
            required: boolean;
        }, {
            status: "unknown" | "guidance" | "failed" | "passed" | "pending" | "stale" | "violation" | "approved" | "skipped";
            reason: string;
            ruleId: string;
            required: boolean;
            paths?: string[] | undefined;
            coverage?: string[] | undefined;
            evidenceIds?: string[] | undefined;
        }>, "many">>;
    }, "strict", z.ZodTypeAny, {
        kind: "pass" | "advise" | "deny" | "approval" | "continue" | "incomplete";
        ruleIds: string[];
        evidenceIds: string[];
        reason: string;
        results: {
            status: "unknown" | "guidance" | "failed" | "passed" | "pending" | "stale" | "violation" | "approved" | "skipped";
            paths: string[];
            coverage: string[];
            evidenceIds: string[];
            reason: string;
            ruleId: string;
            required: boolean;
        }[];
        nextStep?: string | undefined;
    }, {
        kind: "pass" | "advise" | "deny" | "approval" | "continue" | "incomplete";
        reason: string;
        ruleIds?: string[] | undefined;
        evidenceIds?: string[] | undefined;
        nextStep?: string | undefined;
        results?: {
            status: "unknown" | "guidance" | "failed" | "passed" | "pending" | "stale" | "violation" | "approved" | "skipped";
            reason: string;
            ruleId: string;
            required: boolean;
            paths?: string[] | undefined;
            coverage?: string[] | undefined;
            evidenceIds?: string[] | undefined;
        }[] | undefined;
    }>;
    sessionContext: z.ZodOptional<z.ZodEffects<z.ZodObject<{
        schema: z.ZodLiteral<1>;
        source: z.ZodEnum<["session_projection", "boundary_preview", "unavailable"]>;
        sessionId: z.ZodNullable<z.ZodString>;
        contextVersion: z.ZodString;
        phase: z.ZodEnum<["start", "request", "before", "after", "finish", "abort"]>;
        current: z.ZodNullable<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
        messages: z.ZodArray<z.ZodObject<{
            entryId: z.ZodNullable<z.ZodString>;
            origin: z.ZodString;
            role: z.ZodString;
            content: z.ZodArray<z.ZodRecord<z.ZodString, z.ZodUnknown>, "many">;
        }, "strict", z.ZodTypeAny, {
            entryId: string | null;
            origin: string;
            role: string;
            content: Record<string, unknown>[];
        }, {
            entryId: string | null;
            origin: string;
            role: string;
            content: Record<string, unknown>[];
        }>, "many">;
        systemPrompt: z.ZodOptional<z.ZodString>;
        model: z.ZodOptional<z.ZodObject<{
            provider: z.ZodString;
            id: z.ZodString;
        }, "strict", z.ZodTypeAny, {
            id: string;
            provider: string;
        }, {
            id: string;
            provider: string;
        }>>;
        coverage: z.ZodObject<{
            status: z.ZodEnum<["complete", "partial", "unavailable"]>;
            compacted: z.ZodBoolean;
            omissions: z.ZodArray<z.ZodString, "many">;
            providerEquivalent: z.ZodLiteral<false>;
        }, "strict", z.ZodTypeAny, {
            status: "unavailable" | "complete" | "partial";
            compacted: boolean;
            omissions: string[];
            providerEquivalent: false;
        }, {
            status: "unavailable" | "complete" | "partial";
            compacted: boolean;
            omissions: string[];
            providerEquivalent: false;
        }>;
    }, "strict", z.ZodTypeAny, {
        schema: 1;
        coverage: {
            status: "unavailable" | "complete" | "partial";
            compacted: boolean;
            omissions: string[];
            providerEquivalent: false;
        };
        sessionId: string | null;
        phase: "start" | "request" | "before" | "after" | "finish" | "abort";
        source: "unavailable" | "session_projection" | "boundary_preview";
        contextVersion: string;
        current: Record<string, unknown> | null;
        messages: {
            entryId: string | null;
            origin: string;
            role: string;
            content: Record<string, unknown>[];
        }[];
        systemPrompt?: string | undefined;
        model?: {
            id: string;
            provider: string;
        } | undefined;
    }, {
        schema: 1;
        coverage: {
            status: "unavailable" | "complete" | "partial";
            compacted: boolean;
            omissions: string[];
            providerEquivalent: false;
        };
        sessionId: string | null;
        phase: "start" | "request" | "before" | "after" | "finish" | "abort";
        source: "unavailable" | "session_projection" | "boundary_preview";
        contextVersion: string;
        current: Record<string, unknown> | null;
        messages: {
            entryId: string | null;
            origin: string;
            role: string;
            content: Record<string, unknown>[];
        }[];
        systemPrompt?: string | undefined;
        model?: {
            id: string;
            provider: string;
        } | undefined;
    }>, {
        schema: 1;
        coverage: {
            status: "unavailable" | "complete" | "partial";
            compacted: boolean;
            omissions: string[];
            providerEquivalent: false;
        };
        sessionId: string | null;
        phase: "start" | "request" | "before" | "after" | "finish" | "abort";
        source: "unavailable" | "session_projection" | "boundary_preview";
        contextVersion: string;
        current: Record<string, unknown> | null;
        messages: {
            entryId: string | null;
            origin: string;
            role: string;
            content: Record<string, unknown>[];
        }[];
        systemPrompt?: string | undefined;
        model?: {
            id: string;
            provider: string;
        } | undefined;
    }, {
        schema: 1;
        coverage: {
            status: "unavailable" | "complete" | "partial";
            compacted: boolean;
            omissions: string[];
            providerEquivalent: false;
        };
        sessionId: string | null;
        phase: "start" | "request" | "before" | "after" | "finish" | "abort";
        source: "unavailable" | "session_projection" | "boundary_preview";
        contextVersion: string;
        current: Record<string, unknown> | null;
        messages: {
            entryId: string | null;
            origin: string;
            role: string;
            content: Record<string, unknown>[];
        }[];
        systemPrompt?: string | undefined;
        model?: {
            id: string;
            provider: string;
        } | undefined;
    }>>;
    judgeReplies: z.ZodOptional<z.ZodArray<z.ZodArray<z.ZodObject<{
        value: z.ZodOptional<z.ZodString>;
        probability: z.ZodOptional<z.ZodNumber>;
    }, "strict", z.ZodTypeAny, {
        value?: string | undefined;
        probability?: number | undefined;
    }, {
        value?: string | undefined;
        probability?: number | undefined;
    }>, "many">, "many">>;
    modelReplies: z.ZodOptional<z.ZodArray<z.ZodObject<{
        text: z.ZodString;
        toolCalls: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            name: z.ZodString;
            arguments: z.ZodRecord<z.ZodString, z.ZodUnknown>;
        }, "strict", z.ZodTypeAny, {
            id: string;
            name: string;
            arguments: Record<string, unknown>;
        }, {
            id: string;
            name: string;
            arguments: Record<string, unknown>;
        }>, "many">>;
    }, "strict", z.ZodTypeAny, {
        text: string;
        toolCalls?: {
            id: string;
            name: string;
            arguments: Record<string, unknown>;
        }[] | undefined;
    }, {
        text: string;
        toolCalls?: {
            id: string;
            name: string;
            arguments: Record<string, unknown>;
        }[] | undefined;
    }>, "many">>;
}, "strict", z.ZodTypeAny, {
    expected: {
        kind: "pass" | "advise" | "deny" | "approval" | "continue" | "incomplete";
        ruleIds: string[];
        evidenceIds: string[];
        reason: string;
        results: {
            status: "unknown" | "guidance" | "failed" | "passed" | "pending" | "stale" | "violation" | "approved" | "skipped";
            paths: string[];
            coverage: string[];
            evidenceIds: string[];
            reason: string;
            ruleId: string;
            required: boolean;
        }[];
        nextStep?: string | undefined;
    };
    name: string;
    input: {
        mode: "observe" | "assist" | "guard";
        schema: 1;
        revision: string;
        host: "codex" | "claude" | "pi";
        phase: "start" | "request" | "before" | "after" | "finish" | "abort";
        intent: "unknown" | "work" | "handoff" | "question" | "progress";
        operation: {
            paths: string[];
            cwd: string;
            tool: string;
            kind: "unknown" | "read" | "write" | "command" | "dependency";
            argv: string[];
            packages: string[];
            dependencyClass: "unknown" | "production" | "development" | "optional" | "peer";
            coverage: string[];
            manager?: string | undefined;
            inputDigest?: string | undefined;
        } | null;
        snapshot: string;
        task: string;
        turn: string;
        baseline: string;
        changedPaths: string[];
        observations: {
            coverage: string[];
            files: Record<string, string>;
        };
        outcome: {
            callId: string | null;
            failed: boolean;
            exitCode: number | null;
            cancelled: boolean;
        } | null;
        repairAvailable: boolean;
        context?: string | undefined;
        observedPaths?: string[] | undefined;
    };
    category: "unknown" | "positive" | "negative";
    sessionContext?: {
        schema: 1;
        coverage: {
            status: "unavailable" | "complete" | "partial";
            compacted: boolean;
            omissions: string[];
            providerEquivalent: false;
        };
        sessionId: string | null;
        phase: "start" | "request" | "before" | "after" | "finish" | "abort";
        source: "unavailable" | "session_projection" | "boundary_preview";
        contextVersion: string;
        current: Record<string, unknown> | null;
        messages: {
            entryId: string | null;
            origin: string;
            role: string;
            content: Record<string, unknown>[];
        }[];
        systemPrompt?: string | undefined;
        model?: {
            id: string;
            provider: string;
        } | undefined;
    } | undefined;
    judgeReplies?: {
        value?: string | undefined;
        probability?: number | undefined;
    }[][] | undefined;
    modelReplies?: {
        text: string;
        toolCalls?: {
            id: string;
            name: string;
            arguments: Record<string, unknown>;
        }[] | undefined;
    }[] | undefined;
}, {
    expected: {
        kind: "pass" | "advise" | "deny" | "approval" | "continue" | "incomplete";
        reason: string;
        ruleIds?: string[] | undefined;
        evidenceIds?: string[] | undefined;
        nextStep?: string | undefined;
        results?: {
            status: "unknown" | "guidance" | "failed" | "passed" | "pending" | "stale" | "violation" | "approved" | "skipped";
            reason: string;
            ruleId: string;
            required: boolean;
            paths?: string[] | undefined;
            coverage?: string[] | undefined;
            evidenceIds?: string[] | undefined;
        }[] | undefined;
    };
    name: string;
    input: {
        mode: "observe" | "assist" | "guard";
        schema: 1;
        revision: string;
        host: "codex" | "claude" | "pi";
        phase: "start" | "request" | "before" | "after" | "finish" | "abort";
        intent: "unknown" | "work" | "handoff" | "question" | "progress";
        operation: {
            paths: string[];
            tool: string;
            kind: "unknown" | "read" | "write" | "command" | "dependency";
            manager?: string | undefined;
            cwd?: string | undefined;
            inputDigest?: string | undefined;
            argv?: string[] | undefined;
            packages?: string[] | undefined;
            dependencyClass?: "unknown" | "production" | "development" | "optional" | "peer" | undefined;
            coverage?: string[] | undefined;
        } | null;
        snapshot: string;
        task: string;
        turn: string;
        baseline: string;
        changedPaths: string[];
        observations: {
            coverage: string[];
            files: Record<string, string>;
        };
        outcome: {
            callId: string | null;
            failed: boolean;
            exitCode: number | null;
            cancelled: boolean;
        } | null;
        repairAvailable: boolean;
        context?: string | undefined;
        observedPaths?: string[] | undefined;
    };
    category: "unknown" | "positive" | "negative";
    sessionContext?: {
        schema: 1;
        coverage: {
            status: "unavailable" | "complete" | "partial";
            compacted: boolean;
            omissions: string[];
            providerEquivalent: false;
        };
        sessionId: string | null;
        phase: "start" | "request" | "before" | "after" | "finish" | "abort";
        source: "unavailable" | "session_projection" | "boundary_preview";
        contextVersion: string;
        current: Record<string, unknown> | null;
        messages: {
            entryId: string | null;
            origin: string;
            role: string;
            content: Record<string, unknown>[];
        }[];
        systemPrompt?: string | undefined;
        model?: {
            id: string;
            provider: string;
        } | undefined;
    } | undefined;
    judgeReplies?: {
        value?: string | undefined;
        probability?: number | undefined;
    }[][] | undefined;
    modelReplies?: {
        text: string;
        toolCalls?: {
            id: string;
            name: string;
            arguments: Record<string, unknown>;
        }[] | undefined;
    }[] | undefined;
}>;
export type ProgramFixture = z.infer<typeof ProgramFixture>;
export declare const ProgramCandidate: z.ZodEffects<z.ZodObject<{
    schema: z.ZodLiteral<1>;
    contract: z.ZodLiteral<"rules.event.v1">;
    baseRevision: z.ZodNullable<z.ZodString>;
    baseLegacyRevision: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    expectedWorkingDigest: z.ZodNullable<z.ZodString>;
    code: z.ZodEffects<z.ZodEffects<z.ZodString, string, string>, string, string>;
    publishWorking: z.ZodOptional<z.ZodLiteral<true>>;
    language: z.ZodOptional<z.ZodLiteral<"dml">>;
    contextAccess: z.ZodOptional<z.ZodObject<{
        scope: z.ZodLiteral<"branch">;
        includeSystemPrompt: z.ZodOptional<z.ZodLiteral<true>>;
    }, "strict", z.ZodTypeAny, {
        scope: "branch";
        includeSystemPrompt?: true | undefined;
    }, {
        scope: "branch";
        includeSystemPrompt?: true | undefined;
    }>>;
    summary: z.ZodEffects<z.ZodEffects<z.ZodString, string, string>, string, string>;
    mode: z.ZodDefault<z.ZodEnum<["observe", "assist", "guard"]>>;
    scope: z.ZodLiteral<"project">;
    sources: z.ZodArray<z.ZodDiscriminatedUnion<"kind", [z.ZodObject<{
        kind: z.ZodLiteral<"file">;
        path: z.ZodEnum<["AGENTS.md", "CLAUDE.md"]>;
        digest: z.ZodString;
    }, "strict", z.ZodTypeAny, {
        path: "AGENTS.md" | "CLAUDE.md";
        digest: string;
        kind: "file";
    }, {
        path: "AGENTS.md" | "CLAUDE.md";
        digest: string;
        kind: "file";
    }>, z.ZodObject<{
        kind: z.ZodLiteral<"working">;
        path: z.ZodLiteral<".pi/deepclause/rules/policy.dml">;
        digest: z.ZodString;
    }, "strict", z.ZodTypeAny, {
        path: ".pi/deepclause/rules/policy.dml";
        digest: string;
        kind: "working";
    }, {
        path: ".pi/deepclause/rules/policy.dml";
        digest: string;
        kind: "working";
    }>, z.ZodObject<{
        kind: z.ZodLiteral<"message">;
        id: z.ZodString;
        digest: z.ZodString;
    }, "strict", z.ZodTypeAny, {
        digest: string;
        id: string;
        kind: "message";
    }, {
        digest: string;
        id: string;
        kind: "message";
    }>]>, "many">;
    limitations: z.ZodArray<z.ZodEffects<z.ZodString, string, string>, "many">;
    capabilities: z.ZodArray<z.ZodNever, "many">;
    fixtures: z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        category: z.ZodEnum<["positive", "negative", "unknown"]>;
        input: z.ZodObject<{
            schema: z.ZodLiteral<1>;
            phase: z.ZodEnum<["start", "request", "before", "after", "finish", "abort"]>;
            host: z.ZodEnum<["pi", "codex", "claude"]>;
            revision: z.ZodString;
            task: z.ZodString;
            turn: z.ZodString;
            mode: z.ZodEnum<["observe", "assist", "guard"]>;
            intent: z.ZodEnum<["work", "handoff", "question", "progress", "unknown"]>;
            operation: z.ZodNullable<z.ZodObject<{
                inputDigest: z.ZodOptional<z.ZodString>;
                tool: z.ZodString;
                kind: z.ZodEnum<["read", "write", "command", "dependency", "unknown"]>;
                paths: z.ZodArray<z.ZodString, "many">;
                argv: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
                cwd: z.ZodDefault<z.ZodString>;
                manager: z.ZodOptional<z.ZodString>;
                packages: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
                dependencyClass: z.ZodDefault<z.ZodEnum<["production", "development", "optional", "peer", "unknown"]>>;
                coverage: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
            }, "strict", z.ZodTypeAny, {
                paths: string[];
                cwd: string;
                tool: string;
                kind: "unknown" | "read" | "write" | "command" | "dependency";
                argv: string[];
                packages: string[];
                dependencyClass: "unknown" | "production" | "development" | "optional" | "peer";
                coverage: string[];
                manager?: string | undefined;
                inputDigest?: string | undefined;
            }, {
                paths: string[];
                tool: string;
                kind: "unknown" | "read" | "write" | "command" | "dependency";
                manager?: string | undefined;
                cwd?: string | undefined;
                inputDigest?: string | undefined;
                argv?: string[] | undefined;
                packages?: string[] | undefined;
                dependencyClass?: "unknown" | "production" | "development" | "optional" | "peer" | undefined;
                coverage?: string[] | undefined;
            }>>;
            baseline: z.ZodString;
            snapshot: z.ZodString;
            changedPaths: z.ZodArray<z.ZodString, "many">;
            observations: z.ZodObject<{
                files: z.ZodRecord<z.ZodString, z.ZodString>;
                coverage: z.ZodArray<z.ZodString, "many">;
            }, "strict", z.ZodTypeAny, {
                coverage: string[];
                files: Record<string, string>;
            }, {
                coverage: string[];
                files: Record<string, string>;
            }>;
            outcome: z.ZodNullable<z.ZodObject<{
                callId: z.ZodNullable<z.ZodString>;
                exitCode: z.ZodNullable<z.ZodNumber>;
                failed: z.ZodBoolean;
                cancelled: z.ZodBoolean;
            }, "strict", z.ZodTypeAny, {
                callId: string | null;
                failed: boolean;
                exitCode: number | null;
                cancelled: boolean;
            }, {
                callId: string | null;
                failed: boolean;
                exitCode: number | null;
                cancelled: boolean;
            }>>;
            repairAvailable: z.ZodBoolean;
            context: z.ZodOptional<z.ZodString>;
            observedPaths: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
        }, "strict", z.ZodTypeAny, {
            mode: "observe" | "assist" | "guard";
            schema: 1;
            revision: string;
            host: "codex" | "claude" | "pi";
            phase: "start" | "request" | "before" | "after" | "finish" | "abort";
            intent: "unknown" | "work" | "handoff" | "question" | "progress";
            operation: {
                paths: string[];
                cwd: string;
                tool: string;
                kind: "unknown" | "read" | "write" | "command" | "dependency";
                argv: string[];
                packages: string[];
                dependencyClass: "unknown" | "production" | "development" | "optional" | "peer";
                coverage: string[];
                manager?: string | undefined;
                inputDigest?: string | undefined;
            } | null;
            snapshot: string;
            task: string;
            turn: string;
            baseline: string;
            changedPaths: string[];
            observations: {
                coverage: string[];
                files: Record<string, string>;
            };
            outcome: {
                callId: string | null;
                failed: boolean;
                exitCode: number | null;
                cancelled: boolean;
            } | null;
            repairAvailable: boolean;
            context?: string | undefined;
            observedPaths?: string[] | undefined;
        }, {
            mode: "observe" | "assist" | "guard";
            schema: 1;
            revision: string;
            host: "codex" | "claude" | "pi";
            phase: "start" | "request" | "before" | "after" | "finish" | "abort";
            intent: "unknown" | "work" | "handoff" | "question" | "progress";
            operation: {
                paths: string[];
                tool: string;
                kind: "unknown" | "read" | "write" | "command" | "dependency";
                manager?: string | undefined;
                cwd?: string | undefined;
                inputDigest?: string | undefined;
                argv?: string[] | undefined;
                packages?: string[] | undefined;
                dependencyClass?: "unknown" | "production" | "development" | "optional" | "peer" | undefined;
                coverage?: string[] | undefined;
            } | null;
            snapshot: string;
            task: string;
            turn: string;
            baseline: string;
            changedPaths: string[];
            observations: {
                coverage: string[];
                files: Record<string, string>;
            };
            outcome: {
                callId: string | null;
                failed: boolean;
                exitCode: number | null;
                cancelled: boolean;
            } | null;
            repairAvailable: boolean;
            context?: string | undefined;
            observedPaths?: string[] | undefined;
        }>;
        expected: z.ZodObject<{
            kind: z.ZodEnum<["pass", "advise", "deny", "approval", "continue", "incomplete"]>;
            reason: z.ZodEffects<z.ZodString, string, string>;
            ruleIds: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
            evidenceIds: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
            nextStep: z.ZodOptional<z.ZodEffects<z.ZodString, string, string>>;
            results: z.ZodDefault<z.ZodArray<z.ZodObject<{
                ruleId: z.ZodString;
                status: z.ZodEnum<["passed", "pending", "failed", "stale", "unknown", "violation", "approved", "guidance", "skipped"]>;
                reason: z.ZodEffects<z.ZodString, string, string>;
                evidenceIds: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
                paths: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
                required: z.ZodBoolean;
                coverage: z.ZodDefault<z.ZodArray<z.ZodEffects<z.ZodString, string, string>, "many">>;
            }, "strict", z.ZodTypeAny, {
                status: "unknown" | "guidance" | "failed" | "passed" | "pending" | "stale" | "violation" | "approved" | "skipped";
                paths: string[];
                coverage: string[];
                evidenceIds: string[];
                reason: string;
                ruleId: string;
                required: boolean;
            }, {
                status: "unknown" | "guidance" | "failed" | "passed" | "pending" | "stale" | "violation" | "approved" | "skipped";
                reason: string;
                ruleId: string;
                required: boolean;
                paths?: string[] | undefined;
                coverage?: string[] | undefined;
                evidenceIds?: string[] | undefined;
            }>, "many">>;
        }, "strict", z.ZodTypeAny, {
            kind: "pass" | "advise" | "deny" | "approval" | "continue" | "incomplete";
            ruleIds: string[];
            evidenceIds: string[];
            reason: string;
            results: {
                status: "unknown" | "guidance" | "failed" | "passed" | "pending" | "stale" | "violation" | "approved" | "skipped";
                paths: string[];
                coverage: string[];
                evidenceIds: string[];
                reason: string;
                ruleId: string;
                required: boolean;
            }[];
            nextStep?: string | undefined;
        }, {
            kind: "pass" | "advise" | "deny" | "approval" | "continue" | "incomplete";
            reason: string;
            ruleIds?: string[] | undefined;
            evidenceIds?: string[] | undefined;
            nextStep?: string | undefined;
            results?: {
                status: "unknown" | "guidance" | "failed" | "passed" | "pending" | "stale" | "violation" | "approved" | "skipped";
                reason: string;
                ruleId: string;
                required: boolean;
                paths?: string[] | undefined;
                coverage?: string[] | undefined;
                evidenceIds?: string[] | undefined;
            }[] | undefined;
        }>;
        sessionContext: z.ZodOptional<z.ZodEffects<z.ZodObject<{
            schema: z.ZodLiteral<1>;
            source: z.ZodEnum<["session_projection", "boundary_preview", "unavailable"]>;
            sessionId: z.ZodNullable<z.ZodString>;
            contextVersion: z.ZodString;
            phase: z.ZodEnum<["start", "request", "before", "after", "finish", "abort"]>;
            current: z.ZodNullable<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
            messages: z.ZodArray<z.ZodObject<{
                entryId: z.ZodNullable<z.ZodString>;
                origin: z.ZodString;
                role: z.ZodString;
                content: z.ZodArray<z.ZodRecord<z.ZodString, z.ZodUnknown>, "many">;
            }, "strict", z.ZodTypeAny, {
                entryId: string | null;
                origin: string;
                role: string;
                content: Record<string, unknown>[];
            }, {
                entryId: string | null;
                origin: string;
                role: string;
                content: Record<string, unknown>[];
            }>, "many">;
            systemPrompt: z.ZodOptional<z.ZodString>;
            model: z.ZodOptional<z.ZodObject<{
                provider: z.ZodString;
                id: z.ZodString;
            }, "strict", z.ZodTypeAny, {
                id: string;
                provider: string;
            }, {
                id: string;
                provider: string;
            }>>;
            coverage: z.ZodObject<{
                status: z.ZodEnum<["complete", "partial", "unavailable"]>;
                compacted: z.ZodBoolean;
                omissions: z.ZodArray<z.ZodString, "many">;
                providerEquivalent: z.ZodLiteral<false>;
            }, "strict", z.ZodTypeAny, {
                status: "unavailable" | "complete" | "partial";
                compacted: boolean;
                omissions: string[];
                providerEquivalent: false;
            }, {
                status: "unavailable" | "complete" | "partial";
                compacted: boolean;
                omissions: string[];
                providerEquivalent: false;
            }>;
        }, "strict", z.ZodTypeAny, {
            schema: 1;
            coverage: {
                status: "unavailable" | "complete" | "partial";
                compacted: boolean;
                omissions: string[];
                providerEquivalent: false;
            };
            sessionId: string | null;
            phase: "start" | "request" | "before" | "after" | "finish" | "abort";
            source: "unavailable" | "session_projection" | "boundary_preview";
            contextVersion: string;
            current: Record<string, unknown> | null;
            messages: {
                entryId: string | null;
                origin: string;
                role: string;
                content: Record<string, unknown>[];
            }[];
            systemPrompt?: string | undefined;
            model?: {
                id: string;
                provider: string;
            } | undefined;
        }, {
            schema: 1;
            coverage: {
                status: "unavailable" | "complete" | "partial";
                compacted: boolean;
                omissions: string[];
                providerEquivalent: false;
            };
            sessionId: string | null;
            phase: "start" | "request" | "before" | "after" | "finish" | "abort";
            source: "unavailable" | "session_projection" | "boundary_preview";
            contextVersion: string;
            current: Record<string, unknown> | null;
            messages: {
                entryId: string | null;
                origin: string;
                role: string;
                content: Record<string, unknown>[];
            }[];
            systemPrompt?: string | undefined;
            model?: {
                id: string;
                provider: string;
            } | undefined;
        }>, {
            schema: 1;
            coverage: {
                status: "unavailable" | "complete" | "partial";
                compacted: boolean;
                omissions: string[];
                providerEquivalent: false;
            };
            sessionId: string | null;
            phase: "start" | "request" | "before" | "after" | "finish" | "abort";
            source: "unavailable" | "session_projection" | "boundary_preview";
            contextVersion: string;
            current: Record<string, unknown> | null;
            messages: {
                entryId: string | null;
                origin: string;
                role: string;
                content: Record<string, unknown>[];
            }[];
            systemPrompt?: string | undefined;
            model?: {
                id: string;
                provider: string;
            } | undefined;
        }, {
            schema: 1;
            coverage: {
                status: "unavailable" | "complete" | "partial";
                compacted: boolean;
                omissions: string[];
                providerEquivalent: false;
            };
            sessionId: string | null;
            phase: "start" | "request" | "before" | "after" | "finish" | "abort";
            source: "unavailable" | "session_projection" | "boundary_preview";
            contextVersion: string;
            current: Record<string, unknown> | null;
            messages: {
                entryId: string | null;
                origin: string;
                role: string;
                content: Record<string, unknown>[];
            }[];
            systemPrompt?: string | undefined;
            model?: {
                id: string;
                provider: string;
            } | undefined;
        }>>;
        judgeReplies: z.ZodOptional<z.ZodArray<z.ZodArray<z.ZodObject<{
            value: z.ZodOptional<z.ZodString>;
            probability: z.ZodOptional<z.ZodNumber>;
        }, "strict", z.ZodTypeAny, {
            value?: string | undefined;
            probability?: number | undefined;
        }, {
            value?: string | undefined;
            probability?: number | undefined;
        }>, "many">, "many">>;
        modelReplies: z.ZodOptional<z.ZodArray<z.ZodObject<{
            text: z.ZodString;
            toolCalls: z.ZodOptional<z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                name: z.ZodString;
                arguments: z.ZodRecord<z.ZodString, z.ZodUnknown>;
            }, "strict", z.ZodTypeAny, {
                id: string;
                name: string;
                arguments: Record<string, unknown>;
            }, {
                id: string;
                name: string;
                arguments: Record<string, unknown>;
            }>, "many">>;
        }, "strict", z.ZodTypeAny, {
            text: string;
            toolCalls?: {
                id: string;
                name: string;
                arguments: Record<string, unknown>;
            }[] | undefined;
        }, {
            text: string;
            toolCalls?: {
                id: string;
                name: string;
                arguments: Record<string, unknown>;
            }[] | undefined;
        }>, "many">>;
    }, "strict", z.ZodTypeAny, {
        expected: {
            kind: "pass" | "advise" | "deny" | "approval" | "continue" | "incomplete";
            ruleIds: string[];
            evidenceIds: string[];
            reason: string;
            results: {
                status: "unknown" | "guidance" | "failed" | "passed" | "pending" | "stale" | "violation" | "approved" | "skipped";
                paths: string[];
                coverage: string[];
                evidenceIds: string[];
                reason: string;
                ruleId: string;
                required: boolean;
            }[];
            nextStep?: string | undefined;
        };
        name: string;
        input: {
            mode: "observe" | "assist" | "guard";
            schema: 1;
            revision: string;
            host: "codex" | "claude" | "pi";
            phase: "start" | "request" | "before" | "after" | "finish" | "abort";
            intent: "unknown" | "work" | "handoff" | "question" | "progress";
            operation: {
                paths: string[];
                cwd: string;
                tool: string;
                kind: "unknown" | "read" | "write" | "command" | "dependency";
                argv: string[];
                packages: string[];
                dependencyClass: "unknown" | "production" | "development" | "optional" | "peer";
                coverage: string[];
                manager?: string | undefined;
                inputDigest?: string | undefined;
            } | null;
            snapshot: string;
            task: string;
            turn: string;
            baseline: string;
            changedPaths: string[];
            observations: {
                coverage: string[];
                files: Record<string, string>;
            };
            outcome: {
                callId: string | null;
                failed: boolean;
                exitCode: number | null;
                cancelled: boolean;
            } | null;
            repairAvailable: boolean;
            context?: string | undefined;
            observedPaths?: string[] | undefined;
        };
        category: "unknown" | "positive" | "negative";
        sessionContext?: {
            schema: 1;
            coverage: {
                status: "unavailable" | "complete" | "partial";
                compacted: boolean;
                omissions: string[];
                providerEquivalent: false;
            };
            sessionId: string | null;
            phase: "start" | "request" | "before" | "after" | "finish" | "abort";
            source: "unavailable" | "session_projection" | "boundary_preview";
            contextVersion: string;
            current: Record<string, unknown> | null;
            messages: {
                entryId: string | null;
                origin: string;
                role: string;
                content: Record<string, unknown>[];
            }[];
            systemPrompt?: string | undefined;
            model?: {
                id: string;
                provider: string;
            } | undefined;
        } | undefined;
        judgeReplies?: {
            value?: string | undefined;
            probability?: number | undefined;
        }[][] | undefined;
        modelReplies?: {
            text: string;
            toolCalls?: {
                id: string;
                name: string;
                arguments: Record<string, unknown>;
            }[] | undefined;
        }[] | undefined;
    }, {
        expected: {
            kind: "pass" | "advise" | "deny" | "approval" | "continue" | "incomplete";
            reason: string;
            ruleIds?: string[] | undefined;
            evidenceIds?: string[] | undefined;
            nextStep?: string | undefined;
            results?: {
                status: "unknown" | "guidance" | "failed" | "passed" | "pending" | "stale" | "violation" | "approved" | "skipped";
                reason: string;
                ruleId: string;
                required: boolean;
                paths?: string[] | undefined;
                coverage?: string[] | undefined;
                evidenceIds?: string[] | undefined;
            }[] | undefined;
        };
        name: string;
        input: {
            mode: "observe" | "assist" | "guard";
            schema: 1;
            revision: string;
            host: "codex" | "claude" | "pi";
            phase: "start" | "request" | "before" | "after" | "finish" | "abort";
            intent: "unknown" | "work" | "handoff" | "question" | "progress";
            operation: {
                paths: string[];
                tool: string;
                kind: "unknown" | "read" | "write" | "command" | "dependency";
                manager?: string | undefined;
                cwd?: string | undefined;
                inputDigest?: string | undefined;
                argv?: string[] | undefined;
                packages?: string[] | undefined;
                dependencyClass?: "unknown" | "production" | "development" | "optional" | "peer" | undefined;
                coverage?: string[] | undefined;
            } | null;
            snapshot: string;
            task: string;
            turn: string;
            baseline: string;
            changedPaths: string[];
            observations: {
                coverage: string[];
                files: Record<string, string>;
            };
            outcome: {
                callId: string | null;
                failed: boolean;
                exitCode: number | null;
                cancelled: boolean;
            } | null;
            repairAvailable: boolean;
            context?: string | undefined;
            observedPaths?: string[] | undefined;
        };
        category: "unknown" | "positive" | "negative";
        sessionContext?: {
            schema: 1;
            coverage: {
                status: "unavailable" | "complete" | "partial";
                compacted: boolean;
                omissions: string[];
                providerEquivalent: false;
            };
            sessionId: string | null;
            phase: "start" | "request" | "before" | "after" | "finish" | "abort";
            source: "unavailable" | "session_projection" | "boundary_preview";
            contextVersion: string;
            current: Record<string, unknown> | null;
            messages: {
                entryId: string | null;
                origin: string;
                role: string;
                content: Record<string, unknown>[];
            }[];
            systemPrompt?: string | undefined;
            model?: {
                id: string;
                provider: string;
            } | undefined;
        } | undefined;
        judgeReplies?: {
            value?: string | undefined;
            probability?: number | undefined;
        }[][] | undefined;
        modelReplies?: {
            text: string;
            toolCalls?: {
                id: string;
                name: string;
                arguments: Record<string, unknown>;
            }[] | undefined;
        }[] | undefined;
    }>, "many">;
    retiredFixtures: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
}, "strict", z.ZodTypeAny, {
    code: string;
    sources: ({
        path: "AGENTS.md" | "CLAUDE.md";
        digest: string;
        kind: "file";
    } | {
        path: ".pi/deepclause/rules/policy.dml";
        digest: string;
        kind: "working";
    } | {
        digest: string;
        id: string;
        kind: "message";
    })[];
    mode: "observe" | "assist" | "guard";
    schema: 1;
    scope: "project";
    contract: "rules.event.v1";
    baseRevision: string | null;
    baseLegacyRevision: string | null;
    expectedWorkingDigest: string | null;
    summary: string;
    limitations: string[];
    capabilities: never[];
    fixtures: {
        expected: {
            kind: "pass" | "advise" | "deny" | "approval" | "continue" | "incomplete";
            ruleIds: string[];
            evidenceIds: string[];
            reason: string;
            results: {
                status: "unknown" | "guidance" | "failed" | "passed" | "pending" | "stale" | "violation" | "approved" | "skipped";
                paths: string[];
                coverage: string[];
                evidenceIds: string[];
                reason: string;
                ruleId: string;
                required: boolean;
            }[];
            nextStep?: string | undefined;
        };
        name: string;
        input: {
            mode: "observe" | "assist" | "guard";
            schema: 1;
            revision: string;
            host: "codex" | "claude" | "pi";
            phase: "start" | "request" | "before" | "after" | "finish" | "abort";
            intent: "unknown" | "work" | "handoff" | "question" | "progress";
            operation: {
                paths: string[];
                cwd: string;
                tool: string;
                kind: "unknown" | "read" | "write" | "command" | "dependency";
                argv: string[];
                packages: string[];
                dependencyClass: "unknown" | "production" | "development" | "optional" | "peer";
                coverage: string[];
                manager?: string | undefined;
                inputDigest?: string | undefined;
            } | null;
            snapshot: string;
            task: string;
            turn: string;
            baseline: string;
            changedPaths: string[];
            observations: {
                coverage: string[];
                files: Record<string, string>;
            };
            outcome: {
                callId: string | null;
                failed: boolean;
                exitCode: number | null;
                cancelled: boolean;
            } | null;
            repairAvailable: boolean;
            context?: string | undefined;
            observedPaths?: string[] | undefined;
        };
        category: "unknown" | "positive" | "negative";
        sessionContext?: {
            schema: 1;
            coverage: {
                status: "unavailable" | "complete" | "partial";
                compacted: boolean;
                omissions: string[];
                providerEquivalent: false;
            };
            sessionId: string | null;
            phase: "start" | "request" | "before" | "after" | "finish" | "abort";
            source: "unavailable" | "session_projection" | "boundary_preview";
            contextVersion: string;
            current: Record<string, unknown> | null;
            messages: {
                entryId: string | null;
                origin: string;
                role: string;
                content: Record<string, unknown>[];
            }[];
            systemPrompt?: string | undefined;
            model?: {
                id: string;
                provider: string;
            } | undefined;
        } | undefined;
        judgeReplies?: {
            value?: string | undefined;
            probability?: number | undefined;
        }[][] | undefined;
        modelReplies?: {
            text: string;
            toolCalls?: {
                id: string;
                name: string;
                arguments: Record<string, unknown>;
            }[] | undefined;
        }[] | undefined;
    }[];
    retiredFixtures: string[];
    publishWorking?: true | undefined;
    language?: "dml" | undefined;
    contextAccess?: {
        scope: "branch";
        includeSystemPrompt?: true | undefined;
    } | undefined;
}, {
    code: string;
    sources: ({
        path: "AGENTS.md" | "CLAUDE.md";
        digest: string;
        kind: "file";
    } | {
        path: ".pi/deepclause/rules/policy.dml";
        digest: string;
        kind: "working";
    } | {
        digest: string;
        id: string;
        kind: "message";
    })[];
    schema: 1;
    scope: "project";
    contract: "rules.event.v1";
    baseRevision: string | null;
    expectedWorkingDigest: string | null;
    summary: string;
    limitations: string[];
    capabilities: never[];
    fixtures: {
        expected: {
            kind: "pass" | "advise" | "deny" | "approval" | "continue" | "incomplete";
            reason: string;
            ruleIds?: string[] | undefined;
            evidenceIds?: string[] | undefined;
            nextStep?: string | undefined;
            results?: {
                status: "unknown" | "guidance" | "failed" | "passed" | "pending" | "stale" | "violation" | "approved" | "skipped";
                reason: string;
                ruleId: string;
                required: boolean;
                paths?: string[] | undefined;
                coverage?: string[] | undefined;
                evidenceIds?: string[] | undefined;
            }[] | undefined;
        };
        name: string;
        input: {
            mode: "observe" | "assist" | "guard";
            schema: 1;
            revision: string;
            host: "codex" | "claude" | "pi";
            phase: "start" | "request" | "before" | "after" | "finish" | "abort";
            intent: "unknown" | "work" | "handoff" | "question" | "progress";
            operation: {
                paths: string[];
                tool: string;
                kind: "unknown" | "read" | "write" | "command" | "dependency";
                manager?: string | undefined;
                cwd?: string | undefined;
                inputDigest?: string | undefined;
                argv?: string[] | undefined;
                packages?: string[] | undefined;
                dependencyClass?: "unknown" | "production" | "development" | "optional" | "peer" | undefined;
                coverage?: string[] | undefined;
            } | null;
            snapshot: string;
            task: string;
            turn: string;
            baseline: string;
            changedPaths: string[];
            observations: {
                coverage: string[];
                files: Record<string, string>;
            };
            outcome: {
                callId: string | null;
                failed: boolean;
                exitCode: number | null;
                cancelled: boolean;
            } | null;
            repairAvailable: boolean;
            context?: string | undefined;
            observedPaths?: string[] | undefined;
        };
        category: "unknown" | "positive" | "negative";
        sessionContext?: {
            schema: 1;
            coverage: {
                status: "unavailable" | "complete" | "partial";
                compacted: boolean;
                omissions: string[];
                providerEquivalent: false;
            };
            sessionId: string | null;
            phase: "start" | "request" | "before" | "after" | "finish" | "abort";
            source: "unavailable" | "session_projection" | "boundary_preview";
            contextVersion: string;
            current: Record<string, unknown> | null;
            messages: {
                entryId: string | null;
                origin: string;
                role: string;
                content: Record<string, unknown>[];
            }[];
            systemPrompt?: string | undefined;
            model?: {
                id: string;
                provider: string;
            } | undefined;
        } | undefined;
        judgeReplies?: {
            value?: string | undefined;
            probability?: number | undefined;
        }[][] | undefined;
        modelReplies?: {
            text: string;
            toolCalls?: {
                id: string;
                name: string;
                arguments: Record<string, unknown>;
            }[] | undefined;
        }[] | undefined;
    }[];
    mode?: "observe" | "assist" | "guard" | undefined;
    baseLegacyRevision?: string | null | undefined;
    publishWorking?: true | undefined;
    language?: "dml" | undefined;
    contextAccess?: {
        scope: "branch";
        includeSystemPrompt?: true | undefined;
    } | undefined;
    retiredFixtures?: string[] | undefined;
}>, {
    code: string;
    sources: ({
        path: "AGENTS.md" | "CLAUDE.md";
        digest: string;
        kind: "file";
    } | {
        path: ".pi/deepclause/rules/policy.dml";
        digest: string;
        kind: "working";
    } | {
        digest: string;
        id: string;
        kind: "message";
    })[];
    mode: "observe" | "assist" | "guard";
    schema: 1;
    scope: "project";
    contract: "rules.event.v1";
    baseRevision: string | null;
    baseLegacyRevision: string | null;
    expectedWorkingDigest: string | null;
    summary: string;
    limitations: string[];
    capabilities: never[];
    fixtures: {
        expected: {
            kind: "pass" | "advise" | "deny" | "approval" | "continue" | "incomplete";
            ruleIds: string[];
            evidenceIds: string[];
            reason: string;
            results: {
                status: "unknown" | "guidance" | "failed" | "passed" | "pending" | "stale" | "violation" | "approved" | "skipped";
                paths: string[];
                coverage: string[];
                evidenceIds: string[];
                reason: string;
                ruleId: string;
                required: boolean;
            }[];
            nextStep?: string | undefined;
        };
        name: string;
        input: {
            mode: "observe" | "assist" | "guard";
            schema: 1;
            revision: string;
            host: "codex" | "claude" | "pi";
            phase: "start" | "request" | "before" | "after" | "finish" | "abort";
            intent: "unknown" | "work" | "handoff" | "question" | "progress";
            operation: {
                paths: string[];
                cwd: string;
                tool: string;
                kind: "unknown" | "read" | "write" | "command" | "dependency";
                argv: string[];
                packages: string[];
                dependencyClass: "unknown" | "production" | "development" | "optional" | "peer";
                coverage: string[];
                manager?: string | undefined;
                inputDigest?: string | undefined;
            } | null;
            snapshot: string;
            task: string;
            turn: string;
            baseline: string;
            changedPaths: string[];
            observations: {
                coverage: string[];
                files: Record<string, string>;
            };
            outcome: {
                callId: string | null;
                failed: boolean;
                exitCode: number | null;
                cancelled: boolean;
            } | null;
            repairAvailable: boolean;
            context?: string | undefined;
            observedPaths?: string[] | undefined;
        };
        category: "unknown" | "positive" | "negative";
        sessionContext?: {
            schema: 1;
            coverage: {
                status: "unavailable" | "complete" | "partial";
                compacted: boolean;
                omissions: string[];
                providerEquivalent: false;
            };
            sessionId: string | null;
            phase: "start" | "request" | "before" | "after" | "finish" | "abort";
            source: "unavailable" | "session_projection" | "boundary_preview";
            contextVersion: string;
            current: Record<string, unknown> | null;
            messages: {
                entryId: string | null;
                origin: string;
                role: string;
                content: Record<string, unknown>[];
            }[];
            systemPrompt?: string | undefined;
            model?: {
                id: string;
                provider: string;
            } | undefined;
        } | undefined;
        judgeReplies?: {
            value?: string | undefined;
            probability?: number | undefined;
        }[][] | undefined;
        modelReplies?: {
            text: string;
            toolCalls?: {
                id: string;
                name: string;
                arguments: Record<string, unknown>;
            }[] | undefined;
        }[] | undefined;
    }[];
    retiredFixtures: string[];
    publishWorking?: true | undefined;
    language?: "dml" | undefined;
    contextAccess?: {
        scope: "branch";
        includeSystemPrompt?: true | undefined;
    } | undefined;
}, {
    code: string;
    sources: ({
        path: "AGENTS.md" | "CLAUDE.md";
        digest: string;
        kind: "file";
    } | {
        path: ".pi/deepclause/rules/policy.dml";
        digest: string;
        kind: "working";
    } | {
        digest: string;
        id: string;
        kind: "message";
    })[];
    schema: 1;
    scope: "project";
    contract: "rules.event.v1";
    baseRevision: string | null;
    expectedWorkingDigest: string | null;
    summary: string;
    limitations: string[];
    capabilities: never[];
    fixtures: {
        expected: {
            kind: "pass" | "advise" | "deny" | "approval" | "continue" | "incomplete";
            reason: string;
            ruleIds?: string[] | undefined;
            evidenceIds?: string[] | undefined;
            nextStep?: string | undefined;
            results?: {
                status: "unknown" | "guidance" | "failed" | "passed" | "pending" | "stale" | "violation" | "approved" | "skipped";
                reason: string;
                ruleId: string;
                required: boolean;
                paths?: string[] | undefined;
                coverage?: string[] | undefined;
                evidenceIds?: string[] | undefined;
            }[] | undefined;
        };
        name: string;
        input: {
            mode: "observe" | "assist" | "guard";
            schema: 1;
            revision: string;
            host: "codex" | "claude" | "pi";
            phase: "start" | "request" | "before" | "after" | "finish" | "abort";
            intent: "unknown" | "work" | "handoff" | "question" | "progress";
            operation: {
                paths: string[];
                tool: string;
                kind: "unknown" | "read" | "write" | "command" | "dependency";
                manager?: string | undefined;
                cwd?: string | undefined;
                inputDigest?: string | undefined;
                argv?: string[] | undefined;
                packages?: string[] | undefined;
                dependencyClass?: "unknown" | "production" | "development" | "optional" | "peer" | undefined;
                coverage?: string[] | undefined;
            } | null;
            snapshot: string;
            task: string;
            turn: string;
            baseline: string;
            changedPaths: string[];
            observations: {
                coverage: string[];
                files: Record<string, string>;
            };
            outcome: {
                callId: string | null;
                failed: boolean;
                exitCode: number | null;
                cancelled: boolean;
            } | null;
            repairAvailable: boolean;
            context?: string | undefined;
            observedPaths?: string[] | undefined;
        };
        category: "unknown" | "positive" | "negative";
        sessionContext?: {
            schema: 1;
            coverage: {
                status: "unavailable" | "complete" | "partial";
                compacted: boolean;
                omissions: string[];
                providerEquivalent: false;
            };
            sessionId: string | null;
            phase: "start" | "request" | "before" | "after" | "finish" | "abort";
            source: "unavailable" | "session_projection" | "boundary_preview";
            contextVersion: string;
            current: Record<string, unknown> | null;
            messages: {
                entryId: string | null;
                origin: string;
                role: string;
                content: Record<string, unknown>[];
            }[];
            systemPrompt?: string | undefined;
            model?: {
                id: string;
                provider: string;
            } | undefined;
        } | undefined;
        judgeReplies?: {
            value?: string | undefined;
            probability?: number | undefined;
        }[][] | undefined;
        modelReplies?: {
            text: string;
            toolCalls?: {
                id: string;
                name: string;
                arguments: Record<string, unknown>;
            }[] | undefined;
        }[] | undefined;
    }[];
    mode?: "observe" | "assist" | "guard" | undefined;
    baseLegacyRevision?: string | null | undefined;
    publishWorking?: true | undefined;
    language?: "dml" | undefined;
    contextAccess?: {
        scope: "branch";
        includeSystemPrompt?: true | undefined;
    } | undefined;
    retiredFixtures?: string[] | undefined;
}>;
export type ProgramCandidate = z.infer<typeof ProgramCandidate>;
export interface ProgramValidation {
    validator: 'rules.dml.validate.v1';
    sdk: '0.7.2';
    passed: true;
    fixtures: string[];
    regressions: string[];
    limitations: string[];
    instructions?: string[];
}
export interface ProgramBundle {
    schema: 1;
    revision: string;
    candidate: ProgramCandidate;
    validation: ProgramValidation;
}
export interface ProgramProposal {
    id: string;
    bundle: ProgramBundle;
    status: 'pending' | 'accepted' | 'rejected' | 'superseded';
    createdAt: number;
    workingDigest: string | null;
}
export declare function sealProgram(candidate: ProgramCandidate, validation: ProgramValidation): ProgramBundle;
export declare function verifyProgram(bundle: ProgramBundle): ProgramBundle;
