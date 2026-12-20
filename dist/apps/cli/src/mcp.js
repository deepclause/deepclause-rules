import { StringDecoder } from 'node:string_decoder';
import { authoringContext, submitProgram } from '../../../packages/compiler/src/program.js';
// Proposal-only stdio service. No approvals, inference, sampling, elicitation or execution tools.
export async function serveProposals(repo) {
    const controller = new AbortController();
    const tools = [
        { name: 'rules_policy_context', description: 'Read accepted/working DML identities, proposal status and authoring instructions. No activation.', inputSchema: { type: 'object', properties: { revision: { type: 'string', pattern: '^[0-9a-f]{64}$' } }, additionalProperties: false }, annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false } },
        { name: 'rules_submit_proposal', description: 'Submit a DML candidate JSON string with source bindings and positive/negative/unknown fixtures. SDK validates; pending only. A trusted terminal must review it. This tool cannot approve or activate anything.', inputSchema: { type: 'object', properties: { candidate: { type: 'string', maxLength: 262144 } }, required: ['candidate'], additionalProperties: false }, annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false } },
    ];
    let initialized = false;
    const reply = (id, value, error = false) => { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, [error ? 'error' : 'result']: value }) + '\n'); };
    const stop = () => { controller.abort(); process.stdin.destroy(); };
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
    try {
        const decoder = new StringDecoder('utf8');
        let buffer = '';
        let queued = 0;
        let chain = Promise.resolve();
        for await (const chunk of process.stdin) {
            buffer += decoder.write(Buffer.from(chunk));
            if (Buffer.byteLength(buffer) > 524288)
                throw new Error('MCP input exceeds 512 KiB');
            for (;;) {
                const newline = buffer.indexOf('\n');
                if (newline < 0)
                    break;
                const line = buffer.slice(0, newline);
                buffer = buffer.slice(newline + 1);
                if (!line.trim())
                    continue;
                if (queued >= 4) {
                    reply(null, { code: -32000, message: 'Proposal service queue full' }, true);
                    continue;
                }
                queued++;
                chain = chain.then(async () => {
                    let id = null;
                    try {
                        const request = JSON.parse(line);
                        id = request.id;
                        if (request.jsonrpc !== '2.0' || typeof request.method !== 'string')
                            throw new Error('Invalid JSON-RPC request');
                        if (id === undefined)
                            return;
                        if (request.method === 'initialize') {
                            initialized = true;
                            reply(id, { protocolVersion: typeof request.params?.protocolVersion === 'string' && ['2024-11-05', '2025-03-26', '2025-06-18', '2025-11-25'].includes(request.params.protocolVersion) ? request.params.protocolVersion : '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'deepclause-rules-proposals', version: '0.1.0-alpha.1' } });
                            return;
                        }
                        if (!initialized)
                            throw new Error('Initialize first');
                        if (request.method === 'ping') {
                            reply(id, {});
                            return;
                        }
                        if (request.method === 'tools/list') {
                            reply(id, { tools });
                            return;
                        }
                        if (request.method !== 'tools/call') {
                            reply(id, { code: -32601, message: 'Method not found' }, true);
                            return;
                        }
                        const name = request.params?.name;
                        const args = request.params?.arguments;
                        try {
                            let result;
                            if (name === 'rules_policy_context') {
                                if (args && Object.keys(args).some(k => k !== 'revision'))
                                    throw new Error('Unknown context argument');
                                result = typeof args?.revision === 'string' ? repo.revision(args.revision) : authoringContext(repo);
                            }
                            else if (name === 'rules_submit_proposal') {
                                if (!args || Object.keys(args).some(k => k !== 'candidate') || typeof args.candidate !== 'string' || Buffer.byteLength(args.candidate) > 262144)
                                    throw new Error('Expected one bounded candidate JSON string');
                                const proposal = await submitProgram(repo, JSON.parse(args.candidate), undefined, controller.signal);
                                result = { id: proposal.id, status: proposal.status, revision: proposal.bundle.revision, activated: false, nextStep: `Review from a trusted terminal: dc-rules review ${proposal.id}` };
                            }
                            else
                                throw new Error('Unknown proposal tool');
                            const text = JSON.stringify(result);
                            if (Buffer.byteLength(text) > 262144)
                                throw new Error('Proposal response exceeds 256 KiB');
                            reply(id, { content: [{ type: 'text', text }] });
                        }
                        catch (e) {
                            reply(id, { isError: true, content: [{ type: 'text', text: (e instanceof Error ? e.message : 'Proposal tool failed').slice(0, 4000) }] });
                        }
                    }
                    catch (e) {
                        reply(id ?? null, { code: -32600, message: (e instanceof Error ? e.message : 'Invalid request').slice(0, 1000) }, true);
                    }
                    finally {
                        queued--;
                    }
                });
            }
        }
        await chain;
    }
    finally {
        controller.abort();
        process.off('SIGINT', stop);
        process.off('SIGTERM', stop);
    }
}
//# sourceMappingURL=mcp.js.map