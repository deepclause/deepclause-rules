export interface PolicyDeclarations {
    instructions: string[];
    recipes: {
        name: string;
        content: string;
    }[];
}
export declare function policyDeclarations(code: string): PolicyDeclarations;
