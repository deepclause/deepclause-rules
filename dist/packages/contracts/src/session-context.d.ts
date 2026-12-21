import { z } from 'zod';
export declare const SESSION_CONTEXT_MAX_BYTES: number;
export declare const ContextAccess: z.ZodObject<{
    scope: z.ZodLiteral<"branch">;
    includeSystemPrompt: z.ZodOptional<z.ZodLiteral<true>>;
}, "strict", z.ZodTypeAny, {
    scope: "branch";
    includeSystemPrompt?: true | undefined;
}, {
    scope: "branch";
    includeSystemPrompt?: true | undefined;
}>;
export type ContextAccess = z.infer<typeof ContextAccess>;
export declare const SessionContextSnapshot: z.ZodEffects<z.ZodObject<{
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
}>;
export type SessionContextSnapshot = z.infer<typeof SessionContextSnapshot>;
export declare function unavailableSessionContext(reason?: string, phase?: SessionContextSnapshot['phase']): SessionContextSnapshot;
