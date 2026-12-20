import { z } from 'zod';
export declare const Host: z.ZodEnum<["codex", "claude", "pi"]>;
export type Host = z.infer<typeof Host>;
export declare const Mode: z.ZodEnum<["observe", "assist", "guard"]>;
export type Mode = z.infer<typeof Mode>;
export declare const Id: z.ZodString;
export declare const PathPattern: z.ZodEffects<z.ZodString, string, string>;
export declare const Rule: z.ZodDiscriminatedUnion<"template", [z.ZodObject<{
    id: z.ZodString;
    sources: z.ZodArray<z.ZodObject<{
        path: z.ZodEffects<z.ZodString, string, string>;
        line: z.ZodNumber;
        endLine: z.ZodNumber;
        digest: z.ZodString;
        text: z.ZodString;
        heading: z.ZodDefault<z.ZodString>;
        loadedBy: z.ZodDefault<z.ZodArray<z.ZodEnum<["codex", "claude", "pi"]>, "many">>;
    }, "strict", z.ZodTypeAny, {
        path: string;
        line: number;
        endLine: number;
        digest: string;
        text: string;
        heading: string;
        loadedBy: ("codex" | "claude" | "pi")[];
    }, {
        path: string;
        line: number;
        endLine: number;
        digest: string;
        text: string;
        heading?: string | undefined;
        loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
    }>, "many">;
    paths: z.ZodArray<z.ZodEffects<z.ZodString, string, string>, "many">;
    mode: z.ZodEnum<["observe", "assist", "guard"]>;
    hosts: z.ZodDefault<z.ZodArray<z.ZodEnum<["codex", "claude", "pi"]>, "many">>;
    ci: z.ZodDefault<z.ZodBoolean>;
} & {
    template: z.ZodLiteral<"check_after_change.v1">;
    checkId: z.ZodString;
}, "strict", z.ZodTypeAny, {
    id: string;
    sources: {
        path: string;
        line: number;
        endLine: number;
        digest: string;
        text: string;
        heading: string;
        loadedBy: ("codex" | "claude" | "pi")[];
    }[];
    paths: string[];
    mode: "observe" | "assist" | "guard";
    hosts: ("codex" | "claude" | "pi")[];
    ci: boolean;
    template: "check_after_change.v1";
    checkId: string;
}, {
    id: string;
    sources: {
        path: string;
        line: number;
        endLine: number;
        digest: string;
        text: string;
        heading?: string | undefined;
        loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
    }[];
    paths: string[];
    mode: "observe" | "assist" | "guard";
    template: "check_after_change.v1";
    checkId: string;
    hosts?: ("codex" | "claude" | "pi")[] | undefined;
    ci?: boolean | undefined;
}>, z.ZodObject<{
    id: z.ZodString;
    sources: z.ZodArray<z.ZodObject<{
        path: z.ZodEffects<z.ZodString, string, string>;
        line: z.ZodNumber;
        endLine: z.ZodNumber;
        digest: z.ZodString;
        text: z.ZodString;
        heading: z.ZodDefault<z.ZodString>;
        loadedBy: z.ZodDefault<z.ZodArray<z.ZodEnum<["codex", "claude", "pi"]>, "many">>;
    }, "strict", z.ZodTypeAny, {
        path: string;
        line: number;
        endLine: number;
        digest: string;
        text: string;
        heading: string;
        loadedBy: ("codex" | "claude" | "pi")[];
    }, {
        path: string;
        line: number;
        endLine: number;
        digest: string;
        text: string;
        heading?: string | undefined;
        loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
    }>, "many">;
    paths: z.ZodArray<z.ZodEffects<z.ZodString, string, string>, "many">;
    mode: z.ZodEnum<["observe", "assist", "guard"]>;
    hosts: z.ZodDefault<z.ZodArray<z.ZodEnum<["codex", "claude", "pi"]>, "many">>;
    ci: z.ZodDefault<z.ZodBoolean>;
} & {
    template: z.ZodLiteral<"package_manager.v1">;
    manager: z.ZodEnum<["pnpm", "npm", "yarn", "bun"]>;
}, "strict", z.ZodTypeAny, {
    id: string;
    sources: {
        path: string;
        line: number;
        endLine: number;
        digest: string;
        text: string;
        heading: string;
        loadedBy: ("codex" | "claude" | "pi")[];
    }[];
    paths: string[];
    mode: "observe" | "assist" | "guard";
    hosts: ("codex" | "claude" | "pi")[];
    ci: boolean;
    template: "package_manager.v1";
    manager: "pnpm" | "npm" | "yarn" | "bun";
}, {
    id: string;
    sources: {
        path: string;
        line: number;
        endLine: number;
        digest: string;
        text: string;
        heading?: string | undefined;
        loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
    }[];
    paths: string[];
    mode: "observe" | "assist" | "guard";
    template: "package_manager.v1";
    manager: "pnpm" | "npm" | "yarn" | "bun";
    hosts?: ("codex" | "claude" | "pi")[] | undefined;
    ci?: boolean | undefined;
}>, z.ZodObject<{
    id: z.ZodString;
    sources: z.ZodArray<z.ZodObject<{
        path: z.ZodEffects<z.ZodString, string, string>;
        line: z.ZodNumber;
        endLine: z.ZodNumber;
        digest: z.ZodString;
        text: z.ZodString;
        heading: z.ZodDefault<z.ZodString>;
        loadedBy: z.ZodDefault<z.ZodArray<z.ZodEnum<["codex", "claude", "pi"]>, "many">>;
    }, "strict", z.ZodTypeAny, {
        path: string;
        line: number;
        endLine: number;
        digest: string;
        text: string;
        heading: string;
        loadedBy: ("codex" | "claude" | "pi")[];
    }, {
        path: string;
        line: number;
        endLine: number;
        digest: string;
        text: string;
        heading?: string | undefined;
        loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
    }>, "many">;
    paths: z.ZodArray<z.ZodEffects<z.ZodString, string, string>, "many">;
    mode: z.ZodEnum<["observe", "assist", "guard"]>;
    hosts: z.ZodDefault<z.ZodArray<z.ZodEnum<["codex", "claude", "pi"]>, "many">>;
    ci: z.ZodDefault<z.ZodBoolean>;
} & {
    template: z.ZodLiteral<"protected_paths.v1">;
}, "strict", z.ZodTypeAny, {
    id: string;
    sources: {
        path: string;
        line: number;
        endLine: number;
        digest: string;
        text: string;
        heading: string;
        loadedBy: ("codex" | "claude" | "pi")[];
    }[];
    paths: string[];
    mode: "observe" | "assist" | "guard";
    hosts: ("codex" | "claude" | "pi")[];
    ci: boolean;
    template: "protected_paths.v1";
}, {
    id: string;
    sources: {
        path: string;
        line: number;
        endLine: number;
        digest: string;
        text: string;
        heading?: string | undefined;
        loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
    }[];
    paths: string[];
    mode: "observe" | "assist" | "guard";
    template: "protected_paths.v1";
    hosts?: ("codex" | "claude" | "pi")[] | undefined;
    ci?: boolean | undefined;
}>, z.ZodObject<{
    id: z.ZodString;
    sources: z.ZodArray<z.ZodObject<{
        path: z.ZodEffects<z.ZodString, string, string>;
        line: z.ZodNumber;
        endLine: z.ZodNumber;
        digest: z.ZodString;
        text: z.ZodString;
        heading: z.ZodDefault<z.ZodString>;
        loadedBy: z.ZodDefault<z.ZodArray<z.ZodEnum<["codex", "claude", "pi"]>, "many">>;
    }, "strict", z.ZodTypeAny, {
        path: string;
        line: number;
        endLine: number;
        digest: string;
        text: string;
        heading: string;
        loadedBy: ("codex" | "claude" | "pi")[];
    }, {
        path: string;
        line: number;
        endLine: number;
        digest: string;
        text: string;
        heading?: string | undefined;
        loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
    }>, "many">;
    paths: z.ZodArray<z.ZodEffects<z.ZodString, string, string>, "many">;
    mode: z.ZodEnum<["observe", "assist", "guard"]>;
    hosts: z.ZodDefault<z.ZodArray<z.ZodEnum<["codex", "claude", "pi"]>, "many">>;
    ci: z.ZodDefault<z.ZodBoolean>;
} & {
    template: z.ZodLiteral<"dependency_approval.v1">;
    includeDev: z.ZodBoolean;
}, "strict", z.ZodTypeAny, {
    id: string;
    sources: {
        path: string;
        line: number;
        endLine: number;
        digest: string;
        text: string;
        heading: string;
        loadedBy: ("codex" | "claude" | "pi")[];
    }[];
    paths: string[];
    mode: "observe" | "assist" | "guard";
    hosts: ("codex" | "claude" | "pi")[];
    ci: boolean;
    template: "dependency_approval.v1";
    includeDev: boolean;
}, {
    id: string;
    sources: {
        path: string;
        line: number;
        endLine: number;
        digest: string;
        text: string;
        heading?: string | undefined;
        loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
    }[];
    paths: string[];
    mode: "observe" | "assist" | "guard";
    template: "dependency_approval.v1";
    includeDev: boolean;
    hosts?: ("codex" | "claude" | "pi")[] | undefined;
    ci?: boolean | undefined;
}>, z.ZodObject<{
    id: z.ZodString;
    sources: z.ZodArray<z.ZodObject<{
        path: z.ZodEffects<z.ZodString, string, string>;
        line: z.ZodNumber;
        endLine: z.ZodNumber;
        digest: z.ZodString;
        text: z.ZodString;
        heading: z.ZodDefault<z.ZodString>;
        loadedBy: z.ZodDefault<z.ZodArray<z.ZodEnum<["codex", "claude", "pi"]>, "many">>;
    }, "strict", z.ZodTypeAny, {
        path: string;
        line: number;
        endLine: number;
        digest: string;
        text: string;
        heading: string;
        loadedBy: ("codex" | "claude" | "pi")[];
    }, {
        path: string;
        line: number;
        endLine: number;
        digest: string;
        text: string;
        heading?: string | undefined;
        loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
    }>, "many">;
    paths: z.ZodArray<z.ZodEffects<z.ZodString, string, string>, "many">;
    mode: z.ZodEnum<["observe", "assist", "guard"]>;
    hosts: z.ZodDefault<z.ZodArray<z.ZodEnum<["codex", "claude", "pi"]>, "many">>;
    ci: z.ZodDefault<z.ZodBoolean>;
} & {
    template: z.ZodLiteral<"guidance.v1">;
    guidance: z.ZodString;
}, "strict", z.ZodTypeAny, {
    id: string;
    sources: {
        path: string;
        line: number;
        endLine: number;
        digest: string;
        text: string;
        heading: string;
        loadedBy: ("codex" | "claude" | "pi")[];
    }[];
    paths: string[];
    mode: "observe" | "assist" | "guard";
    hosts: ("codex" | "claude" | "pi")[];
    ci: boolean;
    template: "guidance.v1";
    guidance: string;
}, {
    id: string;
    sources: {
        path: string;
        line: number;
        endLine: number;
        digest: string;
        text: string;
        heading?: string | undefined;
        loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
    }[];
    paths: string[];
    mode: "observe" | "assist" | "guard";
    template: "guidance.v1";
    guidance: string;
    hosts?: ("codex" | "claude" | "pi")[] | undefined;
    ci?: boolean | undefined;
}>]>;
export type Rule = z.infer<typeof Rule>;
export declare const Check: z.ZodObject<{
    id: z.ZodString;
    executable: z.ZodEffects<z.ZodString, string, string>;
    args: z.ZodArray<z.ZodString, "many">;
    cwd: z.ZodDefault<z.ZodEffects<z.ZodString, string, string>>;
    timeoutMs: z.ZodDefault<z.ZodNumber>;
    success: z.ZodDefault<z.ZodEnum<["exit_code", "node_tap"]>>;
    definition: z.ZodString;
    volatile: z.ZodDefault<z.ZodArray<z.ZodEffects<z.ZodString, string, string>, "many">>;
}, "strict", z.ZodTypeAny, {
    id: string;
    executable: string;
    args: string[];
    cwd: string;
    timeoutMs: number;
    success: "exit_code" | "node_tap";
    definition: string;
    volatile: string[];
}, {
    id: string;
    executable: string;
    args: string[];
    definition: string;
    cwd?: string | undefined;
    timeoutMs?: number | undefined;
    success?: "exit_code" | "node_tap" | undefined;
    volatile?: string[] | undefined;
}>;
export type Check = z.infer<typeof Check>;
export declare const Policy: z.ZodEffects<z.ZodObject<{
    schema: z.ZodLiteral<1>;
    compiler: z.ZodLiteral<"templates.v1">;
    revision: z.ZodString;
    reviewer: z.ZodString;
    reviewedAt: z.ZodString;
    rules: z.ZodArray<z.ZodDiscriminatedUnion<"template", [z.ZodObject<{
        id: z.ZodString;
        sources: z.ZodArray<z.ZodObject<{
            path: z.ZodEffects<z.ZodString, string, string>;
            line: z.ZodNumber;
            endLine: z.ZodNumber;
            digest: z.ZodString;
            text: z.ZodString;
            heading: z.ZodDefault<z.ZodString>;
            loadedBy: z.ZodDefault<z.ZodArray<z.ZodEnum<["codex", "claude", "pi"]>, "many">>;
        }, "strict", z.ZodTypeAny, {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading: string;
            loadedBy: ("codex" | "claude" | "pi")[];
        }, {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading?: string | undefined;
            loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
        }>, "many">;
        paths: z.ZodArray<z.ZodEffects<z.ZodString, string, string>, "many">;
        mode: z.ZodEnum<["observe", "assist", "guard"]>;
        hosts: z.ZodDefault<z.ZodArray<z.ZodEnum<["codex", "claude", "pi"]>, "many">>;
        ci: z.ZodDefault<z.ZodBoolean>;
    } & {
        template: z.ZodLiteral<"check_after_change.v1">;
        checkId: z.ZodString;
    }, "strict", z.ZodTypeAny, {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading: string;
            loadedBy: ("codex" | "claude" | "pi")[];
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        hosts: ("codex" | "claude" | "pi")[];
        ci: boolean;
        template: "check_after_change.v1";
        checkId: string;
    }, {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading?: string | undefined;
            loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        template: "check_after_change.v1";
        checkId: string;
        hosts?: ("codex" | "claude" | "pi")[] | undefined;
        ci?: boolean | undefined;
    }>, z.ZodObject<{
        id: z.ZodString;
        sources: z.ZodArray<z.ZodObject<{
            path: z.ZodEffects<z.ZodString, string, string>;
            line: z.ZodNumber;
            endLine: z.ZodNumber;
            digest: z.ZodString;
            text: z.ZodString;
            heading: z.ZodDefault<z.ZodString>;
            loadedBy: z.ZodDefault<z.ZodArray<z.ZodEnum<["codex", "claude", "pi"]>, "many">>;
        }, "strict", z.ZodTypeAny, {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading: string;
            loadedBy: ("codex" | "claude" | "pi")[];
        }, {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading?: string | undefined;
            loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
        }>, "many">;
        paths: z.ZodArray<z.ZodEffects<z.ZodString, string, string>, "many">;
        mode: z.ZodEnum<["observe", "assist", "guard"]>;
        hosts: z.ZodDefault<z.ZodArray<z.ZodEnum<["codex", "claude", "pi"]>, "many">>;
        ci: z.ZodDefault<z.ZodBoolean>;
    } & {
        template: z.ZodLiteral<"package_manager.v1">;
        manager: z.ZodEnum<["pnpm", "npm", "yarn", "bun"]>;
    }, "strict", z.ZodTypeAny, {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading: string;
            loadedBy: ("codex" | "claude" | "pi")[];
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        hosts: ("codex" | "claude" | "pi")[];
        ci: boolean;
        template: "package_manager.v1";
        manager: "pnpm" | "npm" | "yarn" | "bun";
    }, {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading?: string | undefined;
            loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        template: "package_manager.v1";
        manager: "pnpm" | "npm" | "yarn" | "bun";
        hosts?: ("codex" | "claude" | "pi")[] | undefined;
        ci?: boolean | undefined;
    }>, z.ZodObject<{
        id: z.ZodString;
        sources: z.ZodArray<z.ZodObject<{
            path: z.ZodEffects<z.ZodString, string, string>;
            line: z.ZodNumber;
            endLine: z.ZodNumber;
            digest: z.ZodString;
            text: z.ZodString;
            heading: z.ZodDefault<z.ZodString>;
            loadedBy: z.ZodDefault<z.ZodArray<z.ZodEnum<["codex", "claude", "pi"]>, "many">>;
        }, "strict", z.ZodTypeAny, {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading: string;
            loadedBy: ("codex" | "claude" | "pi")[];
        }, {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading?: string | undefined;
            loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
        }>, "many">;
        paths: z.ZodArray<z.ZodEffects<z.ZodString, string, string>, "many">;
        mode: z.ZodEnum<["observe", "assist", "guard"]>;
        hosts: z.ZodDefault<z.ZodArray<z.ZodEnum<["codex", "claude", "pi"]>, "many">>;
        ci: z.ZodDefault<z.ZodBoolean>;
    } & {
        template: z.ZodLiteral<"protected_paths.v1">;
    }, "strict", z.ZodTypeAny, {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading: string;
            loadedBy: ("codex" | "claude" | "pi")[];
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        hosts: ("codex" | "claude" | "pi")[];
        ci: boolean;
        template: "protected_paths.v1";
    }, {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading?: string | undefined;
            loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        template: "protected_paths.v1";
        hosts?: ("codex" | "claude" | "pi")[] | undefined;
        ci?: boolean | undefined;
    }>, z.ZodObject<{
        id: z.ZodString;
        sources: z.ZodArray<z.ZodObject<{
            path: z.ZodEffects<z.ZodString, string, string>;
            line: z.ZodNumber;
            endLine: z.ZodNumber;
            digest: z.ZodString;
            text: z.ZodString;
            heading: z.ZodDefault<z.ZodString>;
            loadedBy: z.ZodDefault<z.ZodArray<z.ZodEnum<["codex", "claude", "pi"]>, "many">>;
        }, "strict", z.ZodTypeAny, {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading: string;
            loadedBy: ("codex" | "claude" | "pi")[];
        }, {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading?: string | undefined;
            loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
        }>, "many">;
        paths: z.ZodArray<z.ZodEffects<z.ZodString, string, string>, "many">;
        mode: z.ZodEnum<["observe", "assist", "guard"]>;
        hosts: z.ZodDefault<z.ZodArray<z.ZodEnum<["codex", "claude", "pi"]>, "many">>;
        ci: z.ZodDefault<z.ZodBoolean>;
    } & {
        template: z.ZodLiteral<"dependency_approval.v1">;
        includeDev: z.ZodBoolean;
    }, "strict", z.ZodTypeAny, {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading: string;
            loadedBy: ("codex" | "claude" | "pi")[];
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        hosts: ("codex" | "claude" | "pi")[];
        ci: boolean;
        template: "dependency_approval.v1";
        includeDev: boolean;
    }, {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading?: string | undefined;
            loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        template: "dependency_approval.v1";
        includeDev: boolean;
        hosts?: ("codex" | "claude" | "pi")[] | undefined;
        ci?: boolean | undefined;
    }>, z.ZodObject<{
        id: z.ZodString;
        sources: z.ZodArray<z.ZodObject<{
            path: z.ZodEffects<z.ZodString, string, string>;
            line: z.ZodNumber;
            endLine: z.ZodNumber;
            digest: z.ZodString;
            text: z.ZodString;
            heading: z.ZodDefault<z.ZodString>;
            loadedBy: z.ZodDefault<z.ZodArray<z.ZodEnum<["codex", "claude", "pi"]>, "many">>;
        }, "strict", z.ZodTypeAny, {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading: string;
            loadedBy: ("codex" | "claude" | "pi")[];
        }, {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading?: string | undefined;
            loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
        }>, "many">;
        paths: z.ZodArray<z.ZodEffects<z.ZodString, string, string>, "many">;
        mode: z.ZodEnum<["observe", "assist", "guard"]>;
        hosts: z.ZodDefault<z.ZodArray<z.ZodEnum<["codex", "claude", "pi"]>, "many">>;
        ci: z.ZodDefault<z.ZodBoolean>;
    } & {
        template: z.ZodLiteral<"guidance.v1">;
        guidance: z.ZodString;
    }, "strict", z.ZodTypeAny, {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading: string;
            loadedBy: ("codex" | "claude" | "pi")[];
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        hosts: ("codex" | "claude" | "pi")[];
        ci: boolean;
        template: "guidance.v1";
        guidance: string;
    }, {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading?: string | undefined;
            loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        template: "guidance.v1";
        guidance: string;
        hosts?: ("codex" | "claude" | "pi")[] | undefined;
        ci?: boolean | undefined;
    }>]>, "many">;
    checks: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        executable: z.ZodEffects<z.ZodString, string, string>;
        args: z.ZodArray<z.ZodString, "many">;
        cwd: z.ZodDefault<z.ZodEffects<z.ZodString, string, string>>;
        timeoutMs: z.ZodDefault<z.ZodNumber>;
        success: z.ZodDefault<z.ZodEnum<["exit_code", "node_tap"]>>;
        definition: z.ZodString;
        volatile: z.ZodDefault<z.ZodArray<z.ZodEffects<z.ZodString, string, string>, "many">>;
    }, "strict", z.ZodTypeAny, {
        id: string;
        executable: string;
        args: string[];
        cwd: string;
        timeoutMs: number;
        success: "exit_code" | "node_tap";
        definition: string;
        volatile: string[];
    }, {
        id: string;
        executable: string;
        args: string[];
        definition: string;
        cwd?: string | undefined;
        timeoutMs?: number | undefined;
        success?: "exit_code" | "node_tap" | undefined;
        volatile?: string[] | undefined;
    }>, "many">;
}, "strict", z.ZodTypeAny, {
    schema: 1;
    compiler: "templates.v1";
    revision: string;
    reviewer: string;
    reviewedAt: string;
    rules: ({
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading: string;
            loadedBy: ("codex" | "claude" | "pi")[];
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        hosts: ("codex" | "claude" | "pi")[];
        ci: boolean;
        template: "check_after_change.v1";
        checkId: string;
    } | {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading: string;
            loadedBy: ("codex" | "claude" | "pi")[];
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        hosts: ("codex" | "claude" | "pi")[];
        ci: boolean;
        template: "package_manager.v1";
        manager: "pnpm" | "npm" | "yarn" | "bun";
    } | {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading: string;
            loadedBy: ("codex" | "claude" | "pi")[];
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        hosts: ("codex" | "claude" | "pi")[];
        ci: boolean;
        template: "protected_paths.v1";
    } | {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading: string;
            loadedBy: ("codex" | "claude" | "pi")[];
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        hosts: ("codex" | "claude" | "pi")[];
        ci: boolean;
        template: "dependency_approval.v1";
        includeDev: boolean;
    } | {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading: string;
            loadedBy: ("codex" | "claude" | "pi")[];
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        hosts: ("codex" | "claude" | "pi")[];
        ci: boolean;
        template: "guidance.v1";
        guidance: string;
    })[];
    checks: {
        id: string;
        executable: string;
        args: string[];
        cwd: string;
        timeoutMs: number;
        success: "exit_code" | "node_tap";
        definition: string;
        volatile: string[];
    }[];
}, {
    schema: 1;
    compiler: "templates.v1";
    revision: string;
    reviewer: string;
    reviewedAt: string;
    rules: ({
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading?: string | undefined;
            loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        template: "check_after_change.v1";
        checkId: string;
        hosts?: ("codex" | "claude" | "pi")[] | undefined;
        ci?: boolean | undefined;
    } | {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading?: string | undefined;
            loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        template: "package_manager.v1";
        manager: "pnpm" | "npm" | "yarn" | "bun";
        hosts?: ("codex" | "claude" | "pi")[] | undefined;
        ci?: boolean | undefined;
    } | {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading?: string | undefined;
            loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        template: "protected_paths.v1";
        hosts?: ("codex" | "claude" | "pi")[] | undefined;
        ci?: boolean | undefined;
    } | {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading?: string | undefined;
            loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        template: "dependency_approval.v1";
        includeDev: boolean;
        hosts?: ("codex" | "claude" | "pi")[] | undefined;
        ci?: boolean | undefined;
    } | {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading?: string | undefined;
            loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        template: "guidance.v1";
        guidance: string;
        hosts?: ("codex" | "claude" | "pi")[] | undefined;
        ci?: boolean | undefined;
    })[];
    checks: {
        id: string;
        executable: string;
        args: string[];
        definition: string;
        cwd?: string | undefined;
        timeoutMs?: number | undefined;
        success?: "exit_code" | "node_tap" | undefined;
        volatile?: string[] | undefined;
    }[];
}>, {
    schema: 1;
    compiler: "templates.v1";
    revision: string;
    reviewer: string;
    reviewedAt: string;
    rules: ({
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading: string;
            loadedBy: ("codex" | "claude" | "pi")[];
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        hosts: ("codex" | "claude" | "pi")[];
        ci: boolean;
        template: "check_after_change.v1";
        checkId: string;
    } | {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading: string;
            loadedBy: ("codex" | "claude" | "pi")[];
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        hosts: ("codex" | "claude" | "pi")[];
        ci: boolean;
        template: "package_manager.v1";
        manager: "pnpm" | "npm" | "yarn" | "bun";
    } | {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading: string;
            loadedBy: ("codex" | "claude" | "pi")[];
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        hosts: ("codex" | "claude" | "pi")[];
        ci: boolean;
        template: "protected_paths.v1";
    } | {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading: string;
            loadedBy: ("codex" | "claude" | "pi")[];
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        hosts: ("codex" | "claude" | "pi")[];
        ci: boolean;
        template: "dependency_approval.v1";
        includeDev: boolean;
    } | {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading: string;
            loadedBy: ("codex" | "claude" | "pi")[];
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        hosts: ("codex" | "claude" | "pi")[];
        ci: boolean;
        template: "guidance.v1";
        guidance: string;
    })[];
    checks: {
        id: string;
        executable: string;
        args: string[];
        cwd: string;
        timeoutMs: number;
        success: "exit_code" | "node_tap";
        definition: string;
        volatile: string[];
    }[];
}, {
    schema: 1;
    compiler: "templates.v1";
    revision: string;
    reviewer: string;
    reviewedAt: string;
    rules: ({
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading?: string | undefined;
            loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        template: "check_after_change.v1";
        checkId: string;
        hosts?: ("codex" | "claude" | "pi")[] | undefined;
        ci?: boolean | undefined;
    } | {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading?: string | undefined;
            loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        template: "package_manager.v1";
        manager: "pnpm" | "npm" | "yarn" | "bun";
        hosts?: ("codex" | "claude" | "pi")[] | undefined;
        ci?: boolean | undefined;
    } | {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading?: string | undefined;
            loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        template: "protected_paths.v1";
        hosts?: ("codex" | "claude" | "pi")[] | undefined;
        ci?: boolean | undefined;
    } | {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading?: string | undefined;
            loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        template: "dependency_approval.v1";
        includeDev: boolean;
        hosts?: ("codex" | "claude" | "pi")[] | undefined;
        ci?: boolean | undefined;
    } | {
        id: string;
        sources: {
            path: string;
            line: number;
            endLine: number;
            digest: string;
            text: string;
            heading?: string | undefined;
            loadedBy?: ("codex" | "claude" | "pi")[] | undefined;
        }[];
        paths: string[];
        mode: "observe" | "assist" | "guard";
        template: "guidance.v1";
        guidance: string;
        hosts?: ("codex" | "claude" | "pi")[] | undefined;
        ci?: boolean | undefined;
    })[];
    checks: {
        id: string;
        executable: string;
        args: string[];
        definition: string;
        cwd?: string | undefined;
        timeoutMs?: number | undefined;
        success?: "exit_code" | "node_tap" | undefined;
        volatile?: string[] | undefined;
    }[];
}>;
export type Policy = z.infer<typeof Policy>;
export declare const Operation: z.ZodObject<{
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
}>;
export type Operation = z.infer<typeof Operation>;
export declare const Event: z.ZodObject<{
    schema: z.ZodLiteral<1>;
    host: z.ZodEnum<["codex", "claude", "pi"]>;
    hostVersion: z.ZodString;
    worktreeId: z.ZodString;
    sessionId: z.ZodString;
    taskId: z.ZodString;
    turnId: z.ZodString;
    eventId: z.ZodString;
    callId: z.ZodOptional<z.ZodString>;
    parentAgentId: z.ZodOptional<z.ZodString>;
    phase: z.ZodEnum<["start", "request", "before", "after", "finish", "abort"]>;
    payload: z.ZodUnknown;
}, "strict", z.ZodTypeAny, {
    schema: 1;
    host: "codex" | "claude" | "pi";
    hostVersion: string;
    worktreeId: string;
    sessionId: string;
    taskId: string;
    turnId: string;
    eventId: string;
    phase: "start" | "request" | "before" | "after" | "finish" | "abort";
    callId?: string | undefined;
    parentAgentId?: string | undefined;
    payload?: unknown;
}, {
    schema: 1;
    host: "codex" | "claude" | "pi";
    hostVersion: string;
    worktreeId: string;
    sessionId: string;
    taskId: string;
    turnId: string;
    eventId: string;
    phase: "start" | "request" | "before" | "after" | "finish" | "abort";
    callId?: string | undefined;
    parentAgentId?: string | undefined;
    payload?: unknown;
}>;
export type Event = z.infer<typeof Event>;
export declare const Payload: {
    start: z.ZodObject<{}, "strict", z.ZodTypeAny, {}, {}>;
    request: z.ZodObject<{
        intent: z.ZodDefault<z.ZodEnum<["work", "handoff", "question", "progress", "unknown"]>>;
    }, "strict", z.ZodTypeAny, {
        intent: "unknown" | "work" | "handoff" | "question" | "progress";
    }, {
        intent?: "unknown" | "work" | "handoff" | "question" | "progress" | undefined;
    }>;
    before: z.ZodObject<{
        operation: z.ZodObject<{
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
        }>;
    }, "strict", z.ZodTypeAny, {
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
        };
    }, {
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
        };
    }>;
    after: z.ZodObject<{
        failed: z.ZodBoolean;
        exitCode: z.ZodNullable<z.ZodNumber>;
        cancelled: z.ZodDefault<z.ZodBoolean>;
    }, "strict", z.ZodTypeAny, {
        failed: boolean;
        exitCode: number | null;
        cancelled: boolean;
    }, {
        failed: boolean;
        exitCode: number | null;
        cancelled?: boolean | undefined;
    }>;
    finish: z.ZodObject<{
        cancelled: z.ZodDefault<z.ZodBoolean>;
        stopHookActive: z.ZodDefault<z.ZodBoolean>;
    }, "strict", z.ZodTypeAny, {
        cancelled: boolean;
        stopHookActive: boolean;
    }, {
        cancelled?: boolean | undefined;
        stopHookActive?: boolean | undefined;
    }>;
    abort: z.ZodObject<{}, "strict", z.ZodTypeAny, {}, {}>;
};
export declare const Status: z.ZodEnum<["passed", "pending", "failed", "stale", "unknown", "violation", "approved", "guidance", "skipped"]>;
export type Status = z.infer<typeof Status>;
export declare const Decision: z.ZodObject<{
    kind: z.ZodEnum<["pass", "advise", "deny", "approval", "continue", "incomplete"]>;
    ruleIds: z.ZodArray<z.ZodString, "many">;
    evidenceIds: z.ZodArray<z.ZodString, "many">;
    revision: z.ZodString;
    reason: z.ZodString;
    nextStep: z.ZodOptional<z.ZodString>;
}, "strict", z.ZodTypeAny, {
    revision: string;
    kind: "pass" | "advise" | "deny" | "approval" | "continue" | "incomplete";
    ruleIds: string[];
    evidenceIds: string[];
    reason: string;
    nextStep?: string | undefined;
}, {
    revision: string;
    kind: "pass" | "advise" | "deny" | "approval" | "continue" | "incomplete";
    ruleIds: string[];
    evidenceIds: string[];
    reason: string;
    nextStep?: string | undefined;
}>;
export type Decision = z.infer<typeof Decision>;
export interface RuleResult {
    ruleId: string;
    status: Status;
    reason: string;
    evidenceIds: string[];
    paths: string[];
    required: boolean;
    coverage: string[];
}
export interface Receipt {
    schema: 1;
    taskId: string;
    worktreeId: string;
    revision: string;
    snapshot: string;
    results: RuleResult[];
    coverage: string[];
    localObservation: true;
}
export declare function canonical(value: unknown): string;
export declare const digest: (value: unknown) => string;
export declare const uid: () => string;
export declare function sealPolicy(input: Omit<Policy, 'revision'>): Policy;
export declare function validatePolicy(input: unknown): Policy;
export declare const RULES_DIR = ".pi/deepclause/rules";
export declare const LOCK_PATH: string;
export declare function inside(root: string, path: string): string;
export declare function matches(path: string, patterns: string[]): boolean;
export declare function readJson(path: string): unknown;
export declare function atomicJson(path: string, value: unknown): void;
