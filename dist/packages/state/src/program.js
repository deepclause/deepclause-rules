import { existsSync, readFileSync, mkdirSync, writeFileSync, renameSync, linkSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { canonical, digest, inside, RULES_DIR, uid } from '../../contracts/src/index.js';
import { PROGRAM_PATH, verifyProgram } from '../../contracts/src/program.js';
import { worktreeId } from './index.js';
export class ProgramRepository {
    root;
    store;
    constructor(root, store) {
        this.root = root;
        this.store = store;
        store.db.exec(`CREATE TABLE IF NOT EXISTS dml_proposals(id TEXT PRIMARY KEY,data TEXT NOT NULL,status TEXT NOT NULL,created INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS dml_revisions(revision TEXT PRIMARY KEY,bundle TEXT NOT NULL,created INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS dml_history(seq INTEGER PRIMARY KEY AUTOINCREMENT,proposal TEXT UNIQUE NOT NULL,before_revision TEXT,after_revision TEXT NOT NULL,confirmation TEXT NOT NULL,created INTEGER NOT NULL);`);
    }
    working() {
        const path = inside(this.root, PROGRAM_PATH);
        if (!existsSync(path))
            return;
        const bytes = readFileSync(path);
        if (bytes.length > 32768)
            throw new Error('Working DML exceeds 32 KiB');
        return { code: bytes.toString('utf8'), digest: digest(bytes) };
    }
    active() {
        const pin = this.store.get('dml.active');
        if (!pin)
            return;
        return this.revision(pin);
    }
    revision(id) {
        const row = this.store.db.prepare('SELECT bundle FROM dml_revisions WHERE revision=?').get(id);
        if (!row)
            throw new Error('Accepted DML revision is missing');
        const bundle = verifyProgram(JSON.parse(row.bundle));
        if (bundle.revision !== id)
            throw new Error('Active DML pin mismatch');
        return bundle;
    }
    proposal(id) {
        const row = this.store.db.prepare('SELECT data,status FROM dml_proposals WHERE id=?').get(id);
        if (!row)
            throw new Error('DML proposal not found');
        const p = JSON.parse(row.data);
        return { ...p, bundle: verifyProgram(p.bundle), status: row.status };
    }
    pending() { return this.store.db.prepare("SELECT id FROM dml_proposals WHERE status='pending' ORDER BY created,rowid").all().map(r => this.proposal(r.id)); }
    history() { return this.store.db.prepare('SELECT * FROM dml_history ORDER BY seq DESC').all(); }
    rememberMessage(id, hash) {
        const messages = this.store.get('dml.messages') ?? [];
        this.store.set('dml.messages', [...messages.filter(m => m.id !== id), { id, digest: hash }].slice(-128));
    }
    sourceCheck(candidate) {
        for (const source of candidate.sources) {
            if (source.kind === 'file') {
                const bytes = readFileSync(inside(this.root, source.path));
                if (bytes.length > 128 * 1024 || digest(bytes) !== source.digest)
                    throw new Error('Instruction source changed or exceeds limit: ' + source.path);
            }
            else if (source.kind === 'working') {
                const working = this.working();
                if (!working || source.digest !== working.digest || source.digest !== candidate.expectedWorkingDigest)
                    throw new Error('Working DML source changed; rebase the manual-edit proposal');
            }
            else {
                const known = this.store.get('dml.messages') ?? [];
                const accepted = this.active()?.candidate.sources ?? [];
                if (!known.some(m => m.id === source.id && m.digest === source.digest) && !accepted.some(s => s.kind === 'message' && s.id === source.id && s.digest === source.digest))
                    throw new Error('Message source was not observed by the host');
            }
        }
    }
    assertCurrent(candidate) {
        if ((this.active()?.revision ?? null) !== candidate.baseRevision)
            throw new Error('Base revision changed; rebase and review again');
        const legacyBase = candidate.baseRevision === null ? this.store.get('policy')?.revision ?? null : null;
        if (legacyBase !== candidate.baseLegacyRevision)
            throw new Error('Legacy base revision changed; rebase the migration and review again');
        const working = this.working();
        if ((working?.digest ?? null) !== candidate.expectedWorkingDigest)
            throw new Error('Working DML changed; rebase and review again');
        if (working && working.code !== candidate.code && !candidate.publishWorking)
            throw new Error('Patch policy.dml using normal editing tools first; the control plane will not overwrite an existing working copy');
        this.sourceCheck(candidate);
    }
    enabled() { return this.store.get('rules.pi.enabled') ?? Boolean(this.active() || this.store.get('policy')); }
    setEnabled(value) { this.store.set('rules.pi.enabled', value); }
    save(bundle) {
        verifyProgram(bundle);
        this.assertCurrent(bundle.candidate);
        const existing = this.store.db.prepare('SELECT id FROM dml_proposals').all().map(r => this.proposal(r.id)).find(p => p.bundle.revision === bundle.revision);
        if (existing)
            return existing;
        const p = { id: uid(), bundle, status: 'pending', createdAt: Date.now(), workingDigest: bundle.candidate.expectedWorkingDigest };
        const dir = inside(this.root, `${RULES_DIR}/proposals/${p.id}`);
        mkdirSync(inside(this.root, `${RULES_DIR}/proposals`), { recursive: true, mode: 0o700 });
        mkdirSync(dir, { mode: 0o700 });
        writeFileSync(join(dir, 'policy.dml'), bundle.candidate.code, { flag: 'wx', mode: 0o600 });
        writeFileSync(join(dir, 'proposal.json'), JSON.stringify(p, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
        this.store.db.prepare('INSERT INTO dml_proposals VALUES(?,?,?,?)').run(p.id, canonical(p), p.status, p.createdAt);
        return p;
    }
    artifactCheck(p) {
        const path = inside(this.root, `${RULES_DIR}/proposals/${p.id}/policy.dml`);
        if (digest(readFileSync(path)) !== digest(p.bundle.candidate.code))
            throw new Error('Candidate artifact changed; submit and review again');
        const metadata = inside(this.root, `${RULES_DIR}/proposals/${p.id}/proposal.json`);
        if (canonical(JSON.parse(readFileSync(metadata, 'utf8'))) !== canonical({ ...p, status: 'pending' }))
            throw new Error('Proposal artifact changed; submit and review again');
    }
    async review(id, prompt, signal) {
        signal?.throwIfAborted();
        const p = this.proposal(id);
        if (p.status !== 'pending')
            throw new Error('Proposal is no longer pending');
        this.assertCurrent(p.bundle.candidate);
        this.artifactCheck(p);
        const c = p.bundle.candidate;
        const view = { id, baseRevision: c.baseRevision, revision: p.bundle.revision, summary: c.summary, mode: c.mode, code: c.code, priorCode: this.active()?.candidate.code ?? '', workingCode: (this.working()?.code ?? '').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/g, char => '\\x' + char.charCodeAt(0).toString(16).padStart(2, '0')), publishWorking: c.publishWorking === true, limitations: [...c.limitations, ...p.bundle.validation.limitations, ...(!this.active() && this.store.get('policy') ? ['This replaces the entire legacy template policy: ' + this.store.activePolicy().rules.map(r => `${r.id} (${r.mode})`).join(', ')] : [])], fixtures: p.bundle.validation.fixtures, scope: c.scope, ...(c.contextAccess ? { contextAccess: c.contextAccess } : {}), ...(this.active()?.candidate.contextAccess ? { priorContextAccess: this.active().candidate.contextAccess } : {}), legacyReplacement: c.baseLegacyRevision !== null, semantic: c.language === 'dml', priorMode: this.active()?.candidate.mode, ...(this.active() ? { priorRuntime: this.active().candidate.language ?? 'deterministic' } : {}), ...(p.bundle.validation.instructions?.length ? { instructions: p.bundle.validation.instructions } : {}) };
        // Only the trusted adapter calls this callback. JSON from an assistant is never a reply.
        const reply = await prompt(Object.freeze(view));
        signal?.throwIfAborted();
        if (!reply)
            return { status: 'pending', workingCopy: 'unchanged' };
        if (!['accept', 'reject'].includes(reply.decision) || !['pi-tui', 'trusted-terminal'].includes(reply.channel) || !reply.eventId)
            throw new Error('Invalid trusted review result');
        this.store.transaction(() => {
            if (this.proposal(id).status !== 'pending')
                throw new Error('Proposal already decided');
            this.assertCurrent(c);
            this.artifactCheck(p);
            const confirmation = { proposalId: id, baseRevision: c.baseRevision, bundleDigest: p.bundle.revision, decision: reply.decision, channel: reply.channel, trustedInputEventId: reply.eventId, worktree: worktreeId(this.root) };
            if (reply.decision === 'accept') {
                this.store.db.prepare('INSERT OR IGNORE INTO dml_revisions VALUES(?,?,?)').run(p.bundle.revision, canonical(p.bundle), Date.now());
                this.store.set('dml.active', p.bundle.revision);
                for (const other of this.pending())
                    if (other.id !== id)
                        this.store.db.prepare("UPDATE dml_proposals SET status='superseded' WHERE id=?").run(other.id);
                this.store.db.prepare('INSERT INTO dml_history(proposal,before_revision,after_revision,confirmation,created) VALUES(?,?,?,?,?)').run(id, c.baseRevision, p.bundle.revision, canonical(confirmation), Date.now());
            }
            else
                this.store.set('dml.rejection:' + id, confirmation);
            this.store.db.prepare('UPDATE dml_proposals SET status=? WHERE id=?').run(reply.decision === 'accept' ? 'accepted' : 'rejected', id);
        });
        let workingCopy = 'unchanged';
        if (reply.decision === 'accept' && (c.expectedWorkingDigest === null || c.publishWorking)) {
            try {
                workingCopy = this.publishWorking(p);
            }
            catch {
                workingCopy = 'working copy preserved; accepted revision remains active';
            }
        }
        return { status: reply.decision === 'accept' ? 'accepted' : 'rejected', ...(reply.decision === 'accept' ? { revision: p.bundle.revision } : {}), workingCopy };
    }
    publishWorking(p) {
        const c = p.bundle.candidate;
        const path = inside(this.root, PROGRAM_PATH);
        const prior = this.working();
        if (prior?.code === c.code)
            return 'unchanged';
        if ((prior?.digest ?? null) !== c.expectedWorkingDigest)
            return 'concurrent edit preserved; accepted revision remains active';
        mkdirSync(inside(this.root, RULES_DIR), { recursive: true, mode: 0o700 });
        // Stage complete independent bytes first. Never hard-link the immutable proposal.
        const recovery = inside(this.root, `${RULES_DIR}/proposals/${p.id}/publication-${uid()}`);
        mkdirSync(recovery, { mode: 0o700 });
        const backup = join(recovery, 'previous.dml');
        const next = join(recovery, 'next.dml');
        writeFileSync(next, c.code, { flag: 'wx', mode: 0o600 });
        try {
            if (!prior) {
                linkSync(next, path);
                try {
                    unlinkSync(next);
                }
                catch { }
                return 'created';
            }
            // Move, then exclusively link: never rename new bytes over another writer's save.
            // Retain the exact previous inode for recovery, including late in-place saves.
            renameSync(path, backup);
            if (digest(readFileSync(backup)) !== c.expectedWorkingDigest) {
                try {
                    linkSync(backup, path);
                }
                catch { } // A racing new path wins; both versions remain.
                return 'concurrent edit preserved; accepted revision remains active';
            }
            try {
                linkSync(next, path);
            }
            catch {
                try {
                    linkSync(backup, path);
                }
                catch { }
                return 'working copy preserved; accepted revision remains active';
            }
            try {
                unlinkSync(next);
            }
            catch { } // Canonical edits cannot mutate the proposal artifact.
            return 'updated; previous working copy retained';
        }
        catch {
            try {
                linkSync(backup, path);
            }
            catch { }
            return 'working copy preserved; accepted revision remains active';
        }
    }
    status() {
        const active = this.active();
        let working;
        let error;
        try {
            working = this.working();
        }
        catch (e) {
            error = String(e);
        }
        return { piEnabled: this.enabled(), activeRevision: active?.revision ?? null, baseLegacyRevision: !active ? this.store.get('policy')?.revision ?? null : null, mode: active?.candidate.mode ?? 'assist', workingDigest: working?.digest ?? null, drift: error ?? (active && working?.code !== active.candidate.code ? 'Working copy differs; accepted revision stays active' : null), pending: this.pending().map(p => ({ id: p.id, summary: p.bundle.candidate.summary, baseRevision: p.bundle.candidate.baseRevision, revision: p.bundle.revision })), recentDecisions: this.store.db.prepare("SELECT id,status FROM dml_proposals WHERE status IN ('accepted','rejected','superseded') ORDER BY created DESC LIMIT 10").all(), limitations: ['Semantic DML uses pi current model; external host tools and independent check evidence require supported bridges', 'Same-user state is not an OS security boundary'] };
    }
}
//# sourceMappingURL=program.js.map