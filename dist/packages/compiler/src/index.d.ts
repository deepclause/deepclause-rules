import { z } from 'zod';
import { Policy, type Host, type Mode, type Rule } from '../../contracts/src/index.js';
export interface Candidate {
    rule: Rule;
    questions: string[];
    examples: string[];
    omittedClauses: string[];
}
export interface Proposal {
    schema: 1;
    sources: {
        path: string;
        digest: string;
        discovered: true;
        loadedBy: Host[];
    }[];
    candidates: Candidate[];
    checks: Policy['checks'];
    conflicts: string[];
    warnings: string[];
}
export declare function discover(root: string, sources: {
    path: string;
    hosts: Host[];
}[], mode?: Mode): Proposal;
export declare const ProposalSchema: z.ZodObject<{
    schema: z.ZodLiteral<1>;
    sources: z.ZodArray<z.ZodObject<{
        path: z.ZodEffects<z.ZodString, string, string>;
        digest: z.ZodString;
        discovered: z.ZodLiteral<true>;
        loadedBy: z.ZodArray<z.ZodEnum<["codex", "claude", "pi"]>, "many">;
    }, "strict", z.ZodTypeAny, {
        path: string;
        digest: string;
        loadedBy: ("codex" | "claude" | "pi")[];
        discovered: true;
    }, {
        path: string;
        digest: string;
        loadedBy: ("codex" | "claude" | "pi")[];
        discovered: true;
    }>, "many">;
    candidates: z.ZodArray<z.ZodObject<{
        rule: z.ZodDiscriminatedUnion<"template", [z.ZodObject<{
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
        questions: z.ZodArray<z.ZodString, "many">;
        examples: z.ZodArray<z.ZodString, "many">;
        omittedClauses: z.ZodArray<z.ZodString, "many">;
    }, "strict", z.ZodTypeAny, {
        rule: {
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
        };
        questions: string[];
        examples: string[];
        omittedClauses: string[];
    }, {
        rule: {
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
        };
        questions: string[];
        examples: string[];
        omittedClauses: string[];
    }>, "many">;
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
    conflicts: z.ZodArray<z.ZodString, "many">;
    warnings: z.ZodArray<z.ZodString, "many">;
}, "strict", z.ZodTypeAny, {
    sources: {
        path: string;
        digest: string;
        loadedBy: ("codex" | "claude" | "pi")[];
        discovered: true;
    }[];
    schema: 1;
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
    candidates: {
        rule: {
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
        };
        questions: string[];
        examples: string[];
        omittedClauses: string[];
    }[];
    conflicts: string[];
    warnings: string[];
}, {
    sources: {
        path: string;
        digest: string;
        loadedBy: ("codex" | "claude" | "pi")[];
        discovered: true;
    }[];
    schema: 1;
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
    candidates: {
        rule: {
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
        };
        questions: string[];
        examples: string[];
        omittedClauses: string[];
    }[];
    conflicts: string[];
    warnings: string[];
}>;
export declare function parseProposal(input: unknown): Proposal;
export declare function acceptProposal(proposal: Proposal, reviewer: string): Policy;
export declare function behaviorDiff(active: Policy | undefined, proposed: Policy): string[];
