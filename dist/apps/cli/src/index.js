import { parseArgs } from 'node:util';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { existsSync, readFileSync, copyFileSync, mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { userInfo } from 'node:os';
import { z } from 'zod';
import { Host, Mode, Rule, Check, atomicJson, inside, readJson, LOCK_PATH, uid } from '../../../packages/contracts/src/index.js';
import { Store, statePath } from '../../../packages/state/src/index.js';
import { gitRoot, definitionDigest, runCheck, normalizeOperation, coversGuardBoundary } from '../../../packages/checks/src/index.js';
import { Engine, renderReceipt } from '../../../packages/engine/src/index.js';
import { discover, acceptProposal, behaviorDiff, parseProposal } from '../../../packages/compiler/src/index.js';
import { planInstall, applyInstall, uninstall, probeHost } from './install.js';
import { ciCheck } from './ci.js';
import { diagnoseCodexSandbox } from './diagnostics.js';
import { handleNative, degradedOutput, fixtureVersions } from '../../../packages/adapters/native.js';
import { LocalEvaluator } from '../../../packages/engine/src/local-worker.js';
import { ProgramRepository } from '../../../packages/state/src/program.js';
import { ProgramEngine } from '../../../packages/engine/src/program.js';
import { PROGRAM_PATH } from '../../../packages/contracts/src/program.js';
import { submitProgram, authoringContext } from '../../../packages/compiler/src/program.js';
import { serveProposals } from './mcp.js';
import { createDemo } from './demo.js';
import { statusText, cleanText, safeCode, receiptNotice } from '../../../packages/adapters/pi/src/presentation.js';
const ADVANCED_HELP = `dc-rules — reviewed local observations, not a sandbox\n\n  init [--agents=pi] [--dry-run]          Install one selected native adapter; no policy wizard\n  policy                                 Read DML authoring context and exact working identity\n  propose --proposal=.pi/deepclause/rules/candidate.json   Validate DML; pending only\n  review [PROPOSAL_ID]                    One trusted terminal review and exact confirmation\n  history                                Accepted DML revision history\n  mcp                                    Proposal-only stdio server; no approval/inference APIs\n  demo                                   Create an isolated pi test repo with a pending DML example\n  review --proposal=legacy-proposal.json  Legacy catalogue review (advanced compatibility)\n  status [--task=ID] [--format=json]\n  explain RULE [--format=json]\n  teach --source=AGENTS.md --instruction="Use pnpm"  Preview a user-requested Markdown addition\n  doctor [--format=json]\n  check --base=origin/main [--head=HEAD] [--run-checks] [--format=json]\n  run-check CHECK [--task=ID]              Explicit trusted terminal execution\n  approve REQUEST                        Exact one-use operation; terminal confirmation only\n  resume TASK --host=HOST --session=ID    No approval transfer\n  close TASK                             Explicit incomplete/complete handoff\n  uninstall [--purge]                     Remove owned entries only; history purge is separate\n\nProject lock: ${LOCK_PATH}\nJournal: ~/.local/state/deepclause-rules/<worktree-id>/journal.sqlite\nNative Markdown loading and host permissions stay unchanged. No network by default.\n`;
const HELP = `[DeepClause] Project rules\n\nIn pi: /dc-rules-active, then teach changes in chat and confirm once.\n\n  init [--agents=pi]    Preview and install one integration\n  status               Show whether rules are active or awaiting confirmation\n  review               Review the latest pending change in this terminal\n  history              List confirmed changes\n  doctor               Diagnose integration problems (does not repair or activate)\n  uninstall            Remove only this package's owned integration entries\n  help all             Developer tools and legacy compatibility commands\n\nUse --format=json only when you want machine-readable diagnostic data.\n`;
const options = { source: { type: 'string' }, instruction: { type: 'string' }, agents: { type: 'string' }, sources: { type: 'string' }, mode: { type: 'string' }, 'dry-run': { type: 'boolean' }, format: { type: 'string' }, task: { type: 'string' }, host: { type: 'string' }, 'host-version': { type: 'string' }, root: { type: 'string' }, integration: { type: 'string' }, session: { type: 'string' }, proposal: { type: 'string' }, base: { type: 'string' }, head: { type: 'string' }, 'run-checks': { type: 'boolean' }, purge: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } };
function trustedTerminal() { if (!stdin.isTTY || !stdout.isTTY)
    throw new Error('This operation requires an interactive trusted terminal. Agent text and --yes cannot authorize it.'); }
