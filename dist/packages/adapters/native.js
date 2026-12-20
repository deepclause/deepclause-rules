import { z } from 'zod';
import { uid } from '../contracts/src/index.js';
import { normalizeOperation } from '../checks/src/index.js';
import { inferIntent } from '../engine/src/index.js';
import { label, receiptNotice, cleanText } from './pi/src/presentation.js';
import { worktreeId } from '../state/src/index.js';
export const fixtureVersions = { codex: '0.179.0', claude: '2.1.353', pi: '1.10.0' };
const Native = z.object({ session_id: z.string().min(1).max(200), cwd: z.string().min(1).max(4096), hook_event_name: z.string().max(100), turn_id: z.string().max(200).optional(), prompt_id: z.string().max(200).optional(), tool_use_id: z.string().max(300).optional(), tool_name: z.string().max(200).optional(), tool_input: z.unknown().optional(), tool_response: z.unknown().optional(), prompt: z.string().max(128000).optional(), stop_hook_active: z.boolean().optional(), agent_id: z.string().max(200).optional(), parent_agent_id: z.string().max(200).optional() }).passthrough();
export function nativeEvent(root, store, host, version, raw, readTargets = false) {
    const n = Native.parse(raw);
    const name = n.hook_event_name;
    const phases = { SessionStart: 'start', UserPromptSubmit: 'request', PreToolUse: 'before', PostToolUse: 'after', PostToolUseFailure: 'after', Stop: 'finish', Interrupt: 'abort', StopFailure: 'abort', SessionEnd: 'abort' };
    const phase = phases[name];
    if (!phase)
        return;
    // Child outcomes never complete a parent's task or inherit its approval receipts.
    const session = n.session_id + (n.agent_id || n.parent_agent_id ? ':child:' + (n.agent_id ?? n.parent_agent_id) : '');
    const existing = store.current(session, host);
    const taskId = existing?.id ?? uid();
    const nativeTurn = n.turn_id ?? n.prompt_id;
    const turnId = nativeTurn ?? (phase === 'request' ? uid() : existing?.turnId ?? uid());
    let payload = {};
    if (phase === 'request')
        payload = { intent: inferIntent(n.prompt ?? '') };
    if (phase === 'before') {
        let input = n.tool_input;
        if (typeof input === 'string') {
            try {
                input = JSON.parse(input);
            }
            catch {
                input = { input };
            }
        }
        if (!input || typeof input !== 'object' || Array.isArray(input))
            input = {};
        if (n.tool_name === 'apply_patch' && typeof input.command === 'string')
            input = { ...input, patch: input.command };
        payload = { operation: normalizeOperation(root, n.tool_name ?? 'unknown', input, readTargets) };
    }
    if (phase === 'after') {
        const result = n.tool_response && typeof n.tool_response === 'object' ? n.tool_response : {};
        // No success inferred from prose, empty wrappers or an absent exit status.
        const code = typeof result.exit_code === 'number' && Number.isSafeInteger(result.exit_code) ? result.exit_code : null;
        payload = { failed: name === 'PostToolUseFailure' || code !== null && code !== 0, exitCode: code, cancelled: result.cancelled === true || result.interrupted === true };
    }
    if (phase === 'finish')
        payload = { cancelled: false, stopHookActive: n.stop_hook_active ?? false };
    const event = { schema: 1, host, hostVersion: version, worktreeId: worktreeId(root), sessionId: session, taskId, turnId, eventId: uid(), ...(n.tool_use_id ? { callId: n.tool_use_id } : {}), ...(n.agent_id ? { parentAgentId: n.agent_id } : {}), phase, payload };
    if (!nativeTurn && existing) {
        existing.coverage = [...new Set([...existing.coverage, 'Host omitted stable turn ID; automatic repair unavailable'])];
        store.saveTask(existing);
    }
    if (n.agent_id || n.parent_agent_id) {
        if (!existing && !['start', 'request'].includes(phase))
            return;
    }
    return event;
}
export function hostOutput(host, eventName, response) {
    const d = { ...response.decision, reason: label(response.decision.kind === 'deny' ? 'Blocked' : response.decision.kind === 'approval' ? 'Permission needed' : 'Note', response.decision.reason), ...(response.decision.nextStep ? { nextStep: response.decision.nextStep.slice(0, 8000) } : {}) };
    if (eventName === 'PreToolUse') {
        if (d.kind === 'deny' || d.kind === 'approval')
            return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: d.reason + (d.nextStep ? '\n' + d.nextStep : '') } };
        if (d.kind === 'advise' || d.kind === 'incomplete')
            return { hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: d.reason } };
        return {}; // Never return allow: passing a rule must not grant native permissions.
    }
    if (eventName === 'Stop' && d.kind === 'continue')
        return { decision: 'block', reason: d.reason + '\n' + (d.nextStep ?? '') };
    if (eventName === 'Stop' && response.receipt) {
        const notice = receiptNotice(response.receipt) ?? (d.kind === 'incomplete' || d.kind === 'advise' ? d.reason : undefined);
        return notice ? { systemMessage: notice } : {};
    }
    if (d.kind === 'advise' && ['SessionStart', 'UserPromptSubmit', 'PostToolUse'].includes(eventName))
        return { hookSpecificOutput: { hookEventName: eventName, additionalContext: d.reason } };
    return {};
}
export async function handleNative(engine, host, version, raw) {
    const n = Native.parse(raw);
    const name = n.hook_event_name;
    const event = nativeEvent(engine.root, engine.store, host, version, n, 'repository' in engine && engine.repository.active()?.candidate.language === 'dml');
    if (!event)
        return {};
    engine.store.set(`delivery:${host}:${name}`, { at: Date.now(), version });
    const supported = version === fixtureVersions[host];
    if (!supported) {
        engine.store.set(`degraded:${host}`, `Untested host ${version}; intervention disabled`);
        return { systemMessage: label('Not supported', `${host} ${version} has not been qualified; intervention is disabled.`) };
    }
    // Cancellation is journal-only and must fit the host's short interrupt deadline.
    if (event.phase === 'abort') {
        const task = engine.store.task(event.taskId);
        if (task) {
            task.aborted = true;
            engine.store.saveTask(task);
        }
        return {};
    }
    const program = 'repository' in engine ? engine.repository.active() : undefined;
    if (program?.validation.instructions?.length && program.candidate.mode !== 'observe')
        throw new Error('Confirmed behavior instructions currently require pi; this host has no qualified behavior bridge');
    const response = await engine.handle(event);
    return hostOutput(host, name, response);
}
export function degradedOutput(eventName, error, coveredGuard = false) {
    const reason = label('Could not check', error instanceof Error ? cleanText(error.message, 250) : 'Invalid host event');
    if (eventName === 'PreToolUse' && coveredGuard)
        return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason + '. This action stays blocked; your confirmed rules and native permissions are unchanged.' } };
    return { systemMessage: reason }; // No automatic restart on errors or cancellation.
}
//# sourceMappingURL=native.js.map