import { ProgramInput, ProgramResult } from '../dist/packages/contracts/src/program.js';
export const program = `:- use_module(library(http/json)).
% A new domain predicate, not a TypeScript rule-family selector.
protected_artifact(Path) :- string_concat("src/generated/", _, Path).
agent_main(JSON) :-
    atom_json_dict(JSON, E, []),
    ( get_dict(phase, E, "before"), get_dict(operation, E, O), is_dict(O)
    -> ( get_dict(kind, O, "unknown")
       -> R = result{kind:"incomplete",reason:"Unsupported operation"}
       ; (get_dict(kind, O, "write"), get_dict(paths, O, Paths), member(Path, Paths), protected_artifact(Path))
       -> R = result{kind:"deny",reason:"Generated artifacts are protected",ruleIds:["generated-artifacts"]}
       ; R = result{kind:"pass",reason:"No objection; native permissions unchanged"})
    ; R = result{kind:"pass",reason:"No objection; native permissions unchanged"}
    ),
    atom_json_dict(Answer, R, []), answer(Answer).
`;
export function data(operation, extra = {}) {
  return ProgramInput.parse({ schema: 1, phase: 'before', host: 'pi', revision: 'a'.repeat(64), task: 'fixture-task', turn: 'fixture-turn', mode: 'guard', intent: 'work', operation: { tool: 'write', kind: 'write', paths: ['src/normal.ts'], ...operation }, baseline: 'b'.repeat(64), snapshot: 'c'.repeat(64), changedPaths: [], observations: { files: {}, coverage: [] }, outcome: null, repairAvailable: false, ...extra });
}
export const outcome = (kind, reason, ruleIds = []) => ProgramResult.parse({ kind, reason, ruleIds });
export function candidate(f, repo, overrides = {}) {
  return { schema: 1, contract: 'rules.event.v1', baseRevision: repo.active()?.revision ?? null, baseLegacyRevision: repo.active() ? null : repo.store.get('policy')?.revision ?? null, expectedWorkingDigest: repo.working()?.digest ?? null, code: repo.working()?.code ?? program,
    summary: 'Block recognized direct writes under src/generated/; other tools retain native permissions. This replaces any previous template policy.', mode: 'guard', scope: 'project', sources: [{ kind: 'file', path: 'AGENTS.md', digest: f.source(1).digest }], limitations: ['Direct writes only; arbitrary shell writes and restored edits are not covered'], capabilities: [],
    fixtures: [
      { name: 'ordinary-write', category: 'positive', input: data(), expected: outcome('pass', 'No objection; native permissions unchanged') },
      { name: 'generated-write', category: 'negative', input: data({ paths: ['src/generated/schema.ts'] }), expected: outcome('deny', 'Generated artifacts are protected', ['generated-artifacts']) },
      { name: 'unsupported-tool', category: 'unknown', input: data({ kind: 'unknown', paths: [] }), expected: outcome('incomplete', 'Unsupported operation') },
    ], ...overrides,
  };
}
export const accept = async () => ({ decision: 'accept', channel: 'pi-tui', eventId: 'fixture-human-input' });