async function confirm(message) { trustedTerminal(); const rl = createInterface({ input: stdin, output: stdout }); try {
    return (await rl.question(message + ' Type yes to confirm: ')).trim() === 'yes';
}
finally {
    rl.close();
} }
async function ask(message, fallback) { trustedTerminal(); const rl = createInterface({ input: stdin, output: stdout }); try {
    return (await rl.question(`${message} [${fallback}]: `)).trim() || fallback;
}
finally {
    rl.close();
} }
function print(value, json) { stdout.write(json ? JSON.stringify(value, null, 2) + '\n' : typeof value === 'string' ? (value.startsWith('[DeepClause]') ? '' : '[DeepClause] ') + value + '\n' : JSON.stringify(value, null, 2) + '\n'); }
async function readStdin() { let bytes = 0; const chunks = []; for await (const chunk of stdin) {
    const b = Buffer.from(chunk);
    bytes += b.length;
    if (bytes > 1024 * 1024)
        throw new Error('Hook input exceeds 1 MiB');
    chunks.push(b);
} return Buffer.concat(chunks).toString('utf8'); }
function selectTask(store, id) { const t = id ? store.task(id) : store.tasks()[0]; if (!t)
    throw new Error('No task. Start a host session or resume a known task.'); return t; }
async function review(root, store, proposal) {
    trustedTerminal();
    const candidate = parseProposal(proposal);
    if (candidate.schema !== 1 || !Array.isArray(candidate.candidates))
        throw new Error('Invalid typed proposal');
    for (const c of candidate.candidates) {
        let rule = Rule.parse(c.rule);
        print({ source: rule.sources, proposed: rule, questions: c.questions, examples: c.examples, omittedClauses: c.omittedClauses }, true);
        const action = await ask('Interpretation: accept, guidance, skip', 'accept');
        if (!['accept', 'guidance', 'skip'].includes(action))
            throw new Error('Unknown review action');
        if (action === 'skip') {
            const { id, sources, paths, hosts } = rule;
            c.rule = Rule.parse({ id, sources, paths, hosts, ci: false, mode: 'observe', template: 'guidance.v1', guidance: rule.sources.map(s => s.text).join('\n') });
            continue;
        }
        if (action === 'guidance') {
            const { id, sources, paths, mode, hosts, ci } = rule;
            rule = Rule.parse({ id, sources, paths, mode, hosts, ci, template: 'guidance.v1', guidance: sources.map(s => s.text).join('\n') });
        }
        rule.mode = Mode.parse(await ask('Mode (guard is explicit, per rule)', rule.mode));
        rule.paths = (await ask('Relative scope patterns, comma-separated', rule.paths.join(','))).split(',').map(p => p.trim());
        rule.hosts = (await ask('Hosts, comma-separated', rule.hosts.join(','))).split(',').map(h => Host.parse(h.trim()));
        rule.ci = (await ask('Required in isolated CI? yes/no', rule.ci ? 'yes' : 'no')) === 'yes';
        if (rule.template === 'dependency_approval.v1')
            rule.includeDev = (await ask('Include development dependencies? yes/no', 'yes')) === 'yes';
        if (rule.template === 'check_after_change.v1') {
            const check = candidate.checks.find(check => check.id === rule.checkId);
            if (!check)
                throw new Error('Missing typed check');
            check.success = z.enum(['exit_code', 'node_tap']).parse(await ask('Success evidence (exit_code or node_tap)', check.success));
            check.cwd = await ask('Check working directory', check.cwd);
            check.definition = definitionDigest(root, check);
        }
        c.rule = Rule.parse(rule);
    }
    // Recompute conflicts after human edits. Two executable manager rules require a choice.
    const managers = candidate.candidates.flatMap(c => c.rule.template === 'package_manager.v1' ? [c.rule.manager] : []);
    candidate.conflicts = new Set(managers).size > 1 ? ['Conflicting executable package managers remain. Keep all but one as guidance.'] : [];
    candidate.checks = candidate.checks.map(c => Check.parse(c));
    const policy = acceptProposal(candidate, userInfo().username);
    let old;
    try {
        old = store.activePolicy();
    }
    catch { }
    print(behaviorDiff(old, policy), true);
    // Re-read every source after the interactive review, before activating anything.
    for (const source of candidate.sources)
        if (source.digest !== (await import('../../../packages/contracts/src/index.js')).digest(readFileSync(inside(root, source.path))))
            throw new Error('Source changed during review; regenerate proposal');
    if (!await confirm('Activate exactly this interpretation and write the reviewed lock?'))
        return;
    const path = inside(root, LOCK_PATH);
    if (existsSync(path)) {
        const backups = join(dirname(store.path), 'backups');
        mkdirSync(backups, { recursive: true });
        copyFileSync(path, join(backups, 'lock-' + uid() + '.json'));
    }
    // Fail-safe activation: lock first, trusted external pin second. Interrupted activation
    // leaves the previous pin in force and reports drift rather than weakening rules.
    atomicJson(path, policy);
    store.activate(policy);
    store.set('proposal', candidate);
    print(`Active revision ${policy.revision}. Existing tasks keep their revision until explicit resume.`, false);
    return policy;
}
export async function main(argv = process.argv.slice(2)) {
    const parsed = parseArgs({ args: argv, options, allowPositionals: true, strict: true });
    const v = parsed.values;
    const [command, ...args] = parsed.positionals;
    if (v.format && !['json', 'text'].includes(v.format))
        throw new Error('Format must be text or json');
    const json = v.format === 'json';
    if (!command || command === 'help' || v.help) {
        print(args[0] === 'all' ? ADVANCED_HELP : HELP, false);
        return 0;
    }
    if (command === 'check' && !v.base) {
        print({ schema: 1, exitCode: 2, errors: ['An explicit comparison --base is required'] }, true);
        return 2;
    }
    let root;
    try {
        root = gitRoot(v.root ? resolve(v.root) : process.cwd());
    }
    catch (error) {
        if (command === 'check') {
            print({ schema: 1, exitCode: 2, errors: [String(error)] }, true);
            return 2;
        }
        throw error;
    }
    if (command === 'demo') {
        const demo = await createDemo(root);
        print(json ? demo : `Pending demonstration\nProject: ${demo.directory}\nNothing is active. No model request or Git commit was made.\n\nLaunch in your terminal:\n${demo.launchCommand}\n\nThen review once in pi:\n${demo.reviewCommand}\n\n${demo.nextSteps.join('\n\n')}`, json);
        return 0;
    }
    if (command === 'check') {
        let localDml = false;
        if (existsSync(statePath(root))) {
            const state = new Store(statePath(root));
            try {
                localDml = Boolean(state.get('dml.active'));
            }
            finally {
                state.close();
            }
        }
        if (localDml || existsSync(inside(root, PROGRAM_PATH))) {
            print({ schema: 1, exitCode: 2, errors: ['DML-first trusted-base CI is not implemented; refusing to substitute a legacy catalogue pass'] }, true);
            return 2;
        }
        try {
            const result = await ciCheck(root, v.base, v.head ?? 'HEAD', v['run-checks'] ?? false);
            print(json ? result : renderReceipt(result.receipt) + '\n' + result.errors.join('\n'), json);
            return result.exitCode;
        }
        catch (error) {
            print({ schema: 1, exitCode: 2, errors: [String(error)] }, true);
            return 2;
        }
    }
    if (['approve', 'review', 'teach', 'resume', 'close', 'run-check', 'uninstall'].includes(command))
        trustedTerminal();
    // A hook pins the root and cannot silently adopt a different worktree from payload.cwd.
    const store = new Store(statePath(root));
    let engine;
    let programEngine;
    const programs = new ProgramRepository(root, store);
    try {
        if (command === 'mcp') {
            await serveProposals(programs);
            return 0;
        }
        if (command === 'policy') {
            print(authoringContext(programs), true);
            return 0;
        }
        if (command === 'history') {
            const rows = programs.history();
            print(json ? rows : 'Rule history\n' + (rows.length ? rows.map(row => `${new Date(row.created).toISOString().slice(0, 16)} · ${cleanText(programs.proposal(row.proposal).bundle.candidate.summary, 220)}`).join('\n') : 'No changes confirmed yet.'), json);
            return 0;
        }
        if (command === 'propose') {
            if (!v.proposal)
                throw new Error('Provide --proposal with a workspace-relative candidate JSON file');
            const bytes = readFileSync(inside(root, v.proposal));
            if (bytes.length > 262144)
                throw new Error('Candidate exceeds 256 KiB');
            const proposal = await submitProgram(programs, JSON.parse(bytes.toString('utf8')));
            print({ id: proposal.id, status: proposal.status, revision: proposal.bundle.revision, activated: false, nextStep: `dc-rules review ${proposal.id}` }, true);
            return 0;
        }
        if (command === 'hook') {
            const host = z.enum(['codex', 'claude']).parse(v.host);
            const version = v['host-version'] ?? 'unknown';
            let eventName = '';
            let nativeInput;
            try {
                const raw = JSON.parse(await readStdin());
                nativeInput = raw;
                eventName = typeof raw?.hook_event_name === 'string' ? raw.hook_event_name : '';
                if (gitRoot(raw.cwd) !== root)
                    throw new Error('Native event belongs to another worktree');
                const program = programs.active();
                if (!program && !store.get('policy')) {
                    print({ systemMessage: '[DeepClause] No rules confirmed yet. Use the bundled rules-authoring guidance to propose actual DML; a trusted terminal review is required. No intervention is enabled.' }, true);
                    return 0;
                }
                let selected;
                if (program)
                    selected = programEngine = new ProgramEngine(root, store);
                else
                    selected = engine = new Engine(root, store, new LocalEvaluator(join(dirname(dirname(store.path)), 'runtime')));
                const result = await handleNative(selected, host, version, raw);
                print(result, true);
                return 0;
            }
            catch (error) {
                store.set('degraded:' + host, String(error));
                let covered = false;
                try {
                    const input = nativeInput?.tool_input;
                    if (version === fixtureVersions[host] && input && typeof input === 'object' && !Array.isArray(input)) {
                        const operation = normalizeOperation(root, String(nativeInput?.tool_name ?? ''), input);
                        covered = programs.active()?.candidate.mode === 'guard' ? programs.active()?.candidate.language === 'dml' || operation.kind !== 'read' : coversGuardBoundary(store.activePolicy(), host, operation);
                    }
                }
                catch { }
                print(degradedOutput(eventName, error, covered), true);
                return 0;
            }
        }
        if (command === 'init') {
            const hosts = v.agents ? [...new Set(v.agents.split(',').map(h => Host.parse(h)))] : ['pi'];
            if (hosts.some(host => host !== 'pi'))
                throw new Error('Claude and Codex integrations are TODO; this alpha installs only into pi');
            const plans = await planInstall(root, hosts);
            print(json ? { integrations: plans, policyActivated: false, note: 'Pi only; Claude and Codex integrations remain TODO. No policy is activated.' } : `Installation preview (pi only)\n${plans.map(p => `${p.path}\n${cleanText(String(p.preview), 2000)}\n${p.available ? p.supported ? 'Known pi version found' : 'Pi version not qualified' : 'Pi is not installed'}`).join('\n')}\nNo policy is activated. Native trust/reload and one rule confirmation remain necessary.`, json);
            if (v['dry-run'])
                return 0;
            if (!await confirm('Install only these supported native integrations? Native project trust/reload may still be required.'))
                return 0;
            print(applyInstall(root, plans, store).join('\n'), false);
            print('Installed. No policy was activated. In pi, start/reload and use /dc-rules-active; then teach in normal chat and confirm once. Claude and Codex integrations remain TODO. No separate model configuration is needed.', false);
            return 0;
        }
        if (command === 'review') {
            if (programs.active() && v.proposal)
                throw new Error('Legacy catalogue review cannot replace active DML; use a normal-turn DML proposal based on its current revision');
            const id = args[0] ?? programs.pending().at(-1)?.id;
            if (id && !v.proposal) {
                const result = await programs.review(id, async (view) => {
                    print(`Review · ${view.mode.toUpperCase()}\n${view.summary}\n${view.semantic ? 'May use your current pi model for judgments and agent steps.\n' : ''}${view.contextAccess ? 'CONTEXT ACCESS: active-branch conversation/tool text' + (view.contextAccess.includeSystemPrompt ? ' and system instructions' : '') + '; 128 KiB maximum. DML may expose this data. Privacy/provider hooks are not replayed; do not enable where they are mandatory controls.\n' : view.priorContextAccess ? 'Removes active-branch context access.\n' : ''}${view.legacyReplacement ? 'Replaces the previous rule set; omitted rules will no longer apply.\n' : ''}\nCURRENT CONFIRMED RULES\n${safeCode(view.priorCode || '(none)')}\nWORKING COPY\n${safeCode(view.workingCode || '(none)')}\nPROPOSED RULES\n${safeCode(view.code)}\nLIMITATIONS\n${view.limitations.join('\n')}\nNothing changes until you confirm.`, false);
                    if (view.priorMode && view.priorMode !== view.mode)
                        print(`Mode changes from ${view.priorMode.toUpperCase()} to ${view.mode.toUpperCase()}.`, false);
                    if (view.mode === 'guard')
                        print('Guard may keep an action blocked if its check cannot complete.', false);
                    const yes = await confirm('Apply exactly this DML revision?');
                    return yes ? { decision: 'accept', channel: 'trusted-terminal', eventId: uid() } : undefined;
                });
                print(json ? result : result.status === 'accepted' ? 'Rules updated.' : 'Not applied. Your previous rules are unchanged.', json);
                return 0;
            }
            if (programs.active())
                throw new Error('No pending DML proposal. Teach or adjust a rule in the normal native turn; accepted DML is unchanged.');
            const proposal = v.proposal ? readJson(resolve(v.proposal)) : store.get('proposal');
            if (!proposal)
                throw new Error('No proposal. Run dc-rules init first.');
            await review(root, store, proposal);
            return 0;
        }
        if (command === 'teach') {
            if (programs.active())
                throw new Error('For DML-first policy, teach in the normal native agent turn; do not use the legacy Markdown catalogue wizard');
            trustedTerminal();
            const active = store.activePolicy();
            if (!v.instruction?.trim())
                throw new Error('An explicit --instruction is required');
            const source = v.source ?? 'AGENTS.md';
            if (!source.endsWith('.md'))
                throw new Error('Teach only appends Markdown guidance');
            const path = inside(root, source);
            const before = existsSync(path) ? readFileSync(path, 'utf8') : '';
            const after = before + (before.endsWith('\n') || !before ? '' : '\n') + '- ' + v.instruction.trim() + '\n';
            print({ source, before, after, impact: 'Markdown addition only. Active behavior does not change until a separate trusted rule review.' }, true);
            if (!await confirm('Save exactly this Markdown addition?'))
                return 0;
            if ((existsSync(path) ? readFileSync(path, 'utf8') : '') !== before)
                throw new Error('Source changed during preview');
            if (existsSync(path)) {
                const backups = join(dirname(store.path), 'backups');
                mkdirSync(backups, { recursive: true });
                copyFileSync(path, join(backups, 'source-' + uid() + '.md'));
            }
            mkdirSync(dirname(path), { recursive: true });
            const temp = path + '.' + uid() + '.tmp';
            writeFileSync(temp, after, { flag: 'wx' });
            renameSync(temp, path);
            const sources = [...new Set([...active.rules.flatMap(r => r.sources.map(s => s.path)), source])].map(path => ({ path, hosts: [...new Set(active.rules.flatMap(r => r.hosts))] }));
            store.set('proposal', discover(root, sources));
            print('Saved Markdown and a pending proposal. Run dc-rules review to accept or reject the behavior change.', false);
            return 0;
        }
        if (command === 'status') {
            if (programs.active() || programs.pending().length || !store.get('policy')) {
                const state = programs.status();
                print(json ? { schema: 1, ...state, installations: store.get('installations') ?? [], releaseQualified: false } : statusText(state), json);
                return 0;
            }
            engine = new Engine(root, store);
            const p = store.activePolicy();
            const task = v.task ? store.task(v.task) : store.tasks()[0];
            let receipt;
            let refreshError;
            if (task) {
                try {
                    const result = await engine.handle({ schema: 1, host: Host.parse(task.host), hostVersion: fixtureVersions[Host.parse(task.host)], worktreeId: task.worktreeId, sessionId: task.sessionId, taskId: task.id, turnId: task.turnId, eventId: uid(), phase: 'finish', payload: { cancelled: task.aborted, stopHookActive: true } });
                    receipt = result.receipt;
                }
                catch (error) {
                    refreshError = String(error);
                }
            }
            const data = { schema: 1, policyRevision: p.revision, refreshed: Boolean(receipt), refreshError, drift: engine.drift(), task: task ? { id: task.id, host: task.host, session: task.sessionId, turn: task.turnId, aborted: task.aborted, orphanedCalls: store.orphanCount(task.id) } : null, receipt, unavailable: ['Local hook execution cannot be guaranteed', 'No mandatory sandbox boundary or global compliance score'], installations: store.get('installations') ?? [] };
            print(json ? data : `${p.rules.length} confirmed rules\n${data.drift.join('\n')}\n${receipt ? receiptNotice(receipt) ?? 'Nothing needs attention in this local assessment.' : refreshError ? cleanText(refreshError) : 'No local assessment yet.'}`, json);
            return 0;
        }
        if (command === 'explain') {
            if (programs.active()) {
                const program = programs.active();
                print(json ? { schema: 1, program, note: 'DML assessments are not independent test or approval evidence.' } : `Confirmed rules · ${program.candidate.mode.toUpperCase()}\n${program.candidate.summary}\n\n${safeCode(program.candidate.code)}\nLimitations\n${program.candidate.limitations.join('\n')}`, json);
                return 0;
            }
            const p = store.activePolicy();
            const rule = p.rules.find(r => r.id === args[0]);
            if (!rule)
                throw new Error('Rule not found');
            const check = rule.template === 'check_after_change.v1' ? p.checks.find(c => c.id === rule.checkId) : undefined;
            print({ schema: 1, revision: p.revision, rule, check, wording: 'Source discovery is not proof of native loading. Checks are snapshot-specific local observations.', limits: rule.template === 'protected_paths.v1' ? 'No net change is weaker than never edited.' : 'Only the documented direct operations and evidence are covered.' }, json);
            return 0;
        }
        if (command === 'doctor') {
            const hosts = await Promise.all(['codex', 'claude', 'pi'].map(async (host) => {
                const probe = await probeHost(host);
                const sandbox = host === 'codex' && probe.available && probe.supported ? await diagnoseCodexSandbox(root) : undefined;
                return { host, ...probe, fixtureVersion: fixtureVersions[host], sandbox, degraded: store.get('degraded:' + host), delivery: ['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'Stop'].map(name => ({ boundary: name, lastObserved: store.get(`delivery:${host}:${name}`) ?? null })), liveDenialVerified: false };
            }));
            engine = new Engine(root, store);
            let sdk;
            const started = performance.now();
            try {
                const rows = await engine.evaluator.evaluate([[0, 1, 1, 1, 3], [1, 3, 2, 1, 5]]);
                sdk = { ok: true, version: '0.7.2', coldMs: performance.now() - started, selfTest: rows, note: 'Internal self-test, not proof of host hook delivery' };
            }
            catch (error) {
                sdk = { ok: false, error: String(error) };
            }
            let policy;
            try {
                policy = programs.active() ? { kind: 'readable-dml', ...programs.status() } : { kind: 'legacy-template', revision: store.activePolicy().revision, drift: engine.drift() };
            }
            catch (error) {
                policy = { error: String(error) };
            }
            print(json ? { schema: 1, node: process.version, worktree: root, state: store.path, lock: LOCK_PATH, sqlite: store.db.prepare('SELECT sqlite_version() version').get(), sdk, hosts, policy, releaseStatus: 'NOT RELEASE-QUALIFIED: live three-host smoke tests and paired pilot measurements required' } : `Diagnostics\nRuntime self-test: ${sdk.ok ? 'passed' : 'unavailable'}\n${hosts.map(h => `${h.host}: ${h.available ? h.supported ? 'supported version found' : 'version not qualified' : 'not installed'}${h.sandbox ? ' · sandbox ' + h.sandbox.status : ''}${h.degraded ? ' · needs attention: ' + cleanText(String(h.degraded), 200) : ''}`).join('\n')}\nThese probes do not certify live interception or human confirmation.`, json);
            const sandboxUnavailable = hosts.some(host => host.sandbox && !['ready', 'not-applicable'].includes(host.sandbox.status));
            return sdk.ok && !sandboxUnavailable ? 0 : 2;
        }
        if (command === 'approve') {
            if (store.get('dml.approval:' + (args[0] ?? ''))) {
                programEngine = new ProgramEngine(root, store);
                const request = programEngine.approval(args[0]);
                print(request, true);
                if (await confirm('Approve this exact DML-requested operation once? Native permissions still apply.'))
                    programEngine.approve(request.id);
                return 0;
            }
            trustedTerminal();
            const request = store.approvalRequest(args[0] ?? '');
            print(request, true);
            if (await confirm('Approve this exact operation once? Native host permission checks still apply.'))
                store.approve(request.id);
            return 0;
        }
        if (command === 'run-check') {
            if (programs.active())
                throw new Error('Accumulated trusted check evidence is not implemented for new DML; this legacy runner cannot create a new-DML fresh receipt');
            trustedTerminal();
            const task = selectTask(store, v.task);
            const policy = store.activePolicy();
            if (task.revision !== policy.revision)
                throw new Error('Task revision requires resume');
            const check = policy.checks.find(c => c.id === args[0]);
            if (!check)
                throw new Error('Check not registered');
            print(check, true);
            if (!await confirm('Run this reviewed command with your current terminal privileges? Use isolated CI for untrusted code.'))
                return 0;
            const evidence = await runCheck(root, task.id, policy, check);
            store.addEvidence(evidence);
            print(evidence, json);
            return evidence.status === 'passed' ? 0 : evidence.status === 'failed' ? 1 : 2;
        }
        if (command === 'resume') {
            if (programs.active()) {
                const host = Host.parse(v.host);
                if (!v.session)
                    throw new Error('Explicit --session required');
                programEngine = new ProgramEngine(root, store);
                if (await confirm('Resume this DML task without transferring approvals or resetting the repair budget?'))
                    print(programEngine.resume(args[0] ?? '', v.session, host), true);
                return 0;
            }
            trustedTerminal();
            const host = Host.parse(v.host);
            if (!v.session)
                throw new Error('Explicit --session required');
            engine = new Engine(root, store);
            const task = store.task(args[0] ?? '');
            if (!task)
                throw new Error('Task not found');
            print({ taskId: task.id, outstanding: task.touched, newHost: host, newSession: v.session }, true);
            if (await confirm('Resume while invalidating previous one-use approval bindings?'))
                print(engine.resume(task.id, v.session, host), json);
            return 0;
        }
        if (command === 'close') {
            trustedTerminal();
            const task = selectTask(store, args[0]);
            print(store.get('receipt:' + task.id) ?? { taskId: task.id, outcome: 'unknown' }, true);
            if (await confirm('Close this task as an explicit handoff? Unresolved evidence stays in history.')) {
                task.aborted = true;
                task.sessionId = 'closed:' + uid();
                store.saveTask(task);
            }
            return 0;
        }
        if (command === 'uninstall') {
            trustedTerminal();
            if (!await confirm('Remove only integration entries owned by dc-rules? Reviewed project files and history remain.'))
                return 0;
            print(uninstall(root, store), json);
            if (v.purge && await confirm('Separately delete local task history, evidence and approvals? Backups and reviewed project files remain.')) {
                store.db.exec('DELETE FROM tasks; DELETE FROM evidence; DELETE FROM approvals; DELETE FROM requests; DELETE FROM calls; DELETE FROM events; DELETE FROM leases;');
                for (const r of store.db.prepare('SELECT key FROM meta').all())
                    if (r.key.startsWith('receipt:'))
                        store.db.prepare('DELETE FROM meta WHERE key=?').run(r.key);
            }
            return 0;
        }
        throw new Error('Unknown command: ' + command);
    }
    finally {
        engine?.close();
        programEngine?.close();
        store.close();
    }
}
//# sourceMappingURL=index.js.map