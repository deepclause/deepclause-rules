import { canonical, digest, Event as EventSchema, Payload, uid } from '../../contracts/src/index.js';
import { SessionContextSnapshot } from '../../contracts/src/session-context.js';
import { changed, snapshot } from '../../checks/src/index.js';
import { worktreeId } from '../../state/src/index.js';
import { ProgramRepository } from '../../state/src/program.js';
import { ProgramEvaluator } from './program-evaluator.js';
import { inferIntent } from './index.js';
export { inferIntent };
export class ProgramEngine {
    root;
    store;
    evaluator;
    repository;
    context = '';
    setHost(host) { this.evaluator.setHost?.(host); }
    setContext(context) { this.context = context.slice(0, 16000); }
    constructor(root, store, evaluator = new ProgramEvaluator()) {
        this.root = root;
        this.store = store;
        this.evaluator = evaluator;
        this.repository = new ProgramRepository(root, store);
    }
    close() { this.evaluator.close(); }
    drift() { const status = this.repository.status(); return status.drift ? [status.drift] : []; }
    resume(id, sessionId, host) {
        const task = this.store.task(id);
        const active = this.repository.active();
        if (!task || !active || task.worktreeId !== worktreeId(this.root))
            throw new Error('DML task not found in this worktree');
        task.sessionId = sessionId;
        task.host = host;
        task.turnId = uid();
        task.revision = active.revision;
        task.resumed = true;
        task.aborted = false;
        task.repairUsed = true;
        this.store.saveTask(task);
        return task;
    }
    approval(id) {
        const request = this.store.get('dml.approval:' + id);
        if (!request)
            throw new Error('DML approval request not found');
        const task = this.store.task(request.task);
        if (request.operation.kind === 'unknown')
            throw new Error('Unsupported operation has no exact one-use permission scope');
        if (!task || task.aborted || task.sessionId !== request.session || task.turnId !== request.turn || request.expiresAt <= Date.now() || request.revision !== this.repository.active()?.revision)
            throw new Error('DML approval expired or task/revision changed');
        return request;
    }
    approve(id) {
        this.store.transaction(() => { const r = this.approval(id); if (r.approved || r.consumed)
            throw new Error('Approval already decided'); this.store.set('dml.approval:' + id, { ...r, approved: true }); });
    }
    authorizeOnce(id, taskId, callId, operation, sessionId, turnId, contextVersion) {
        return this.store.transaction(() => {
            const r = this.approval(id);
            const call = this.store.call(taskId, callId);
            const intent = call?.data;
            if (r.contextVersion !== contextVersion || r.task !== taskId || r.session !== sessionId || r.turn !== turnId || r.approved || r.consumed || digest(r.operation) !== digest(operation) || !intent || intent.allowed || !call?.done || intent.revision !== r.revision || intent.operationDigest !== digest(operation))
                throw new Error('Permission request changed; ask again');
            this.store.set('dml.approval:' + id, { ...r, approved: true, consumed: true });
            this.store.db.prepare('UPDATE calls SET data=?,done=0 WHERE task=? AND call_id=?').run(canonical({ ...intent, allowed: true }), taskId, callId);
            return { kind: 'pass', reason: 'Allowed once by the user; native permissions still apply', ruleIds: r.ruleIds, evidenceIds: [id], revision: r.revision };
        });
    }
    approvalFor(task, operation, ruleIds, contextVersion) {
        const binding = digest({ worktree: task.worktreeId, task: task.id, turn: task.turnId, session: task.sessionId, revision: task.revision, operation, ruleIds: [...ruleIds].sort(), ...(contextVersion ? { contextVersion } : {}) });
        for (const row of this.store.db.prepare("SELECT value FROM meta WHERE key LIKE 'dml.approval:%'").all()) {
            const r = JSON.parse(row.value);
            if (r.binding === binding && r.expiresAt > Date.now() && !r.consumed)
                return r;
        }
        const request = { id: uid(), binding, task: task.id, turn: task.turnId, session: task.sessionId, revision: task.revision, operation, ruleIds, expiresAt: Date.now() + 15 * 60000, approved: false, consumed: false, ...(contextVersion ? { contextVersion } : {}) };
        this.store.set('dml.approval:' + request.id, request);
        return request;
    }
    async handle(raw, signal, evaluation = {}) {
        const e = EventSchema.parse(raw);
        const payload = Payload[e.phase].parse(e.payload);
        if (e.worktreeId !== worktreeId(this.root))
            throw new Error('DML worktree mismatch');
        const release = this.store.lease(e.worktreeId);
        try {
            const bundle = this.repository.active();
            if (!bundle)
                throw new Error('No accepted DML policy');
            const full = bundle.candidate.language === 'dml';
            const sessionContext = full && bundle.candidate.contextAccess && evaluation.sessionContext ? SessionContextSnapshot.parse(evaluation.sessionContext) : undefined;
            if (sessionContext && (sessionContext.phase !== e.phase || sessionContext.sessionId !== null && sessionContext.sessionId !== e.sessionId))
                throw new Error('Session context does not match this session/boundary');
            if (bundle.candidate.contextAccess && evaluation.isCurrent && !evaluation.isCurrent())
                throw new Error('Session context changed before assessment; retry with current context');
            const replay = this.store.replay(e);
            if (replay) {
                if (replay.contextVersion !== sessionContext?.contextVersion)
                    throw new Error('Session context changed for a repeated event; retry with a new event');
                return replay;
            }
            const observeEvent = () => ({ digest: digest({ event: e.eventId, kind: 'events-only' }), head: 'events-only', index: digest([]), files: {}, manifests: {}, capturedAt: Date.now(), coverage: ['Event observations only; no repository snapshot or independent test evidence'] });
            let task = this.store.task(e.taskId);
            if (!task) {
                if (!['start', 'request'].includes(e.phase))
                    throw new Error('No DML task; request event missing');
                task = { id: e.taskId, worktreeId: e.worktreeId, sessionId: e.sessionId, host: e.host, revision: bundle.revision, baseline: full ? observeEvent() : snapshot(this.root), touched: [], turnId: e.turnId, repairUsed: false, intent: 'unknown', aborted: false, createdAt: Date.now(), coverage: [], resumed: false };
            }
            if (task.sessionId !== e.sessionId || task.host !== e.host || task.worktreeId !== e.worktreeId)
                throw new Error('DML task requires explicit resume');
            if (!full && task.baseline.head === 'events-only') {
                task.baseline = snapshot(this.root);
                task.touched = [];
                task.coverage.push('Snapshot tracking started after event-only execution; earlier task changes are not covered by this baseline');
            }
            // Hot revision refresh. Preserve raw observations/baseline and the turn's spent repair budget.
            // Existing dispatched calls retain their recorded revision; no approval transfers.
            task.revision = bundle.revision;
            if (e.phase === 'request') {
                if (task.turnId !== e.turnId) {
                    task.repairUsed = false;
                    if (full || task.observedPaths)
                        task.observedPaths = [];
                }
                task.turnId = e.turnId;
                task.intent = payload.intent;
                task.aborted = false;
            }
            else if (task.turnId !== e.turnId && e.phase !== 'start')
                throw new Error('DML turn mismatch');
            if (e.phase === 'abort')
                task.aborted = true;
            const snap = full ? observeEvent() : snapshot(this.root);
            if (!full)
                task.touched = [...new Set([...task.touched, ...changed(task.baseline, snap)])];
            const finish = payload;
            const repairAvailable = e.phase === 'finish' && !task.aborted && !finish.cancelled && !finish.stopHookActive && !task.repairUsed && task.intent === 'work' && (full || !snap.coverage.length) && !task.coverage.some(s => s.includes('stable turn ID'));
            const operation = e.phase === 'before' ? payload.operation : null;
            const input = { schema: 1, phase: e.phase, host: e.host, revision: bundle.revision, task: task.id, turn: task.turnId, mode: bundle.candidate.mode, intent: task.intent, operation, baseline: task.baseline.digest, snapshot: snap.digest, changedPaths: full ? [] : task.touched, observations: { files: snap.files, coverage: [...snap.coverage, ...task.coverage] }, ...(full ? { context: (evaluation.context ?? this.context).slice(0, 16000), observedPaths: task.observedPaths ?? [] } : {}), outcome: e.phase === 'after' ? { callId: e.callId ?? null, ...payload } : null, repairAvailable };
            const result = await this.evaluator.evaluate(bundle.candidate.code, input, signal, bundle.candidate.language, sessionContext);
            signal?.throwIfAborted();
            if (bundle.candidate.contextAccess && evaluation.isCurrent && !evaluation.isCurrent())
                throw new Error('Session context changed during assessment; retry with current context');
            const boundTask = task;
            return this.store.transaction(() => {
                const task = boundTask;
                if (this.repository.active()?.revision !== bundle.revision)
                    throw new Error('Policy changed during evaluation; no dispatch decision established, retry under the current revision');
                let kind = result.kind;
                const observe = bundle.candidate.mode === 'observe';
                if (observe)
                    kind = 'pass';
                else if (bundle.candidate.mode !== 'guard' && ['deny', 'approval'].includes(kind))
                    kind = 'advise';
                if (kind === 'deny' && e.phase !== 'before')
                    kind = 'incomplete';
                const unscopedApproval = kind === 'approval' && operation?.kind === 'unknown';
                if (kind === 'approval' && !operation)
                    kind = 'incomplete';
                if (unscopedApproval)
                    kind = 'deny';
                if (kind === 'continue') {
                    if (!repairAvailable || observe)
                        kind = 'incomplete';
                    else
                        task.repairUsed = true;
                }
                // Unknown is a deferral, never a claim of violation or successful assessment.
                // Archived deterministic programs retain their original incomplete-result contract.
                if (full && bundle.candidate.mode === 'guard' && e.phase === 'before' && kind === 'incomplete')
                    kind = 'deny';
                let decision = { kind, ruleIds: result.ruleIds, evidenceIds: [], revision: bundle.revision, reason: unscopedApproval ? 'This unsupported operation has no exact permission scope; refine the action before asking again' : result.reason, ...(result.nextStep ? { nextStep: result.nextStep } : {}) };
                // DML cannot invent authority by putting arbitrary evidence IDs in a result.
                if (kind === 'approval' && operation) {
                    const request = this.approvalFor(task, operation, result.ruleIds, sessionContext?.contextVersion);
                    const consumed = (() => {
                        const current = this.store.get('dml.approval:' + request.id);
                        if (!current.approved || current.consumed || current.revision !== bundle.revision || current.expiresAt <= Date.now())
                            return false;
                        this.store.set('dml.approval:' + request.id, { ...current, consumed: true });
                        return true;
                    })();
                    decision = consumed ? { ...decision, kind: 'pass', evidenceIds: [request.id], reason: 'Approved once for the exact operation; native permissions still apply' } : { ...decision, nextStep: `dc-rules approve ${request.id}` };
                }
                if (operation && e.callId) {
                    this.store.intent(task.id, e.callId, { revision: bundle.revision, snapshot: snap.digest, allowed: !['deny', 'approval'].includes(decision.kind), operationDigest: digest(operation), ...(full && operation.kind === 'write' ? { writePaths: operation.paths.slice(0, 200) } : {}) });
                    if (['deny', 'approval'].includes(decision.kind))
                        this.store.finishCall(task.id, e.callId);
                }
                if (e.phase === 'after' && e.callId) {
                    const call = this.store.call(task.id, e.callId);
                    if (call && !call.done) {
                        const recorded = call.data;
                        const outcome = payload;
                        if (full && recorded.allowed && !outcome.failed && !outcome.cancelled && (outcome.exitCode === null || outcome.exitCode === 0) && recorded.writePaths) {
                            const observed = [...new Set([...(task.observedPaths ?? []), ...recorded.writePaths])];
                            task.observedPaths = observed.filter(p => p.length <= 512).slice(0, 200);
                            if (observed.some(p => p.length > 512) && !task.coverage.includes('Observed write targets exceed the 512-character path limit'))
                                task.coverage.push('Observed write targets exceed the 512-character path limit');
                            if (observed.length > 200 && !task.coverage.includes('Observed write targets exceed the 200-path limit'))
                                task.coverage.push('Observed write targets exceed the 200-path limit');
                        }
                        this.store.finishCall(task.id, e.callId);
                    }
                    else
                        task.coverage.push('Outcome without a unique dispatched call; no execution evidence established');
                }
                let receipt;
                if (e.phase === 'finish' || e.phase === 'abort') {
                    // These are DML assessments, not fabricated host process receipts. No trusted evidence IDs.
                    receipt = { schema: 1, taskId: task.id, worktreeId: task.worktreeId, revision: bundle.revision, snapshot: snap.digest, results: result.results.map(r => ({ ...r, ...(r.status === 'approved' ? { status: 'unknown', reason: 'DML cannot attest trusted human approval' } : {}), evidenceIds: [], required: !observe && r.required })), coverage: [...snap.coverage, ...task.coverage, ...bundle.candidate.limitations, 'Rule decisions are assessments, not independent proof of test execution or human approval'], localObservation: true };
                    this.store.set('receipt:' + task.id, receipt);
                }
                this.store.saveTask(task);
                const response = { decision, ...(receipt ? { receipt } : {}), ...(sessionContext ? { contextVersion: sessionContext.contextVersion } : {}) };
                this.store.record(e, response);
                return response;
            });
        }
        finally {
            release();
        }
    }
}
//# sourceMappingURL=program.js.map