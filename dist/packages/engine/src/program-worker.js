import { createDeepClause, DMLSession, createLLMJudgeBackend, validateWithProlog } from 'deepclause-sdk';
import { canonical } from '../../contracts/src/index.js';
import { ProgramCandidate, ProgramInput, ProgramResult } from '../../contracts/src/program.js';
import { structuralCheck } from '../../compiler/src/program.js';
import { SessionContextSnapshot, unavailableSessionContext } from '../../contracts/src/session-context.js';
import { RULES_PRELUDE } from './program-language.js';
import { policyDeclarations } from '../../compiler/src/declarations.js';
// No ambient credentials. External IO tools and direct fetch are disabled;
// model calls cross a bounded host broker. This is not an OS/network sandbox.
globalThis.fetch = async () => { throw new Error('Network access belongs to the host, not DML'); };
let effectFailure;
let declarations = { instructions: [], recipes: [] };
let full = false, validating = false, fixture, modelIndex = 0, judgeIndex = 0, serial = 0;
const pending = new Map();
function rpc(kind, request) {
    const id = ++serial;
    return new Promise((resolve, reject) => { pending.set(id, { resolve, reject }); process.send?.({ effect: { id, kind, request } }); });
}
const complete = async (request) => {
    if (!full)
        throw new Error('This accepted rule uses the deterministic runtime');
    if (validating) {
        const response = fixture?.modelReplies?.[modelIndex++];
        if (!response)
            throw new Error(effectFailure = 'Semantic example needs a modelReplies response; no live inference runs during validation');
        return response;
    }
    const { signal: _signal, onText: _text, onReasoning: _reasoning, ...data } = request;
    return await rpc('model', data);
};
const judgeBackend = {
    id: 'pi', supportsModelOverride: true, capabilities: createLLMJudgeBackend({ llmBackend: { complete } }).capabilities,
    async complete(request) {
        if (!full)
            throw new Error('This accepted rule uses the deterministic runtime');
        if (validating) {
            const replies = fixture?.judgeReplies?.[judgeIndex++];
            if (!replies || replies.length !== request.questions.length)
                throw new Error(effectFailure = 'Semantic example needs a judgeReplies response for every question');
            return { answers: request.questions.map((question, i) => ({ ...replies[i], id: question.id, kind: question.kind, basis: 'mock' })) };
        }
        const { signal: _signal, ...data } = request;
        return await rpc('judge', data);
    },
};
const sdk = await createDeepClause({ model: 'pi-active', llmBackend: { complete }, judgeBackend, judgeBackends: { pi: judgeBackend, llm: judgeBackend }, defaultJudge: 'pi', streaming: true });
const recipeTool = {
    internal: true, description: 'Read a literal recipe declared in this policy; no host IO',
    parameters: { type: 'object', properties: { query: { type: 'string' }, max_results: { type: 'number' } }, required: ['query'] },
    execute: async (args) => {
        const recipe = full && typeof args.query === 'string' && args.query.length <= 80 ? declarations.recipes.find(r => r.name === args.query) : undefined;
        if (!recipe)
            throw new Error(effectFailure = 'Recipe unavailable. Declare rules_recipe("name", "text") and use its exact name');
        return { matches: [{ content: recipe.content }] };
    },
};
sdk.setToolPolicy({ mode: 'whitelist', tools: [] });
// createDeepClause in SDK 0.7.2 does not expose a model resolver. Use its
// public, disposable execution-module API for semantic scopes, without history,
// authoring turns, a saved SDK session or a second session owner.
async function* runProgram(source, input, params) {
    const onInputRequired = async (prompt) => { if (validating || !full)
        throw new Error(effectFailure = 'Interactive input cannot be fabricated in validation'); return await rpc('input', prompt); };
    if (!full) {
        yield* sdk.runDML(source, { args: [JSON.stringify(input)], params, workspacePath: process.cwd(), gasLimit: 200000, onUserInput: onInputRequired });
        return;
    }
    const session = await DMLSession.open({
        workflowOnly: false, authoringTools: new Map(), authoringToolNames: [], workspacePath: process.cwd(), params, gasLimit: 200000, maxModelCalls: 16, maxDepth: 3,
        tools: new Map([['consult_recipes', recipeTool]]), toolPolicy: { mode: 'whitelist', tools: ['consult_recipes'] }, onInputRequired,
        onForm: async () => { throw new Error(effectFailure = 'Forms require a separately supported host capability'); },
        onProcessLaunch: async () => { throw new Error(effectFailure = 'Independent DML processes require a separately supported host capability'); },
        runnerOptions: { model: 'pi-active', provider: 'pi', temperature: 0.2, maxTokens: 8192, streaming: true, llmBackend: { complete },
            judgeSelection: { backends: new Map([['pi', judgeBackend], ['llm', judgeBackend]]), defaultName: 'pi' },
            modelResolver: {
                resolve: async (spec) => {
                    if (spec === 'default')
                        return { provider: 'pi', id: 'pi-active', reasoning: false };
                    if (validating) {
                        if (spec.id !== 'pi-active' || (spec.provider && spec.provider !== 'pi'))
                            throw new Error(effectFailure = 'Use pi-active in synthetic model-scope fixtures; validation never probes accounts or models');
                        return { provider: 'pi', id: 'pi-active', reasoning: false, ...(spec.reasoning ? { reasoningLevel: spec.reasoning } : {}), ...(spec.temperature !== undefined ? { temperature: spec.temperature } : {}), ...(spec.maxTokens !== undefined ? { maxTokens: spec.maxTokens } : {}) };
                    }
                    return await rpc('resolve', spec);
                },
                describe: () => 'Only the currently selected pi model (pi-active)', catalog: () => [{ model: 'pi:pi-active' }],
            },
        },
    });
    try {
        // The REPL loader replaces its module (including initial parameter facts).
        // Restore parameters as quoted JSON data, never interpolated executable goals.
        const parameters = JSON.stringify(JSON.stringify({ ...params, workspace_path: '/workspace' }));
        const loaded = await session.loadCode(source + '\nparam(Key, Value) :- atom_json_dict(' + parameters + ', Parameters, []), get_dict(Key, Parameters, Value).\n');
        if (loaded.error)
            throw new Error(loaded.error);
        yield* session.query('once(agent_main(' + JSON.stringify(JSON.stringify(input)) + '))', { frameKind: 'query', gasLimit: 200000 });
    }
    finally {
        await session.dispose(false);
    }
}
let busy = false;
async function evaluate(code, raw, language, sessionContext) {
    effectFailure = undefined;
    full = language === 'dml';
    structuralCheck(code, language);
    declarations = full ? policyDeclarations(code) : { instructions: [], recipes: [] };
    const input = ProgramInput.parse(raw);
    const answers = [];
    const source = full ? RULES_PRELUDE + '\n' + code : code;
    const context = full && sessionContext ? SessionContextSnapshot.parse(sessionContext) : undefined;
    if (context && context.phase !== input.phase)
        throw new Error('Session context does not match this boundary');
    const params = { phase: input.phase, kind: input.operation?.kind ?? 'unknown', tool: input.operation?.tool ?? '', paths: input.operation?.paths ?? [], intent: input.intent, event: input, context: input.context ?? '', operation_gaps: input.operation?.coverage ?? [], observed_paths: input.observedPaths ?? [], follow_up_available: input.repairAvailable, ...(full ? { session_context: context ?? unavailableSessionContext(undefined, input.phase) } : {}) };
    for await (const event of runProgram(source, input, params)) {
        if (event.type === 'error')
            throw new Error((event.content ?? 'DML runtime unavailable').slice(0, 1600));
        if (event.type === 'answer') {
            const answer = event.content ?? '';
            if (Buffer.byteLength(answer) > 65536)
                throw new Error('DML result exceeds 64 KiB');
            answers.push(answer);
        }
        else if (!validating && full && !['log', 'reasoning', 'finished'].includes(event.type))
            process.send?.({ event: { type: event.type, content: event.content?.slice(0, 2000), taskDescription: event.taskDescription?.slice(0, 500), taskState: event.taskState, judgeState: event.judgeState } });
        else if (!full && !['task_activity', 'log', 'finished'].includes(event.type))
            throw new Error('Unexpected deterministic policy effect: ' + event.type);
        if (['form', 'suspend', 'media', 'html', 'download'].includes(event.type))
            throw new Error('This rule requested a host capability not available at an interception boundary: ' + event.type);
    }
    if (effectFailure)
        throw new Error(effectFailure);
    if (answers.length !== 1)
        throw new Error('The rule did not return exactly one decision. Use an explicit allow/block/unknown fallback; unavailable host tools cannot run');
    let result;
    try {
        result = JSON.parse(answers[0]);
    }
    catch {
        if (!full)
            throw new Error('DML policy must emit a JSON decision');
        result = { kind: 'advise', reason: answers[0] };
    }
    return ProgramResult.parse(result);
}
process.on('message', async (raw) => {
    const reply = raw;
    if (reply.reply !== undefined) {
        const wait = pending.get(reply.reply);
        pending.delete(reply.reply);
        if (reply.error) {
            effectFailure = reply.error;
            wait?.reject(new Error(reply.error));
        }
        else
            wait?.resolve(reply.value);
        return;
    }
    if (busy) {
        process.send?.({ error: 'Concurrent program request' });
        return;
    }
    busy = true;
    try {
        const request = raw;
        let value;
        validating = request.kind === 'validate';
        if (request.kind === 'run')
            value = await evaluate(request.code, request.input, request.language, request.sessionContext);
        else if (validating) {
            const c = ProgramCandidate.parse(request.candidate);
            structuralCheck(c.code, c.language);
            const parsed = await validateWithProlog(c.language ? RULES_PRELUDE + '\n' + c.code : c.code);
            if (!parsed.valid)
                throw new Error(parsed.errors.join('; '));
            const retired = c.retiredFixtures;
            const old = request.prior?.candidate.fixtures ?? [];
            if (retired.some(name => !old.some(f => f.name === name)))
                throw new Error('Cannot retire an unknown regression fixture');
            const regressions = old.filter(f => !retired.includes(f.name));
            for (const example of [...c.fixtures, ...regressions]) {
                fixture = example;
                modelIndex = 0;
                judgeIndex = 0;
                const result = await evaluate(c.code, example.input, c.language, c.contextAccess ? example.sessionContext : undefined);
                if (canonical(result) !== canonical(example.expected))
                    throw new Error('Behavior fixture failed: ' + example.name);
            }
            value = { ...(declarations.instructions.length ? { instructions: declarations.instructions } : {}), validator: 'rules.dml.validate.v1', sdk: '0.7.2', passed: true, fixtures: c.fixtures.map(f => f.name), regressions: regressions.map(f => f.name), limitations: ['Synthetic examples do not prove policy completeness or native coverage', ...(c.language ? ['Uses pi model for semantic judgments and agent steps when requested; model probabilities are not calibrated', 'External host tools, forms/media and suspension require separate supported host capabilities', ...(c.contextAccess ? ['Reads transient active-branch text/tool context (128 KiB maximum); privacy/provider hooks are not replayed and judgments are not evidence or consent'] : [])] : ['Deterministic policy; no semantic model operations']), ...(retired.length ? ['Explicitly retired regression fixtures: ' + retired.join(', ')] : [])] };
        }
        else
            throw new Error('Unknown DML worker request');
        process.send?.({ value });
    }
    catch (error) {
        process.send?.({ error: (error instanceof Error ? error.message : 'DML runtime unavailable').slice(0, 2000) });
    }
    finally {
        busy = false;
        fixture = undefined;
        validating = false;
    }
});
process.on('disconnect', async () => { await sdk.dispose(); process.exit(0); });
process.send?.({ ready: true });
//# sourceMappingURL=program-worker.js.map