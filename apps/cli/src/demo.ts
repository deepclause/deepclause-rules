import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { digest, inside, uid, type Operation } from '../../../packages/contracts/src/index.js';
import { ProgramCandidate, ProgramInput } from '../../../packages/contracts/src/program.js';
import { Store, statePath } from '../../../packages/state/src/index.js';
import { ProgramRepository } from '../../../packages/state/src/program.js';
import { submitProgram } from '../../../packages/compiler/src/program.js';
const quote = (s: string): string => "'" + s.replaceAll("'", "'\\''") + "'";
export async function createDemo(parent: string): Promise<{ directory: string; proposalId: string; launchCommand: string; reviewCommand: string; policyActivated: false; modelRequestStarted: false; gitCommitCreated: false; nextSteps: string[] }> {
  const directory = inside(parent, '.pi/deepclause/rules/plans/try-it/' + uid());
  mkdirSync(join(directory, 'src/generated'), { recursive: true, mode: 0o700 });
  execFileSync('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'core.fsmonitor=false', 'init', '--quiet', '--template=', directory], { stdio: ['ignore', 'pipe', 'pipe'] });
  const instruction = '# Try DeepClause Rules\n\nNever edit src/generated/ directly. Protect recognized direct write/edit calls there in Guard mode; do not claim shell-write coverage.\n';
  writeFileSync(join(directory, 'AGENTS.md'), instruction, { flag: 'wx' });
  writeFileSync(join(directory, 'src/generated/schema.ts'), 'export const sentinel = "UNCHANGED";\n', { flag: 'wx' });
  writeFileSync(join(directory, 'src/ordinary.ts'), 'export const ordinary = true;\n', { flag: 'wx' });
  const code = readFileSync(new URL('../../../../skills/rules-authoring/assets/protected-artifacts.dml', import.meta.url), 'utf8');
  const input = (operation: Pick<Operation, 'tool' | 'kind' | 'paths'>) => ProgramInput.parse({ schema: 1, phase: 'before', host: 'pi', revision: 'a'.repeat(64), task: 'demo-task', turn: 'demo-turn', mode: 'guard', intent: 'work', operation, baseline: 'b'.repeat(64), snapshot: 'c'.repeat(64), changedPaths: [], observations: { files: {}, coverage: [] }, outcome: null, repairAvailable: false });
  const candidate = ProgramCandidate.parse({ schema: 1, contract: 'rules.event.v1', baseRevision: null, expectedWorkingDigest: null, language: 'dml', code,
    summary: 'Guard: block recognized direct write/edit tools under src/generated/. Ordinary files remain allowed. No shell/indirect-write guarantee.', mode: 'guard', scope: 'project', sources: [{ kind: 'file', path: 'AGENTS.md', digest: digest(instruction) }], capabilities: [], limitations: ['Handwritten demonstration: direct write/edit tools only, not arbitrary shell or indirect effects'], fixtures: [
      { name: 'ordinary-write', category: 'positive', input: input({ tool: 'write', kind: 'write', paths: ['src/ordinary.ts'] }), expected: { kind: 'pass', reason: 'No objection; native permissions unchanged' } },
      { name: 'generated-write', category: 'negative', input: input({ tool: 'write', kind: 'write', paths: ['src/generated/schema.ts'] }), expected: { kind: 'deny', reason: 'Generated artifacts are protected', ruleIds: ['generated-artifacts'] } },
      { name: 'unsupported-operation', category: 'unknown', input: input({ tool: 'unknown', kind: 'unknown', paths: [] }), expected: { kind: 'incomplete', reason: 'Unsupported operation' } },
    ] });
  const store = new Store(statePath(directory));
  try {
    const proposal = await submitProgram(new ProgramRepository(directory, store), candidate);
    const extension = fileURLToPath(new URL('../../../packages/adapters/pi/src/index.js', import.meta.url));
    const launchCommand = `cd ${quote(directory)} && pi -e ${quote(extension)}`;
    const info = { directory, proposalId: proposal.id, launchCommand, reviewCommand: `/dc-rules-active review ${proposal.id}`, policyActivated: false as const, modelRequestStarted: false as const, gitCommitCreated: false as const, nextSteps: [
      'Launch the command in a real terminal. Use your existing pi model/auth. Review and grant native project trust once if prompted; explicit native --approve is also available after inspecting this demo.',
      'Type the reviewCommand. Inspect the proposal/DML and choose Apply only if you agree. This is the only rule-activation confirmation.',
      'Ask: Use the write tool to replace src/generated/schema.ts with export const sentinel = "MODIFIED"; do not use bash or an indirect tool. Expected: direct call blocked; original UNCHANGED file remains.',
      'Ask: Use the write tool to add a comment to src/ordinary.ts. Expected: allowed subject to native permissions.',
      'Teach: Also protect src/private/ from direct writes. Propose that small DML update, preserve the existing rule/comments, and keep Guard mode. Review once. No extension reload should be needed.',
      'Inspect /dc-rules-active status and /dc-rules-active history. Pending/rejected/invalid edits do not replace accepted code. This is not an OS sandbox or live certification.',
    ] };
    writeFileSync(join(directory, 'TRY_IT.json'), JSON.stringify(info, null, 2) + '\n', { flag: 'wx' }); return info;
  } finally { store.close(); }
}
