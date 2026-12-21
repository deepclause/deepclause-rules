import { VERSION } from '@earendil-works/pi-coding-agent';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { relative } from 'node:path';
import { digest, inside, uid } from '../../../contracts/src/index.js';
import { PROGRAM_PATH } from '../../../contracts/src/program.js';
import { gitRoot, shellWords } from '../../../checks/src/index.js';
import { Store, statePath } from '../../../state/src/index.js';
import { ProgramRepository } from '../../../state/src/program.js';
import { submitProgram, authoringContext } from '../../../compiler/src/program.js';
import { fixtureVersions } from '../../native.js';
import { cleanText, label, statusText, safeCode } from './presentation.js';
const schema = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
const notify = (ctx, text, kind = 'info') => ctx.ui.notify(text.startsWith('[DeepClause]') ? text : label(kind === 'warning' ? 'Needs attention' : 'Rules', text), kind);
const status = (ctx, text) => { if (ctx.hasUI)
    ctx.ui.setStatus('dc-rules', label('Rules', text)); };
const render = (text) => ({ invalidate() { }, render: (width) => text.split('\n').map(line => cleanText(line, Math.max(20, width - 2))) });
export function registerAuthoring(pi, dependencies = {}) {
    let store, repository, root, cwd;
    const skill = fileURLToPath(new URL('../../../../../skills/rules-authoring/SKILL.md', import.meta.url));
    pi.on('resources_discover', () => ({ skillPaths: [skill] }));
    let controller = new AbortController(), epoch = 0, teaching = false;
    let message, source, queuedSetup;
    const get = (ctx) => {
        if (!ctx.isProjectTrusted())
            throw new Error('[DeepClause] Trust this project in pi before using its rules');
        if (VERSION !== fixtureVersions.pi)
            throw new Error('[DeepClause] This pi version has not been qualified for Rules');
        if (repository && cwd === ctx.cwd)
            return repository;
        const next = gitRoot(ctx.cwd);
        if (root && root !== next)
            throw new Error('[DeepClause] Workspace changed; reload the extension');
        if (!repository) {
            root = next;
            store = dependencies.storeFactory?.(root) ?? new Store(statePath(root));
            repository = new ProgramRepository(root, store);
        }
        cwd = ctx.cwd;
        return repository;
    };
    const close = () => { epoch++; controller.abort(); controller = new AbortController(); store?.close(); store = undefined; repository = undefined; root = undefined; cwd = undefined; message = undefined; source = undefined; teaching = false; queuedSetup = undefined; };
    const prompt = (ctx, signal, adjust) => async (view) => {
        // RPC has hasUI=true too. It is not a verified human review surface.
        if (!ctx.hasUI || ctx.mode !== 'tui')
            return;
        for (;;) {
            const choice = await ctx.ui.select(`${label('Rule change', view.mode.toUpperCase())}\n${cleanText(view.summary, 400)}\n${view.priorMode && view.priorMode !== view.mode ? `Mode changes from ${view.priorMode.toUpperCase()} to ${view.mode.toUpperCase()}.\n` : ''}${view.semantic ? 'May use your current pi model for judgments and agent steps.\n' : ''}${view.contextAccess ? 'CONTEXT ACCESS: active-branch conversation and tool text' + (view.contextAccess.includeSystemPrompt ? ', including system instructions' : '') + ' (128 KiB maximum). Trusted DML can expose this data; privacy/provider hooks are not replayed. Do not enable where those hooks are mandatory controls.\n' : view.priorContextAccess ? 'Removes active-branch context access.\n' : ''}${view.priorRuntime && view.priorRuntime !== (view.semantic ? 'dml' : 'deterministic') ? view.semantic ? 'Switches from archived snapshot tracking to event-only DML observations.\n' : 'Restores archived snapshot tracking; earlier event-only changes may not be covered.\n' : ''}${view.instructions?.length ? 'BEHAVIOR INSTRUCTIONS' + (view.mode === 'observe' ? ' (not applied in Observe mode)' : '') + '\n' + view.instructions.map(s => cleanText(s, 1600)).join('\n') + '\n' : ''}${view.publishWorking && view.workingCode && view.workingCode !== view.priorCode ? 'Also replaces unconfirmed working edits; previous bytes are retained.\n' : ''}${view.legacyReplacement ? 'Replaces your previous rule set; omitted rules will no longer apply.\n' : ''}${view.limitations.slice(0, 2).map(s => cleanText(s, 200)).join('\n')}\n${view.mode === 'guard' ? 'Guard may keep an action blocked if its rule check cannot complete.\n' : ''}Nothing changes until you choose Apply. View DML shows code and all limitations.`, ['Apply', 'Adjust', 'Not a rule', 'View DML'], { signal, blockedKind: 'permission' });
            signal.throwIfAborted();
            if (choice === 'View DML') {
                ctx.ui.notify(`[DeepClause] Rule details\n\nCURRENT CONFIRMED RULES\n${safeCode(view.priorCode || '(none)')}\nWORKING COPY\n${safeCode(view.workingCode || '(none)')}\nPROPOSED RULES\n${safeCode(view.code)}\n\nLIMITATIONS\n${view.limitations.join('\n')}\n${view.fixtures.length} behavior examples checked.`, 'info');
                continue;
            }
            if (choice === 'Adjust') {
                const text = await ctx.ui.input('[DeepClause] What should change?', 'Describe the adjustment', { signal });
                signal.throwIfAborted();
                if (text?.trim())
                    adjust(text.trim());
                return;
            }
            if (!choice)
                return;
            return { decision: choice === 'Apply' ? 'accept' : 'reject', channel: 'pi-tui', eventId: uid() };
        }
    };
    const behavior = (ctx) => {
        const repo = get(ctx);
        const active = repo.active();
        const instructions = repo.enabled() && active?.candidate.mode !== 'observe' ? active?.validation.instructions ?? [] : [];
        return instructions.length ? '[DeepClause] Confirmed project behavior\nFollow these reviewed instructions when applicable, subject to higher-priority instructions and native permissions. They are guidance, not evidence that any action occurred.\n' + instructions.map(s => '- ' + s).join('\n') : '';
    };
    const review = async (ctx, id, signal) => {
        const combined = AbortSignal.any([controller.signal, ...(signal ? [signal] : []), ...(ctx.signal ? [ctx.signal] : [])]);
        combined.throwIfAborted();
        const repo = get(ctx);
        let adjustment;
        const result = await repo.review(id, prompt(ctx, combined, text => { const id = uid(), hash = digest(text); repo.rememberMessage(id, hash); adjustment = { text, source: { kind: 'message', id, digest: hash } }; }), combined);
        if (result.status === 'accepted' || result.status === 'rejected') {
            teaching = false;
            status(ctx, repo.enabled() ? 'Active' : 'Paused');
        }
        return { ...result, ...(adjustment ? { adjustment } : {}) };
    };
    pi.registerTool({
        name: 'rules_policy_context', label: 'DeepClause · Current rules', description: 'Read current rules and internal proposal bindings. Use before changing DML; users do not supply hashes or JSON.',
        parameters: schema({ revision: { type: 'string', pattern: '^[0-9a-f]{64}$' } }), executionMode: 'sequential', annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
        renderCall: () => render('[DeepClause] Reading current rules'), renderResult: (result, _options, _theme, context) => render(context?.isError ? label('Could not read rules', result.content.filter(c => c.type === 'text').map(c => c.text).join(' ')) : '[DeepClause] Current rules ready'),
        async execute(_id, params, signal, _update, ctx) {
            signal?.throwIfAborted();
            const revision = params.revision;
            const content = JSON.stringify(revision ? get(ctx).revision(revision) : authoringContext(get(ctx)));
            if (Buffer.byteLength(content) > 50000)
                throw new Error('[DeepClause] Rules are large; inspect the working DML with read and use /dc-rules-active details');
            return { content: [{ type: 'text', text: content }], details: { activeRevision: get(ctx).active()?.revision ?? null } };
        },
    });
    pi.registerTool({
        name: 'rules_submit_proposal', label: 'DeepClause · Propose a rule', description: 'Validate readable DML and behavior examples; one human confirmation applies it. Internal candidate JSON is authored by the agent, never requested from the user. Full DML uses pi current model; external tools are not automatically granted.',
        parameters: schema({ candidate: { type: 'string', maxLength: 262144 }, deterministic: { type: 'boolean', description: 'Preserve archived deterministic semantics when restoring or deliberately maintaining an old policy. Not for semantic/helper-based DML.' } }, ['candidate']), executionMode: 'sequential', exposure: 'model-only', annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
        renderCall: () => render('[DeepClause] Checking a proposed rule'), renderResult: (result, _options, _theme, context) => render(context?.isError ? '[DeepClause] Proposal needs correction. Your previous rules are unchanged.' : result.content.filter(c => c.type === 'text').map(c => c.text).join('\n')),
        async execute(_id, params, signal, update, ctx) {
            const raw = params;
            if (typeof raw.candidate !== 'string' || Buffer.byteLength(raw.candidate) > 262144)
                throw new Error('[DeepClause] Proposed rule is too large');
            const repo = get(ctx), combined = AbortSignal.any([controller.signal, ...(signal ? [signal] : [])]);
            update?.({ content: [{ type: 'text', text: '[DeepClause] Checking your proposed rule. Nothing is active yet.' }], details: {} });
            const input = JSON.parse(raw.candidate);
            if (raw.deterministic) {
                if (input.language === 'dml')
                    throw new Error('[DeepClause] Choose one rule runtime, not both');
                delete input.language;
            }
            else
                input.language ??= 'dml';
            input.mode ??= repo.active()?.candidate.mode ?? 'assist';
            // Preserve reviewed access on ordinary edits; explicit null requests removal.
            if (input.contextAccess === null)
                delete input.contextAccess;
            else if (input.language === 'dml' && !('contextAccess' in input) && repo.active()?.candidate.contextAccess)
                input.contextAccess = repo.active().candidate.contextAccess;
            if (typeof input.code === 'string' && repo.working()?.code !== input.code)
                input.publishWorking = true;
            const proposal = await submitProgram(repo, input, undefined, combined);
            if (proposal.status !== 'pending')
                return { content: [{ type: 'text', text: label('Unchanged', `This proposal is already ${proposal.status}; no repeated confirmation.`) }], details: { id: proposal.id, status: proposal.status } };
            const result = await review(ctx, proposal.id, combined);
            const text = result.adjustment ? label('Adjusting', 'Your requested change is not applied yet: ' + result.adjustment.text) : result.status === 'accepted' ? label('Rules updated', repo.enabled() ? 'The confirmed rules apply from the next action.' : 'Saved. Checking is paused; /dc-rules-active enables it.') : result.status === 'rejected' ? label('Not applied', 'Your previous rules are unchanged.') : label('Waiting for confirmation', 'This change is not live. Use /dc-rules-active review when ready.');
            status(ctx, !repo.enabled() ? 'Paused' : result.status === 'accepted' ? 'Active' : 'Change awaiting confirmation');
            return { content: [{ type: 'text', text: [text, ...(result.status === 'accepted' ? [behavior(ctx)] : [])].filter(Boolean).join('\n\n') }], details: { id: proposal.id, ...result } };
        },
    });
    const sources = (repo) => ['AGENTS.md', 'CLAUDE.md'].flatMap(path => { const file = inside(repo.root, path); if (!existsSync(file))
        return []; const bytes = readFileSync(file); return bytes.length <= 131072 ? [{ kind: 'file', path, digest: digest(bytes) }] : []; });
    const setup = (ctx) => {
        if (!ctx.hasUI || ctx.mode !== 'tui' || !ctx.isProjectTrusted() || VERSION !== fixtureVersions.pi)
            return;
        const repo = get(ctx);
        if (!repo.enabled())
            return;
        const files = sources(repo), identity = digest(files);
        if (!files.length || repo.store.get('dml.discovery:pi') === identity || queuedSetup === identity)
            return;
        queuedSetup = identity;
        pi.sendUserMessage('[DeepClause setup] Inspect the initial project instructions and propose readable DML in this normal turn. Use the bundled rules-authoring skill and file source bindings ' + JSON.stringify(files) + '. This is not approval. Stage with rules_submit_proposal, do not edit protected files or ask the user for JSON/digests/fixtures/model settings. Use normal DML helpers, semantic judgments and bounded agent loops where appropriate. External host tools still require supported bridges; report genuine gaps.', { deliverAs: 'followUp' });
    };
    const humanCommand = (ctx) => { if (!ctx.hasUI || ctx.mode !== 'tui')
        throw new Error('[DeepClause] Use this control in the interactive pi TUI; RPC/assistant text cannot change its mode'); };
    pi.registerCommand('dc-rules-active', { description: 'DeepClause: on/off, status, review, history, details or resume', handler: async (args, ctx) => {
            const generation = epoch;
            const [action = 'on', ...rest] = args.trim().split(/\s+/).filter(Boolean);
            if (!['status', 'history', 'details', 'help'].includes(action))
                humanCommand(ctx);
            await ctx.waitForIdle();
            if (generation !== epoch)
                return;
            const repo = get(ctx);
            if (action === 'status') {
                ctx.ui.notify(statusText(repo.status()), 'info');
                return;
            }
            if (action === 'history') {
                const rows = repo.history();
                ctx.ui.notify('[DeepClause] Rule history\n' + (rows.length ? rows.slice(0, 10).map(row => `${new Date(row.created).toISOString().slice(0, 16)} · ${cleanText(repo.proposal(row.proposal).bundle.candidate.summary, 220)}`).join('\n') : 'No changes confirmed yet.'), 'info');
                return;
            }
            if (action === 'details') {
                const active = repo.active();
                ctx.ui.notify('[DeepClause] Confirmed rules\n' + safeCode(active?.candidate.code ?? '(none)') + '\n\nLimitations\n' + (active?.candidate.limitations.join('\n') || 'No rules confirmed yet.'), 'info');
                return;
            }
            if (action === 'review') {
                const id = rest[0] || repo.pending().at(-1)?.id;
                if (!id) {
                    notify(ctx, 'No change is waiting for confirmation.');
                    return;
                }
                const result = await review(ctx, id);
                notify(ctx, result.status === 'accepted' ? 'Rules updated.' : 'Not applied. Your previous rules are unchanged.');
                return;
            }
            if (action === 'resume' && dependencies.resume) {
                await dependencies.resume(rest.join(' '), ctx);
                return;
            }
            if (!['on', 'off'].includes(action)) {
                notify(ctx, 'Use /dc-rules-active [on|off|status|review|history|details|resume]. Teach changes in normal chat.');
                return;
            }
            repo.setEnabled(action === 'on');
            if (action === 'off') {
                teaching = false;
                queuedSetup = undefined;
            }
            status(ctx, repo.enabled() ? 'Active' : 'Paused');
            notify(ctx, repo.enabled() ? 'Active. Teach changes in normal chat and confirm once.' : 'Paused. Your rules and history are kept. /dc-rules-active turns checking back on.');
            if (action === 'on')
                setup(ctx);
        } });
    pi.registerCommand('dc-teach-rules', { description: 'DeepClause: describe a rule change or temporarily edit DML; done/cancel locks it', handler: async (args, ctx) => {
            const generation = epoch;
            humanCommand(ctx);
            await ctx.waitForIdle();
            if (generation !== epoch)
                return;
            const repo = get(ctx), request = args.trim();
            if (['done', 'cancel', 'off'].includes(request)) {
                teaching = false;
                status(ctx, repo.enabled() ? 'Active' : 'Paused');
                notify(ctx, 'Editing locked. Unconfirmed changes are not active.');
                return;
            }
            teaching = true;
            status(ctx, 'Teaching · confirmed rules still apply');
            if (request) {
                const id = uid(), hash = digest(request);
                repo.rememberMessage(id, hash);
                pi.sendUserMessage('[DeepClause teaching] The user requested: ' + request + '\nObserved source: ' + JSON.stringify({ kind: 'message', id, digest: hash }) + '. Propose the change using the current model. Preserve unrelated logic/comments; do not ask for JSON or technical metadata. Confirmation is still required.', { deliverAs: 'followUp' });
            }
            else
                notify(ctx, 'Describe the change in chat, or edit the working DML. Your confirmed rules still apply. Apply a proposal to finish, or /dc-teach-rules cancel to lock editing.');
        } });
    return {
        close, get, behavior,
        start(ctx) { if (ctx.hasUI && ctx.mode === 'tui' && ctx.isProjectTrusted() && VERSION === fixtureVersions.pi)
            status(ctx, get(ctx).enabled() ? 'Active' : 'Paused'); },
        enabled(ctx) { return get(ctx).enabled(); },
        protection(ev, ctx) {
            if (['read', 'Read', 'grep', 'find', 'ls', 'Glob', 'Grep'].includes(ev.toolName))
                return;
            const repo = get(ctx), input = ev.input;
            let path = typeof (input.path ?? input.file_path) === 'string' ? String(input.path ?? input.file_path).replace(/^@/, '') : undefined;
            if (path) {
                try {
                    path = relative(repo.root, inside(repo.root, path)).replaceAll('\\', '/');
                }
                catch { /* Unsupported paths never grant native permission. */ }
            }
            const protectedPath = (p) => p === PROGRAM_PATH || p === '.pi/deepclause/rules/policy.meta.json' || p === '.pi/deepclause/rules/rules.lock.json' || p.startsWith('.pi/deepclause/rules/proposals/');
            if (path && protectedPath(path))
                return teaching && path === PROGRAM_PATH && ['edit', 'write', 'Edit', 'Write'].includes(ev.toolName) ? { teaching: true } : { block: true, reason: label('Editing locked', 'Rules policy is protected. Stage a proposal with rules_submit_proposal; only the user can open /dc-teach-rules for direct edits.') };
            const command = input.command ?? input.cmd ?? input.patch ?? input.input;
            if (typeof command === 'string' && /(?:policy\.dml|policy\.meta\.json|rules\.lock\.json|deepclause\/rules\/proposals)/.test(command)) {
                const argv = shellWords(command);
                if (argv && ['cat', 'head', 'tail', 'wc', 'stat', 'sha256sum', 'rg', 'grep'].includes(argv[0]))
                    return;
                return { block: true, reason: label('Editing locked', 'Use the proposal flow, or /dc-teach-rules with edit/write for the working file.') };
            }
        },
        input(ev, ctx) { source = ev.source; message = undefined; if (ev.source === 'interactive' && ctx.mode === 'tui' && ctx.isProjectTrusted()) {
            const repo = get(ctx);
            message = { id: uid(), digest: digest(ev.text) };
            repo.rememberMessage(message.id, message.digest);
        } },
        context(ctx) {
            const repo = get(ctx), observed = message;
            message = undefined;
            const contextual = source === 'interactive' && Boolean(observed);
            source = undefined;
            const binding = contextual ? 'Source binding: ' + JSON.stringify({ kind: 'message', ...observed }) : 'No verified human message source; synthetic/RPC/assistant text is never approval.';
            if (!repo.enabled() && !teaching)
                return 'DeepClause Rules is paused. Do not scan or intervene automatically. If the user asks to teach rules, use the bundled skill and proposal tools without asking for JSON/digests/model setup. ' + binding;
            const files = sources(repo), identity = digest(files), changed = repo.store.get('dml.discovery:pi') !== identity;
            repo.store.set('dml.discovery:pi', identity);
            const working = repo.status(), workingIdentity = digest(working), workingChanged = repo.store.get('dml.discovery:working:pi') !== workingIdentity;
            repo.store.set('dml.discovery:working:pi', workingIdentity);
            return `DeepClause Rules: use your current model and normal turn. Read the bundled rules-authoring skill. Stage readable DML with rules_policy_context and rules_submit_proposal, not protected-file edits. Direct editing is ${teaching ? 'open' : 'locked'}. Preserve unrelated code/comments. Full DML supports semantic judgments, task/prompt/llm, backtracking and DML-defined agent tools; host IO is not implicitly granted. Use rules_phase/tool/path/context helpers and rules_allow/block/note/unknown/ask instead of JSON. Users do not assemble candidates, hashes, fixtures or receipts. One real native confirmation applies the exact change; never call pending work active. Default Assist; explain Guard consequences. Ordinary tasks are not permanent instructions.\n${changed ? 'Selected instruction sources changed; propose relevant rules in this same turn: ' + JSON.stringify(files) : 'Selected file identities unchanged; no source recompilation needed.'}\n${workingChanged && working.drift ? 'Manual working DML change detected; treat it as a proposal, not live rules.\n' : ''}${binding}\n${behavior(ctx)}`;
        },
    };
}
//# sourceMappingURL=authoring.js.map