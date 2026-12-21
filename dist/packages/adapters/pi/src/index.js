import { VERSION } from '@earendil-works/pi-coding-agent';
import { uid } from '../../../contracts/src/index.js';
import { gitRoot, normalizeOperation, coversGuardBoundary } from '../../../checks/src/index.js';
import { Store, statePath, worktreeId } from '../../../state/src/index.js';
import { Engine, inferIntent } from '../../../engine/src/index.js';
import { fixtureVersions } from '../../native.js';
import { ProgramEngine } from '../../../engine/src/program.js';
import { registerAuthoring } from './authoring.js';
import { createPiHost } from './model.js';
import { label, cleanText, receiptNotice, safeCode } from './presentation.js';
import { captureSessionContext } from './session-context.js';
export default function rulesExtension(pi, dependencies = {}) {
    const authoring = typeof pi.registerTool === 'function' ? registerAuthoring(pi, { ...dependencies, resume: (args, ctx) => resumeTask(args, ctx) }) : undefined;
    let engine;
    let store;
    let taskId;
    let turnId = uid();
    let pendingIntent = 'unknown';
    let lastReceipt;
    let lastDecision;
    let lastAdvice;
    let pendingRequest = '';
    let generation = 0;
    let branchChanged = false;
    const controlCalls = new Set();
    const declinedPermissions = new Set();
    const close = () => { generation++; authoring?.close(); engine?.close(); engine = undefined; store?.close(); store = undefined; taskId = undefined; lastReceipt = undefined; lastDecision = undefined; lastAdvice = undefined; pendingRequest = ''; pendingIntent = 'unknown'; controlCalls.clear(); declinedPermissions.clear(); };
    const status = (ctx, text) => { if (ctx.hasUI)
        ctx.ui.setStatus('dc-rules', text.startsWith('[DeepClause]') ? text : label('Rules', text)); };
    const getEngine = (ctx) => {
        if (!ctx.isProjectTrusted())
            throw new Error('Project trust required');
        if (VERSION !== fixtureVersions.pi)
            throw new Error(`Untested pi ${VERSION}; expected ${fixtureVersions.pi}. Interventions disabled.`);
        const program = authoring?.get(ctx).active();
        if (program && !(engine instanceof ProgramEngine)) {
            engine?.close();
            store?.close();
            const root = gitRoot(ctx.cwd);
            store = dependencies.storeFactory?.(root) ?? new Store(statePath(root));
            engine = new ProgramEngine(root, store);
        }
        if (!engine) {
            if (dependencies.engineFactory) {
                engine = dependencies.engineFactory(ctx);
                store = engine.store;
            }
            else {
                const root = gitRoot(ctx.cwd);
                store?.close();
                store = dependencies.storeFactory?.(root) ?? new Store(statePath(root));
                store.activePolicy();
                engine = new Engine(root, store);
            }
        }
        if (engine instanceof ProgramEngine) {
            const started = generation;
            engine.setHost(createPiHost(pi, ctx, () => started === generation));
        }
        return engine;
    };
    const checking = (ctx) => !authoring || authoring.enabled(ctx);
    const event = (ctx, phase, payload, callId, id = taskId) => {
        const e = getEngine(ctx);
        if (!id)
            throw new Error('Rules task has not been initialized');
        return { schema: 1, host: 'pi', hostVersion: VERSION, worktreeId: worktreeId(e.root), sessionId: ctx.sessionManager.getSessionId(), taskId: id, turnId, eventId: uid(), ...(callId ? { callId } : {}), phase, payload };
    };
    const handle = (ctx, phase, payload, callId, id = taskId, current = {}, preview) => {
        const e = getEngine(ctx), ev = event(ctx, phase, payload, callId, id);
        if (!(e instanceof ProgramEngine))
            return e.handle(ev, ctx.signal);
        const access = e.repository.active()?.candidate.contextAccess, started = generation, capturedTurn = turnId;
        const sessionContext = access ? captureSessionContext(ctx, access, { phase, current, preview }) : undefined;
        const base = access && preview ? captureSessionContext(ctx, access, { phase, current }).contextVersion : sessionContext?.contextVersion;
        return e.handle(ev, ctx.signal, {
            context: JSON.stringify({ request: pendingRequest, ...(typeof current.tool === 'string' ? { tool: current.tool, arguments: current.arguments } : {}) }),
            ...(sessionContext ? { sessionContext, isCurrent: () => started === generation && capturedTurn === turnId && captureSessionContext(ctx, access, { phase, current }).contextVersion === base && (!preview || captureSessionContext(ctx, access, { phase, current, preview }).contextVersion === sessionContext.contextVersion) } : {}),
        });
    };
    const begin = async (ctx) => {
        const e = getEngine(ctx);
        const current = !taskId && !branchChanged ? e.store.current(ctx.sessionManager.getSessionId(), 'pi') : undefined;
        const id = taskId ?? current?.id ?? uid();
        const started = generation;
        const response = await handle(ctx, 'request', { intent: pendingIntent }, undefined, id);
        if (started !== generation)
            throw new Error('Rules session changed during initialization');
        taskId = id;
        e.store.set('degraded:pi', null); // Publish identity only after the durable request succeeded.
        pi.appendEntry('dc-rules-task', { taskId, turnId });
        if (['advise', 'incomplete'].includes(response.decision.kind)) {
            lastAdvice = label('Note', response.decision.reason);
            pi.sendMessage({ customType: 'dc-rules-guidance', content: lastAdvice, display: false }, { triggerTurn: false });
        }
    };
    const ensureTurn = async (ctx) => {
        const e = getEngine(ctx);
        const task = taskId ? e.store.task(taskId) : undefined;
        if (!task || task.turnId !== turnId)
            await begin(ctx);
        else if (task.sessionId !== ctx.sessionManager.getSessionId() || task.host !== 'pi')
            throw new Error('Rules task requires explicit resume');
    };
    pi.on('session_start', (ev, ctx) => {
        close();
        branchChanged = ['fork', 'new'].includes(ev.reason);
        // Restore only an entry on this active branch in the same persistent session.
        if (!['fork', 'new'].includes(ev.reason)) {
            const entry = [...ctx.sessionManager.getBranch()].reverse().find(x => x.type === 'custom' && x.customType === 'dc-rules-task');
            if (entry?.type === 'custom') {
                const data = entry.data;
                try {
                    const t = getEngine(ctx).store.task(data.taskId ?? '');
                    if (t?.sessionId === ctx.sessionManager.getSessionId()) {
                        taskId = t.id;
                        turnId = t.turnId;
                    }
                }
                catch {
                    status(ctx, 'Rules unavailable · run dc-rules doctor');
                }
            }
        }
        try {
            authoring?.start(ctx);
        }
        catch (error) {
            status(ctx, 'Rules unavailable');
            if (ctx.hasUI)
                ctx.ui.notify(label('Could not start', cleanText(String(error), 200)), 'warning');
        }
    });
    pi.on('input', (ev, ctx) => {
        authoring?.input(ev, ctx);
        if (ev.source === 'extension')
            return;
        lastReceipt = undefined;
        lastDecision = undefined;
        lastAdvice = undefined;
        turnId = uid();
        pendingIntent = inferIntent(ev.text);
        pendingRequest = ev.text.slice(0, 8000);
        declinedPermissions.clear();
    });
    pi.on('before_agent_start', async (ev, ctx) => {
        if (ev.messageType !== 'user') {
            try {
                const behavior = authoring?.behavior(ctx);
                if (behavior)
                    return { message: { customType: 'dc-rules-guidance', content: behavior, display: false } };
            }
            catch (error) {
                status(ctx, 'Rules unavailable');
                if (ctx.hasUI)
                    ctx.ui.notify(label('Could not load behavior', cleanText(String(error), 200)), 'warning');
            }
            return;
        }
        const started = generation;
        let teaching = '';
        try {
            teaching = authoring?.context(ctx) ?? '';
            if (authoring && (!checking(ctx) || (!authoring.get(ctx).active() && !authoring.get(ctx).store.get('policy')))) {
                status(ctx, checking(ctx) ? 'Rules · no accepted policy yet' : 'Rules paused');
                return { message: { customType: 'dc-rules-authoring', content: teaching, display: false } };
            }
            // Full DML starts at an active boundary with pi's cancellation signal.
            if (authoring?.get(ctx).active()?.candidate.language !== 'dml')
                await begin(ctx);
            const currentEngine = getEngine(ctx);
            const policy = currentEngine instanceof ProgramEngine ? undefined : currentEngine.store.activePolicy();
            const guidance = policy?.rules.filter(r => r.mode !== 'observe' && r.template === 'guidance.v1' && r.paths.includes('**')).map(r => r.template === 'guidance.v1' ? `${r.id}: ${r.guidance}` : '').join('\n') ?? '';
            if (guidance || teaching)
                return { message: { customType: 'dc-rules-guidance', content: [guidance, teaching].filter(Boolean).join('\n\n'), display: false } };
        }
        catch (error) {
            if (started !== generation)
                return;
            if (teaching && !store?.get('policy') && !authoring?.get(ctx).active()) {
                status(ctx, 'Rules · no accepted policy yet');
                return { message: { customType: 'dc-rules-authoring', content: teaching, display: false } };
            }
            engine?.store.set('degraded:pi', String(error));
            status(ctx, 'Rules degraded');
            if (ctx.hasUI)
                ctx.ui.notify(label('Could not start', cleanText(String(error), 200)), 'warning');
        }
    });
    pi.on('tool_call', async (ev, ctx) => {
        const boundary = generation;
        if (['rules_policy_context', 'rules_submit_proposal'].includes(ev.toolName))
            return;
        try {
            const control = authoring?.protection(ev, ctx);
            if (control) {
                controlCalls.add(ev.toolCallId);
                if ('block' in control)
                    return control;
                return;
            }
            if (!checking(ctx) || (authoring && !authoring.get(ctx).active() && !authoring.get(ctx).store.get('policy')))
                return;
            const e = getEngine(ctx);
            await ensureTurn(ctx);
            const operation = normalizeOperation(e.root, ev.toolName, ev.input, e instanceof ProgramEngine && e.repository.active()?.candidate.language === 'dml');
            const current = { tool: ev.toolName, toolCallId: ev.toolCallId, arguments: ev.input };
            const response = await handle(ctx, 'before', { operation }, ev.toolCallId, taskId, current);
            if (boundary !== generation)
                return { block: true, reason: label('Cancelled', 'The session changed; this action was not authorized.') };
            if (response.decision.kind === 'approval' && e instanceof ProgramEngine && ctx.hasUI && ctx.mode === 'tui') {
                const id = response.decision.nextStep?.split(' ').at(-1);
                const started = generation;
                if (id && declinedPermissions.has(id))
                    return { block: true, reason: label('Permission not granted', response.decision.reason) };
                const action = operation.paths.length ? `${operation.tool} · ${operation.paths.slice(0, 3).map(p => JSON.stringify(p)).join(', ')}${operation.paths.length > 3 ? ` (+${operation.paths.length - 3} more)` : ''}` : `${operation.tool} · ${operation.argv.map(a => JSON.stringify(a)).join(' ')}`;
                let choice;
                do {
                    choice = await ctx.ui.select(label('Permission needed', response.decision.reason) + '\nAction: ' + cleanText(action, 500) + '\nView action shows the proposed input. Native permissions still apply.', ['Allow once', 'Keep blocked', 'View action'], { signal: ctx.signal, blockedKind: 'permission' });
                    ctx.signal?.throwIfAborted();
                    if (started !== generation)
                        return { block: true, reason: label('Cancelled', 'The session changed. No permission was granted.') };
                    if (choice === 'View action')
                        ctx.ui.notify('[DeepClause] Proposed action\nTool: ' + cleanText(operation.tool, 200) + '\n' + safeCode(JSON.stringify(ev.input, null, 2)) + '\nThis view is not permission. Keep blocked if the complete action cannot be reviewed.', 'info');
                } while (choice === 'View action');
                if (choice === 'Allow once' && id && taskId) {
                    const access = e.repository.active()?.candidate.contextAccess;
                    const contextVersion = access ? captureSessionContext(ctx, access, { phase: 'before', current }).contextVersion : undefined;
                    e.authorizeOnce(id, taskId, ev.toolCallId, normalizeOperation(e.root, ev.toolName, ev.input, e.repository.active()?.candidate.language === 'dml'), ctx.sessionManager.getSessionId(), turnId, contextVersion);
                    return;
                }
                if (id)
                    declinedPermissions.add(id);
            }
            if (['deny', 'approval'].includes(response.decision.kind))
                return { block: true, reason: label(response.decision.kind === 'deny' ? 'Blocked' : 'Permission needed', response.decision.reason) };
            if (['advise', 'incomplete'].includes(response.decision.kind)) {
                lastAdvice = label(response.decision.kind === 'incomplete' ? 'Could not assess' : 'Note', response.decision.reason);
                pi.sendMessage({ customType: 'dc-rules-guidance', content: lastAdvice, display: false }, { triggerTurn: false });
            }
            // Returning undefined preserves every other extension's decisions and tool arguments.
        }
        catch (error) {
            if (boundary !== generation)
                return { block: true, reason: label('Cancelled', 'The session changed; this action was not authorized.') };
            engine?.store.set('degraded:pi', String(error));
            status(ctx, 'Rules degraded');
            // Missing/untested integrations never claim Guard coverage. A configured, supported
            // integration failing evaluation blocks this request, not the whole session.
            const guarded = engine instanceof ProgramEngine ? engine.repository.active()?.candidate.mode === 'guard' && (engine.repository.active()?.candidate.language === 'dml' || normalizeOperation(engine.root, ev.toolName, ev.input).kind !== 'read') : engine && coversGuardBoundary(engine.store.activePolicy(), 'pi', normalizeOperation(engine.root, ev.toolName, ev.input));
            if (guarded)
                return { block: true, reason: label('Could not check', `${cleanText(String(error).replace(/^Error: /, ''), 200)}. This action remains blocked; your confirmed rules are unchanged.`) };
        }
    });
    pi.on('tool_result', async (ev, ctx) => {
        const started = generation;
        if (controlCalls.delete(ev.toolCallId) || !engine || !taskId || ['rules_policy_context', 'rules_submit_proposal'].includes(ev.toolName))
            return;
        try {
            if (!checking(ctx))
                return;
            const result = ev.structuredContent;
            const code = typeof result?.exit_code === 'number' && Number.isSafeInteger(result.exit_code) ? result.exit_code : null;
            const response = await handle(ctx, 'after', { failed: ev.isError, exitCode: code, cancelled: ctx.signal?.aborted ?? false }, ev.toolCallId, taskId, { tool: ev.toolName, toolCallId: ev.toolCallId, arguments: ev.input, result: { content: ev.content, isError: ev.isError } });
            if (started === generation && ['advise', 'incomplete'].includes(response.decision.kind)) {
                lastAdvice = label('Note', response.decision.reason);
                pi.sendMessage({ customType: 'dc-rules-guidance', content: lastAdvice, display: false }, { triggerTurn: false });
            }
        }
        catch (error) {
            if (started !== generation)
                return;
            status(ctx, 'Rules: result unknown');
            engine?.store.set('degraded:pi', String(error));
        }
        // Never replace host results or erase another extension's denial/errors.
    });
    pi.on('agent_before_settle', async (ev, ctx) => {
        const started = generation;
        if (!engine)
            return;
        try {
            if (!checking(ctx)) {
                lastReceipt = undefined;
                return;
            }
            await ensureTurn(ctx);
            const result = await handle(ctx, 'finish', { cancelled: ctx.signal?.aborted ?? false, stopHookActive: false }, undefined, taskId, {}, ev.context);
            if (started !== generation)
                return;
            lastReceipt = result.receipt;
            lastDecision = result.decision;
            if (result.decision.kind === 'continue')
                return { entries: [...ev.entries, { type: 'custom_message', customType: 'dc-rules-repair', content: label('Follow-up', result.decision.reason + (result.decision.nextStep ? '\n' + result.decision.nextStep : '')), display: false }], continue: true };
        }
        catch (error) {
            if (started !== generation)
                return;
            lastReceipt = undefined;
            status(ctx, 'Rules: completion unavailable');
            engine?.store.set('degraded:pi', String(error));
        }
    });
    pi.on('agent_settled', async (ev, ctx) => {
        if (ev.aborted && engine && taskId) {
            const task = engine.store.task(taskId);
            if (task) {
                task.aborted = true;
                engine.store.saveTask(task);
            }
            status(ctx, 'Rules: incomplete · cancelled');
            return;
        }
        if (lastReceipt) {
            const notice = receiptNotice(lastReceipt) ?? (lastDecision && ['advise', 'incomplete'].includes(lastDecision.kind) ? label('Needs attention', lastDecision.reason) : lastAdvice);
            status(ctx, notice ?? 'Active');
            if (notice)
                pi.sendMessage({ customType: 'dc-rules-notice', content: notice, display: true }, { triggerTurn: false });
            // Quiet normal turns; technical receipts stay internal, never a chat dump.
        }
    });
    pi.on('session_tree', (_ev, ctx) => { close(); branchChanged = true; status(ctx, 'Rules: branch changed · explicit resume available'); });
    pi.on('session_shutdown', () => close());
    const resumeTask = async (args, ctx) => {
        const e = getEngine(ctx);
        const id = args.trim() || e.store.current(ctx.sessionManager.getSessionId(), 'pi')?.id || e.store.tasks()[0]?.id;
        if (!id) {
            ctx.ui.notify(label('Resume', 'No previous work to resume.'), 'info');
            return;
        }
        const task = e.resume(id, ctx.sessionManager.getSessionId(), 'pi');
        taskId = task.id;
        turnId = task.turnId;
        pi.appendEntry('dc-rules-task', { taskId, turnId });
        ctx.ui.notify(label('Resumed', 'Previous work restored. Old one-use permissions were not carried over.'), 'info');
    };
}
//# sourceMappingURL=index.js.map