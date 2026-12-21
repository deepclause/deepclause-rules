import { digest } from '../../../contracts/src/index.js';
import { SESSION_CONTEXT_MAX_BYTES, SessionContextSnapshot, unavailableSessionContext } from '../../../contracts/src/session-context.js';
// Public projection APIs only. No session-file reads, mutation, provider state or extra inference.
export function captureSessionContext(ctx, access, capture) {
    if (!access)
        return unavailableSessionContext(undefined, capture.phase);
    try {
        const omissions = new Set();
        let bytes = 0;
        const bounded = (value) => {
            const text = JSON.stringify(value);
            bytes += Buffer.byteLength(text);
            if (bytes > SESSION_CONTEXT_MAX_BYTES)
                throw Error('budget');
            return JSON.parse(text);
        };
        const content = (value) => {
            if (typeof value === 'string')
                return [bounded({ type: 'text', text: value })];
            if (!Array.isArray(value)) {
                omissions.add('Unsupported message content omitted');
                return [];
            }
            return value.flatMap((raw) => {
                if (raw.type === 'text' && typeof raw.text === 'string')
                    return [bounded({ type: 'text', text: raw.text })];
                if (raw.type === 'toolCall' && typeof raw.id === 'string' && typeof raw.name === 'string')
                    return [bounded({ type: 'toolCall', id: raw.id, name: raw.name, arguments: raw.arguments })];
                // Reasoning/provider-private blocks are outside the visible-text profile.
                if (raw.type !== 'thinking')
                    omissions.add('Media or unsupported content omitted');
                return [];
            });
        };
        const projected = capture.preview?.contextEntries ?? ctx.sessionManager.buildSessionProjection().entries;
        const messages = [];
        let compacted = false;
        const addMessage = (message, entryId, origin) => {
            const raw = message;
            if (raw.role === 'bashExecution' && raw.excludeFromContext || raw.role === 'system' && !access.includeSystemPrompt)
                return;
            if (messages.length >= 1000)
                throw Error('budget');
            let blocks;
            if (raw.role === 'compactionSummary' || raw.role === 'branchSummary') {
                compacted = true;
                blocks = content(raw.summary);
            }
            else if (raw.role === 'bashExecution') {
                if (raw.truncated)
                    omissions.add('Native shell output was truncated');
                blocks = [bounded({ type: 'shellResult', command: raw.command, output: raw.output, exitCode: raw.exitCode, cancelled: raw.cancelled, truncated: raw.truncated })];
            }
            else {
                if (!['user', 'assistant', 'toolResult', 'custom', 'system'].includes(String(raw.role))) {
                    omissions.add('Unsupported message role omitted');
                    return;
                }
                blocks = content(raw.content);
                if (raw.role === 'toolResult')
                    blocks.unshift(bounded({ type: 'toolResult', toolCallId: raw.toolCallId, toolName: raw.toolName, isError: raw.isError }));
            }
            messages.push({ entryId, origin, role: String(raw.role), content: blocks });
        };
        for (const entry of projected) {
            const source = entry.sourceEntry;
            if (source.type === 'compaction' || source.type === 'branch_summary')
                compacted = true;
            for (const message of entry.messages)
                addMessage(message, source.id ?? null, source.type);
        }
        // Pending boundary messages have no persisted source entry yet. Do not append the
        // current request/call again: it is separately identified in current, not a message.
        for (const message of capture.preview?.pendingMessages ?? [])
            addMessage(message, null, 'pending');
        const current = { ...capture.current };
        // Requests belong to the effective projection/pending messages. A raw input
        // copy could resurrect text removed by a native context edit or compaction.
        delete current.request;
        if (current.result && typeof current.result === 'object') {
            const result = current.result;
            current.result = { content: content(result.content), isError: result.isError };
        }
        const data = {
            schema: 1, source: capture.preview ? 'boundary_preview' : 'session_projection',
            sessionId: ctx.sessionManager.getSessionId(), phase: capture.phase, current: bounded(current), messages,
            ...(access.includeSystemPrompt ? { systemPrompt: bounded(ctx.getSystemPrompt()) } : {}),
            ...(ctx.model ? { model: { provider: ctx.model.provider, id: ctx.model.id } } : {}),
            coverage: { status: omissions.size ? 'partial' : 'complete', compacted, omissions: [...omissions], providerEquivalent: false },
        };
        // Hash semantic exported data only: usage, timestamps and raw leaf IDs would
        // otherwise invalidate the model's own answer when pi.appendUsage runs.
        return SessionContextSnapshot.parse({ ...data, contextVersion: digest(data) });
    }
    catch {
        return unavailableSessionContext('Session projection unavailable, unsupported or exceeds the 128 KiB export limit', capture.phase);
    }
}
//# sourceMappingURL=session-context.js.map