import { readFileSync } from 'node:fs';
import { git, snapshot, manifest, runCheck, changed } from '../../../packages/checks/src/index.js';
import { validatePolicy, LOCK_PATH, digest, uid } from '../../../packages/contracts/src/index.js';
import { Store, worktreeId } from '../../../packages/state/src/index.js';
import { Engine } from '../../../packages/engine/src/index.js';
import { PROGRAM_PATH } from '../../../packages/contracts/src/program.js';
export function commitId(root, ref) {
    if (!ref || ref.startsWith('-') || /[\x00-\x20]/.test(ref))
        throw new Error('Invalid Git comparison ref');
    const lines = git(root, ['rev-parse', '--verify', ref + '^{commit}']).toString().trim().split('\n');
    if (lines.length !== 1 || !/^[0-9a-f]{40,64}$/.test(lines[0]))
        throw new Error('Ambiguous Git comparison ref');
    return lines[0];
}
export function commitSnapshot(root, ref) {
    const id = commitId(root, ref);
    const files = Object.create(null);
    const manifests = Object.create(null);
    const coverage = [];
    const entries = git(root, ['ls-tree', '-rz', '--full-tree', id]).toString('utf8').split('\0').filter(Boolean);
    if (entries.length > 20000)
        throw new Error('Comparison exceeds snapshot limits');
    let total = 0;
    for (const entry of entries) {
        const tab = entry.indexOf('\t');
        const name = entry.slice(tab + 1);
        const [mode, type] = entry.slice(0, tab).split(' ');
        if (type !== 'blob') {
            files[name] = 'unsupported';
            coverage.push('Unsupported submodule ' + name);
            continue;
        }
        const bytes = git(root, ['show', id + ':' + name]);
        if (bytes.length > 8 * 1024 * 1024 || (total += bytes.length) > 128 * 1024 * 1024)
            throw new Error('Comparison exceeds byte limits');
        files[name] = mode === '120000' ? 'symlink:' + digest(bytes) : `${parseInt(mode, 8) & 0o111}:${digest(bytes)}`;
        if (mode === '120000')
            coverage.push('Symlink not followed: ' + name);
        else if (name === 'package.json' || name.endsWith('/package.json'))
            manifests[name] = manifest(JSON.parse(bytes.toString('utf8')));
    }
    return { digest: digest({ files, head: id }), head: id, index: '', files, manifests, capturedAt: Date.now(), coverage };
}
export async function ciCheck(root, baseRef, headRef, authorizeRuns, signal) {
    const base = commitId(root, baseRef);
    const candidate = commitId(root, headRef);
    const bases = git(root, ['merge-base', '--all', base, candidate]).toString().trim().split('\n');
    if (bases.length !== 1 || !bases[0])
        throw new Error('Missing or ambiguous merge base');
    const mergeBase = bases[0];
    if (commitId(root, 'HEAD') !== candidate)
        throw new Error('CI must run in an isolated checkout of the exact candidate');
    if (git(root, ['status', '--porcelain=v1', '--untracked-files=all']).length)
        throw new Error('CI requires a clean isolated checkout, including untracked inputs');
    if ([mergeBase, candidate].some(ref => git(root, ['ls-tree', '-r', '--name-only', ref, '--', PROGRAM_PATH]).length > 0))
        throw new Error('DML-first trusted-base CI is not implemented; refusing a legacy catalogue substitute even when the candidate deletes DML');
    const trustedRaw = JSON.parse(git(root, ['show', mergeBase + ':' + LOCK_PATH]).toString('utf8'));
    const policy = validatePolicy(trustedRaw);
    const baseSnapshot = commitSnapshot(root, mergeBase);
    const current = snapshot(root);
    const errors = [...baseSnapshot.coverage, ...current.coverage];
    const store = new Store(':memory:');
    store.activate(policy);
    const engine = new Engine(root, store);
    const taskId = uid();
    try {
        const envelope = { schema: 1, host: 'pi', hostVersion: 'ci', worktreeId: worktreeId(root), sessionId: 'ci-' + taskId, taskId, turnId: uid() };
        engine.createTask({ ...envelope, phase: 'start', payload: {}, eventId: uid() }, policy);
        const task = store.task(taskId);
        task.baseline = baseSnapshot;
        task.touched = changed(baseSnapshot, current);
        task.intent = 'handoff';
        store.saveTask(task);
        const applicableChecks = policy.rules.filter(r => r.ci && r.template === 'check_after_change.v1' && task.touched.some(p => importScope(p, r.paths))).flatMap(r => r.template === 'check_after_change.v1' ? [r.checkId] : []);
        if (authorizeRuns)
            for (const id of new Set(applicableChecks)) {
                try {
                    store.addEvidence(await runCheck(root, taskId, policy, policy.checks.find(c => c.id === id), signal));
                }
                catch (e) {
                    errors.push(`${id}: ${String(e)}`);
                }
            }
        const response = await engine.handle({ ...envelope, phase: 'finish', payload: { cancelled: false, stopHookActive: true }, eventId: uid() }, signal);
        const receipt = response.receipt;
        const requiredIds = new Set(policy.rules.filter(r => r.ci).map(r => r.id));
        for (const r of receipt.results)
            if (!requiredIds.has(r.ruleId))
                r.required = false;
        const required = receipt.results.filter(r => r.required);
        const incomplete = required.some(r => ['unknown', 'pending', 'stale'].includes(r.status));
        const violation = required.some(r => ['failed', 'violation'].includes(r.status));
        return { schema: 1, base, mergeBase, candidate, policyRevision: policy.revision, proposedPolicyChanged: digest(readFileSync(root + '/' + LOCK_PATH)) !== digest(git(root, ['show', mergeBase + ':' + LOCK_PATH])), inputs: receipt.snapshot, receipt, exitCode: errors.length || incomplete ? 2 : violation ? 1 : 0, skippedRules: receipt.results.filter(r => !r.required || r.status === 'skipped').map(r => r.ruleId), errors };
    }
    finally {
        engine.close();
        store.close();
    }
}
import { matches as importScope } from '../../../packages/contracts/src/index.js';
//# sourceMappingURL=ci.js.map