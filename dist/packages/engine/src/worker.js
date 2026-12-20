import { createDeepClause } from 'deepclause-sdk';
import { TEMPLATE, encodeFacts, decodeAnswer } from './template.js';
const sdk = await createDeepClause({ model: 'disabled', llmBackend: { complete: async () => { throw new Error('Models are disabled in deterministic policy evaluation'); } }, streaming: false });
sdk.setToolPolicy({ mode: 'whitelist', tools: [] });
let busy = false;
process.on('message', async (input) => {
    if (busy) {
        process.send?.({ error: 'Concurrent worker request' });
        return;
    }
    busy = true;
    try {
        const rows = input.rows;
        if (!Array.isArray(rows))
            throw new Error('Expected rows');
        // With zero rows, declare the predicate to preserve a valid empty policy.
        const facts = rows.length ? encodeFacts(rows) : 'rule(_,_,_,_,_) :- fail.';
        const answers = [];
        for await (const event of sdk.runDML(facts + '\n' + TEMPLATE, { workspacePath: process.cwd(), gasLimit: 200000 })) {
            if (event.type === 'error')
                throw new Error(event.content ?? 'DML evaluation failed');
            if (event.type === 'answer')
                answers.push(event.content ?? '');
            if (['input_required', 'tool_call', 'model_call', 'usage', 'form'].includes(event.type))
                throw new Error('Unexpected policy effect');
        }
        if (answers.length !== 1)
            throw new Error('Policy must emit exactly one answer');
        process.send?.({ rows: decodeAnswer(answers[0], rows.length) });
    }
    catch (error) {
        process.send?.({ error: error instanceof Error ? error.message : 'DML worker failure' });
    }
    finally {
        busy = false;
    }
});
process.on('disconnect', async () => { await sdk.dispose(); process.exit(0); });
process.send?.({ ready: true });
//# sourceMappingURL=worker.js.map