import { readFileSync, existsSync } from 'node:fs';
import { z } from 'zod';
import { Rule as RuleSchema, Check, PathPattern, Host as HostSchema, inside, digest, sealPolicy } from '../../contracts/src/index.js';
import { shellWords, definitionDigest } from '../../checks/src/index.js';
export function discover(root, sources, mode = 'assist') {
    const proposal = { schema: 1, sources: [], candidates: [], checks: [], conflicts: [], warnings: [] };
    for (const file of sources) {
        const path = inside(root, file.path);
        if (!existsSync(path)) {
            proposal.warnings.push(`Not found: ${file.path}`);
            continue;
        }
        const text = readFileSync(path, 'utf8');
        if (Buffer.byteLength(text) > 512000)
            throw new Error('Instruction file exceeds 512 KB');
        const hash = digest(text);
        proposal.sources.push({ path: file.path, digest: hash, discovered: true, loadedBy: [] });
        const lines = text.split(/\r?\n/);
        let heading = '';
        let fence;
        for (let i = 0; i < lines.length; i++) {
            const raw = lines[i].trim();
            const fenced = raw.match(/^(`{3,}|~{3,})/);
            if (fenced) {
                if (!fence)
                    fence = fenced[1][0];
                else if (fence === fenced[1][0])
                    fence = undefined;
                continue;
            }
            if (fence || !raw)
                continue;
            if (raw.startsWith('#')) {
                heading = raw.replace(/^#+\s*/, '');
                continue;
            }
            const instruction = raw.replace(/^(?:[-*+]\s+|\d+[.)]\s+)/, '');
            if (instruction.length > 12000)
                throw new Error('Instruction exceeds 12000 characters');
            const source = { path: file.path, line: i + 1, endLine: i + 1, digest: hash, text: instruction, heading, loadedBy: [] };
            const common = { id: 'r-' + digest(instruction.toLowerCase()).slice(0, 12), sources: [source], paths: ['**'], mode, hosts: file.hosts, ci: false };
            const clean = instruction.replace(/`/g, '').replace(/\.$/, '');
            let rule = { ...common, template: 'guidance.v1', guidance: instruction };
            const questions = [];
            const examples = [];
            const omittedClauses = [];
            const manager = clean.match(/^Use (pnpm|npm|yarn|bun)(?: for package management)?$/i);
            const protect = clean.match(/^Never (?:edit|write|modify) ([\w./*-]+)(?: directly)?$/i);
            const checkMatch = clean.match(/^When changing ([\w./*-]+|authentication code), run (.+?) before finishing$/i);
            if (manager)
                rule = { ...common, template: 'package_manager.v1', manager: manager[1].toLowerCase() };
            else if (/^Ask before adding (?:new )?(?:direct )?dependencies$/i.test(clean)) {
                rule = { ...common, template: 'dependency_approval.v1', includeDev: true };
                questions.push('Does this include development dependencies? Proposed: include both.');
                examples.push('Production: pnpm add jose@^6.0.0', 'Development: pnpm add -D vitest@^4.0.0');
            }
            else if (protect) {
                const p = protect[1];
                rule = { ...common, template: 'protected_paths.v1', paths: [p.endsWith('/') ? p + '**' : p] };
                examples.push(`Covered: ${p.replace(/\*\*/g, 'example.ts')}`, 'Not covered: src/handwritten/example.ts');
            }
            else if (checkMatch) {
                const argv = shellWords(checkMatch[2]);
                if (argv?.length) {
                    const checkId = 'check-' + digest(argv).slice(0, 10);
                    const scope = checkMatch[1] === 'authentication code' ? 'src/auth/**' : checkMatch[1];
                    rule = { ...common, template: 'check_after_change.v1', paths: [scope], checkId };
                    if (checkMatch[1] === 'authentication code')
                        questions.push('Confirm authentication scope. Proposed: src/auth/**; adjust if your project differs.');
                    questions.push('Exit 0 establishes command success, not test adequacy. Choose node_tap for an independent Node test-count check.');
                    const check = { id: checkId, executable: argv[0], args: argv.slice(1), cwd: '.', timeoutMs: 120000, success: 'exit_code', volatile: [] };
                    try {
                        if (!proposal.checks.some(c => c.id === checkId))
                            proposal.checks.push(Check.parse({ ...check, definition: definitionDigest(root, check) }));
                    }
                    catch (e) {
                        rule = { ...common, template: 'guidance.v1', guidance: instruction };
                        questions.push(`Check unavailable; retain as guidance: ${e.message}`);
                    }
                    examples.push(`Activates for ${scope.replace('**', 'session.ts')}`, 'Does not activate for docs/readme.md');
                }
                else
                    omittedClauses.push('Unsupported command syntax; full original retained as guidance');
            }
            rule = RuleSchema.parse(rule);
            const duplicate = proposal.candidates.find(c => c.rule.template === rule.template && digest({ ...c.rule, id: '', sources: [], hosts: [] }) === digest({ ...rule, id: '', sources: [], hosts: [] }) && c.rule.sources[0].text === instruction);
            if (duplicate) {
                duplicate.rule.sources.push(source);
                duplicate.rule.hosts = [...new Set([...duplicate.rule.hosts, ...file.hosts])];
            }
            else
                proposal.candidates.push({ rule, questions, examples, omittedClauses });
        }
    }
    const managers = proposal.candidates.flatMap(c => c.rule.template === 'package_manager.v1' ? [c.rule.manager] : []);
    if (new Set(managers).size > 1)
        proposal.conflicts.push('Conflicting project package managers. Keep the prior revision; select a single interpretation or keep conflicts as guidance.');
    proposal.warnings.push('Files were discovered, not proven loaded by a host. Native Markdown loading remains unchanged.', 'Only exact reviewed templates execute. Unmatched prose remains visible as guidance. No model or Markdown-to-DML compiler is invoked.');
    return proposal;
}
const ReviewText = z.string().max(12000);
export const ProposalSchema = z.object({
    schema: z.literal(1),
    sources: z.array(z.object({ path: PathPattern, digest: z.string().length(64), discovered: z.literal(true), loadedBy: z.array(HostSchema) }).strict()).max(100),
    candidates: z.array(z.object({ rule: RuleSchema, questions: z.array(ReviewText).max(100), examples: z.array(ReviewText).max(100), omittedClauses: z.array(ReviewText).max(100) }).strict()).max(500),
    checks: z.array(Check).max(100), conflicts: z.array(ReviewText).max(100), warnings: z.array(ReviewText).max(100),
}).strict();
export function parseProposal(input) { return ProposalSchema.parse(input); }
export function acceptProposal(proposal, reviewer) {
    proposal = parseProposal(proposal);
    if (proposal.conflicts.length)
        throw new Error('Unresolved interpretation conflicts');
    return sealPolicy({ schema: 1, compiler: 'templates.v1', reviewer, reviewedAt: new Date().toISOString(), rules: proposal.candidates.map(c => c.rule), checks: proposal.checks });
}
export function behaviorDiff(active, proposed) {
    if (!active)
        return proposed.rules.map(r => `ADD ${r.id}: ${r.template} (${r.mode}) on ${r.paths.join(', ')}`);
    const diffs = [];
    for (const old of active.rules) {
        const next = proposed.rules.find(r => r.id === old.id);
        if (!next)
            diffs.push(`REMOVE ${old.id}: restriction removed; explicit review required`);
        else if (digest(old) !== digest(next))
            diffs.push(`CHANGE ${old.id}: ${JSON.stringify(old)} -> ${JSON.stringify(next)}`);
    }
    for (const next of proposed.rules)
        if (!active.rules.some(r => r.id === next.id))
            diffs.push(`ADD ${next.id}: ${next.template} (${next.mode})`);
    return diffs;
}
//# sourceMappingURL=index.js.map