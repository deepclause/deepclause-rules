export declare function createDemo(parent: string): Promise<{
    directory: string;
    proposalId: string;
    launchCommand: string;
    reviewCommand: string;
    policyActivated: false;
    modelRequestStarted: false;
    gitCommitCreated: false;
    nextSteps: string[];
}>;
