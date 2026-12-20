import { posix } from 'node:path';
import { Event as EventSchema, Payload, digest, uid, inside, LOCK_PATH, readJson, validatePolicy, matches } from '../../contracts/src/index.js';
import { snapshot, changed, scopePaths, definitionDigest, manifestAdditions, packageSpec } from '../../checks/src/index.js';
import { worktreeId } from '../../state/src/index.js';
import { DmlEvaluator } from './dml.js';
import { statusNames } from './template.js';
export { DmlEvaluator } from './dml.js';
export { normalizeOperation } from '../../checks/src/index.js';
export { Store } from '../../state/src/index.js';
const families = { 'guidance.v1': 0, 'check_after_change.v1': 1, 'package_manager.v1': 2, 'protected_paths.v1': 3, 'dependency_approval.v1': 4 };
export function inferIntent(prompt) {
    if (/^\s*(?:stop|cancel|pause|hand\s*off|don't run|do not run)\b/i.test(prompt))
        return 'handoff';
    if (/^\s*(?:status|progress|how (?:is|are)|what(?:'s| is) the (?:status|progress))\b/i.test(prompt))
        return 'progress';
    if (/^\s*(?:why|what|how|can you explain|explain|is |are )/i.test(prompt))
        return 'question';
    return /^\s*(?:please\s+)?(?:fix|implement|add|update|change|remove|refactor|test|build|create|continue|finish|repair|write)\b/i.test(prompt) ? 'work' : 'unknown';
}
export class Engine {
    root;
    store;
    evaluator;
    constructor(root, store, evaluator = new DmlEvaluator()) {
        this.root = root;
        this.store = store;
        this.evaluator = evaluator;
    }
    close() { this.evaluator.close(); }
    drift(policy = this.store.activePolicy()) {
        const reasons = [];
        try {
            if (validatePolicy(readJson(inside(this.root, LOCK_PATH))).revision !== policy.revision)
                reasons.push('Lock differs from trusted active revision; prior rules remain active');
        }
        catch {
            reasons.push('Lock missing or invalid; prior rules remain active');
        }
        const sources = [...new Map(policy.rules.flatMap(r => r.sources).map(source => [source.path, source])).values()];
        for (const source of sources) {
            try {
                if (digestFile(this.root, source.path) !== source.digest)
                    reasons.push(`Source drift: ${source.path}; interpretation awaiting trusted review`);
            }
            catch {
                reasons.push(`Source missing or unreadable: ${source.path}; prior rule preserved`);
            }
        }
        return [...new Set(reasons)];
    }
    createTask(e, policy) {
        const baseline = snapshot(this.root);
        const task = { id: e.taskId, worktreeId: e.worktreeId, sessionId: e.sessionId, host: e.host, revision: policy.revision, baseline, touched: [], turnId: e.turnId, repairUsed: false, intent: 'unknown', aborted: false, createdAt: Date.now(), coverage: baseline.coverage, resumed: false };
        this.store.saveTask(task);
        return task;
    }
    async handle(input, signal) {
        const e = EventSchema.parse(input);
        const payload = Payload[e.phase].parse(e.payload);
        if (e.worktreeId !== worktreeId(this.root))
            throw new Error('Worktree identity mismatch');
        const release = this.store.lease(e.worktreeId);
        try {
            const replay = this.store.replay(e);
            if (replay)
                return replay;
            const policy = this.store.activePolicy();
            let task = this.store.task(e.taskId);
            if (!task) {
                if (!['start', 'request'].includes(e.phase))
                    throw new Error('No active task; request delivery missing');
                task = this.createTask(e, policy);
            }
            if (task.sessionId !== e.sessionId || task.worktreeId !== e.worktreeId || task.host !== e.host)
                throw new Error('Task belongs to another session/host; explicit resume required');
            if (task.revision !== policy.revision)
                throw new Error('Task revision differs from active policy; explicit resume required');
            if (e.phase === 'request') {
                if (task.turnId !== e.turnId)
                    task.repairUsed = false;
                task.turnId = e.turnId;
                task.aborted = false;
                task.intent = payload.intent;
            }
            else if (e.phase !== 'start' && e.turnId !== task.turnId)
                throw new Error('Turn identity mismatch');
            if (e.phase === 'abort')
                task.aborted = true;
            const current = snapshot(this.root);
            task.touched = [...new Set([...task.touched, ...changed(task.baseline, current)])];
            const drift = this.drift(policy);
            const gaps = [...new Set([...task.coverage, ...current.coverage, ...drift])];
            const op = e.phase === 'before' ? payload.operation : undefined;
            if (op) {
                const isReviewedCheck = policy.checks.some(check => matchesCheck(op, check));
                task.coverage = [...new Set([...task.coverage, ...op.coverage.filter(gap => !isReviewedCheck || !gap.startsWith('Only simple direct package-manager'))])];
            }
            if (e.phase === 'after')
                this.observeResult(e, task, policy, payload);
            const projections = this.project(task, e.host, policy, current, op, e.hostVersion === 'ci');
            const facts = projections.map((p, i) => [i, families[p.rule.template], ['observe', 'assist', 'guard'].indexOf(p.rule.mode), p.applicable ? 1 : 0, statusNames.indexOf(p.result.status)]);
            const derived = await this.evaluator.evaluate(facts, signal);
            const results = derived.map(([i, status]) => ({ ...projections[i].result, status: statusNames[status] }));
            let decision = this.decide(policy, derived.map(([i, , kind]) => ({ rule: projections[i].rule, kind, result: results[i] })), e.phase);
            if (op && decision.kind === 'approval') {
                const ruleIds = derived.filter(row => row[2] === 3).map(row => projections[row[0]].rule.id);
                const approved = this.store.consumeAll(task, ruleIds, op);
                if (approved)
                    decision = { kind: 'pass', ruleIds, evidenceIds: approved, revision: policy.revision, reason: 'Approved once for this exact operation; native permissions still apply' };
                else {
                    const requests = ruleIds.map(id => this.store.request(task, id, op));
                    decision = { ...decision, reason: 'Trusted approval required for exact operation', nextStep: requests.map(r => `dc-rules approve ${r.id}`).join('\n') };
                }
            }
            if (op) {
                if (!e.callId) {
                    task.coverage.push('Missing tool correlation ID; result cannot substantiate a check');
                }
                else {
                    const checks = policy.checks.filter(check => matchesCheck(op, check)).map(check => ({ id: check.id, snapshot: snapshot(this.root, check.volatile).digest, definition: definitionDigest(this.root, check) }));
                    const journalOperation = checks.length || op.kind === 'dependency' ? op : { ...op, argv: op.manager ? [op.manager] : [], packages: [] };
                    this.store.intent(task.id, e.callId, { operation: journalOperation, checks, revision: policy.revision, startedAt: Date.now(), allowed: !['deny', 'approval'].includes(decision.kind) });
                    if (['deny', 'approval'].includes(decision.kind))
                        this.store.finishCall(task.id, e.callId);
                }
            }
            let receipt;
            if (e.phase === 'finish' || e.phase === 'abort') {
                const finish = payload;
                const missing = results.filter(r => r.required && ['pending', 'stale'].includes(r.status));
                const repairRules = policy.rules.filter(r => missing.some(m => m.ruleId === r.id) && r.mode !== 'observe' && r.template === 'check_after_change.v1');
                const repairIds = [...new Set(repairRules.flatMap(r => r.template === 'check_after_change.v1' ? [r.checkId] : []))];
                const canRepair = e.phase === 'finish' && !task.aborted && !finish.cancelled && !finish.stopHookActive && !task.repairUsed && task.intent === 'work' && !drift.length && !current.coverage.length && !task.coverage.some(gap => gap.includes('omitted stable turn ID')) && repairIds.length > 0;
                if (canRepair) {
                    task.repairUsed = true;
                    decision = { kind: 'continue', ruleIds: repairRules.map(r => r.id), evidenceIds: [], revision: policy.revision, reason: 'Checks are missing or stale on the final inputs. One repair opportunity for this user turn.', nextStep: repairIds.map(id => `Run the reviewed check ${id} using its approved host command, or report an honest incomplete handoff if unavailable.`).join('\n') };
                }
                else if (gaps.length && decision.kind === 'pass')
                    decision = { kind: 'incomplete', ruleIds: [], evidenceIds: [], revision: policy.revision, reason: gaps.join('; ') };
                const orphans = this.store.orphanCount(task.id);
                receipt = { schema: 1, taskId: task.id, worktreeId: task.worktreeId, revision: policy.revision, snapshot: current.digest, results, coverage: [...gaps, ...task.coverage, ...(orphans ? [`${orphans} consequential call(s) have no observed outcome`] : []), 'Local observations; arbitrary shell writes and intermediate edit history are not fully observed'], localObservation: true };
                this.store.set('receipt:' + task.id, receipt);
            }
            this.store.saveTask(task);
            const response = { decision, ...(receipt ? { receipt } : {}) };
            this.store.record(e, response);
            return response;
        }
        finally {
            release();
        }
    }
    observeResult(e, task, policy, result) {
        if (!e.callId) {
            task.coverage.push('Result missing call ID');
            return;
        }
        const call = this.store.call(task.id, e.callId);
        if (!call || call.done) {
            task.coverage.push('Result missing unique dispatched intent');
            return;
        }
        const intent = call.data;
        this.store.finishCall(task.id, e.callId);
        if (!intent.allowed)
            return;
        for (const started of intent.checks) {
            const check = policy.checks.find(c => c.id === started.id);
            const current = snapshot(this.root, check.volatile);
            const definition = definitionDigest(this.root, check);
            const status = started.snapshot !== current.digest ? 'stale' : result.cancelled || result.exitCode === null || started.definition !== definition || definition !== check.definition || check.success === 'node_tap' || current.coverage.length ? 'unknown' : result.failed || result.exitCode !== 0 ? 'failed' : 'passed';
            this.store.addEvidence({ id: uid(), taskId: task.id, checkId: check.id, definition, revision: policy.revision, before: started.snapshot, after: current.digest, status, exitCode: result.exitCode, startedAt: intent.startedAt, finishedAt: Date.now(), checker: 'host-observed', reason: status === 'passed' ? 'Observed exact command exit 0 on unchanged inputs; test execution and adequacy not established' : 'Observed failure, stale inputs, missing structured outcome or unavailable test-count evidence' });
        }
    }
    project(task, host, policy, current, op, independent = false) {
        return policy.rules.map(rule => {
            let paths = scopePaths(rule, task.touched);
            let applicable = independent || rule.hosts.includes(host);
            let status = 'skipped';
            let reason = 'Scope inactive';
            let evidenceIds = [];
            const coverage = [];
            if (rule.template === 'guidance.v1') {
                applicable &&= paths.length > 0 || rule.paths.includes('**');
                status = 'guidance';
                reason = rule.guidance;
            }
            if (rule.template === 'check_after_change.v1') {
                applicable &&= paths.length > 0;
                if (applicable) {
                    const check = policy.checks.find(c => c.id === rule.checkId);
                    const snap = check.volatile.length ? snapshot(this.root, check.volatile) : current;
                    const evidence = this.store.evidence(task.id, check.id);
                    const fresh = evidence.find(e => e.revision === policy.revision && e.definition === check.definition && e.after === snap.digest && e.before === e.after);
                    const definitionMatches = (() => { try {
                        return definitionDigest(this.root, check, current) === check.definition;
                    }
                    catch {
                        return false;
                    } })();
                    status = !definitionMatches ? 'unknown' : fresh ? fresh.status : evidence.length ? 'stale' : 'pending';
                    reason = !definitionMatches ? 'Reviewed check definition changed or unavailable; trusted review required' : fresh ? fresh.reason : evidence.length ? 'Evidence does not match the current snapshot' : `No result for reviewed check ${check.id}`;
                    if (fresh)
                        evidenceIds = [fresh.id];
                }
            }
            if (rule.template === 'package_manager.v1') {
                applicable &&= Boolean(op?.manager && matches(posix.join(op.cwd, 'package.json'), rule.paths));
                status = op?.manager === rule.manager ? 'passed' : 'violation';
                reason = `Use ${rule.manager}; only recognized direct invocations are covered`;
                coverage.push('Package-manager operations inside scripts are not inferred');
            }
            if (rule.template === 'protected_paths.v1') {
                paths = op ? scopePaths(rule, op.paths) : scopePaths(rule, changed(task.baseline, current));
                applicable &&= paths.length > 0 && (!op || op.kind === 'write');
                status = paths.length ? 'violation' : 'passed';
                reason = op ? 'Direct write targets a protected path' : 'Net changes under protected paths compared with task baseline';
                coverage.push('Net diff cannot establish never edited; restored files leave no net change');
            }
            if (rule.template === 'dependency_approval.v1') {
                if (op) {
                    applicable &&= op.kind === 'dependency' && matches(posix.join(op.cwd, 'package.json'), rule.paths) && (rule.includeDev || op.dependencyClass !== 'development');
                    status = 'pending';
                    reason = 'Direct dependency operation needs one-time trusted approval';
                }
                else {
                    const additions = manifestAdditions(task.baseline, current).filter(a => matches(a.path, rule.paths) && (rule.includeDev || a.dependencyClass !== 'development'));
                    const approvals = this.store.consumed(task, rule.id);
                    const unapproved = additions.filter(a => !approvals.some(r => posix.join(r.operation.cwd, 'package.json') === a.path && r.operation.dependencyClass === a.dependencyClass && r.operation.packages.some(spec => { const p = packageSpec(spec); return p.name === a.name && p.range === a.range; })));
                    applicable &&= additions.length > 0;
                    paths = additions.map(a => a.path);
                    status = unapproved.length ? 'violation' : 'approved';
                    reason = unapproved.length ? 'Direct manifest additions/changes have no exact dispatched approval (unversioned installs do not authorize an inferred version range)' : 'Manifest additions match exact consumed approvals';
                    evidenceIds = approvals.map(a => a.id);
                }
                coverage.push('Only direct manifest dependencies; transitive packages and install side effects not covered');
            }
            return { rule, applicable, result: { ruleId: rule.id, status, reason, evidenceIds, paths, required: applicable && (independent ? rule.ci : rule.mode !== 'observe') && rule.template !== 'guidance.v1', coverage } };
        });
    }
    decide(policy, rows, phase) {
        const deny = rows.filter(r => r.kind === 2);
        const approval = rows.filter(r => r.kind === 3);
        const incomplete = rows.filter(r => r.kind === 4);
        const advise = rows.filter(r => r.kind === 1);
        const selected = deny.length ? deny : approval.length ? approval : incomplete.length ? incomplete : advise;
        const kind = deny.length ? phase === 'before' ? 'deny' : 'incomplete' : approval.length ? 'approval' : incomplete.length ? 'incomplete' : advise.length ? 'advise' : 'pass';
        return { kind, ruleIds: selected.map(r => r.rule.id), evidenceIds: selected.flatMap(r => r.result.evidenceIds), revision: policy.revision, reason: selected.length ? selected.map(r => `${r.rule.id}: ${r.result.reason}`).join('; ') : 'No objection from covered rules; native host permissions unchanged' };
    }
    resume(taskId, sessionId, host) {
        const task = this.store.task(taskId);
        if (!task || task.worktreeId !== worktreeId(this.root))
            throw new Error('Task not found in this worktree');
        this.store.revokePending(taskId);
        task.sessionId = sessionId;
        task.host = host;
        task.revision = this.store.activePolicy().revision;
        task.resumed = true;
        task.aborted = false;
        task.repairUsed = true;
        task.touched = [...new Set([...task.touched, ...changed(task.baseline, snapshot(this.root))])];
        task.coverage.push('Explicitly resumed; previous one-use approvals are not transferred');
        this.store.saveTask(task);
        return task;
    }
}
import { readFileSync } from 'node:fs';
function digestFile(root, path) { return digest(readFileSync(inside(root, path))); }
function matchesCheck(op, check) {
    return op.kind === 'command' && op.argv.length === check.args.length + 1 && op.argv[0] === check.executable && op.argv.slice(1).every((arg, i) => arg === check.args[i]) && (op.cwd || '.') === check.cwd;
}
export function renderReceipt(r) {
    const text = [`DeepClause · local observations · task ${r.taskId}`, `Policy ${r.revision.slice(0, 12)} · snapshot ${r.snapshot.slice(0, 12)}`, ...r.results.map(row => `${row.status.toUpperCase()} · ${row.ruleId} · ${row.reason}${row.evidenceIds.length ? ' · evidence ' + row.evidenceIds.join(', ') : ''}${row.paths.length ? ' · ' + row.paths.map(p => JSON.stringify(p)).join(', ') : ''}`), ...r.coverage.map(gap => `Coverage: ${gap}`)].join('\n');
    return text.length > 32000 ? text.slice(0, 31500) + '\n[Receipt truncated; inspect dc-rules status --format=json for complete structured evidence]' : text;
}
//# sourceMappingURL=index.js.map