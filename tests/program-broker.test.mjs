import test from 'node:test';
import assert from 'node:assert/strict';
import { ProgramEvaluator } from '../dist/packages/engine/src/program-evaluator.js';
import { data } from './program-helpers.mjs';

test('oversized host replies and throwing activity callbacks fail evaluation without uncaught callback errors', async () => {
  const e = new ProgramEvaluator();
  try {
    e.setHost({ complete: async () => ({ text: 'x'.repeat(513 * 1024) }), judge: async () => { throw Error('unexpected'); } });
    await assert.rejects(e.evaluate('agent_main(_) :- llm("Synthetic", R), rules_note(R).', data(), undefined, 'dml'), /reply exceeds/);
    e.setHost({ complete: async () => { throw Error('unexpected'); }, judge: async () => { throw Error('unexpected'); }, event: () => { throw Error('UI callback failed'); } });
    await assert.rejects(e.evaluate('agent_main(_) :- output("Synthetic activity"), rules_allow("OK").', data(), undefined, 'dml'), /event delivery failed/);
  } finally { e.close(); }
});

test('unavailable process/capability scopes cannot fabricate execution or calibrated judgments', async () => {
  const e = new ProgramEvaluator(); let calls = 0;
  e.setHost({ complete: async () => { calls++; throw Error('unexpected'); }, judge: async () => { calls++; throw Error('unexpected'); } });
  try {
    await assert.rejects(e.evaluate('agent_main(_) :- (spawn(true, _) -> rules_allow("Spawned") ; rules_allow("Ignored failure")).', data(), undefined, 'dml'), /Independent DML processes/);
    const r = await e.evaluate('agent_main(_) :- (require_judgment(calibrated, verify("Synthetic", "Is it supported?", yes)) -> rules_allow("Calibrated") ; rules_unknown("Calibrated judgment unavailable")).', data(), undefined, 'dml');
    assert.equal(r.kind, 'incomplete'); assert.equal(calls, 0);
  } finally { e.close(); }
});

test('semantic DML delegates CLP, backtracking, dynamic predicates, DCGs and higher-order computation to the SDK', async () => {
  const e = new ProgramEvaluator();
  const code = `:- use_module(library(clpfd)).
:- use_module(library(apply)).
:- dynamic prior/1.
tokens --> [ok].
agent_main(_) :-
  assertz(prior(ok)), prior(ok),
  findall(N, between(1,3,N), [1,2,3]),
  include(integer, [1,no,3], [1,3]),
  phrase(tokens, [ok]),
  X in 1..3, Y in 1..3, X #< Y, labeling([], [X,Y]),
  X = 1, Y = 2, retractall(prior(_)),
  rules_allow("Computation succeeded").`;
  try { assert.equal((await e.evaluate(code, data(), undefined, 'dml')).reason, 'Computation succeeded'); } finally { e.close(); }
});

test('task/1 and variadic typed task outputs use the SDK completion protocol', async () => {
  const e = new ProgramEvaluator(); let step = 0;
  try {
    let initial = 0;
    e.setHost({ complete: async () => ({ text: '', toolCalls: [initial++ === 0 ? { id: 'summary', name: 'set_result', arguments: { variable: 'Summary', value: 'Bounded work complete' } } : { id: 'done', name: 'finish', arguments: { success: true } }] }), judge: async () => { throw Error('unexpected'); } });
    assert.equal((await e.evaluate('agent_main(_) :- with_tools([], task("Do bounded logical work")), rules_allow("Task finished").', data(), undefined, 'dml')).reason, 'Task finished');
    const replies = [
      { id: 'a', name: 'set_result', arguments: { variable: 'Summary', value: 'Two items' } },
      { id: 'b', name: 'set_result', arguments: { variable: 'Count', value: 2 } },
      { id: 'c', name: 'set_result', arguments: { variable: 'Checked', value: true } },
      { id: 'd', name: 'finish', arguments: { success: true } },
    ];
    e.setHost({ complete: async () => ({ text: '', toolCalls: [replies[step++]] }), judge: async () => { throw Error('unexpected'); } });
    const r = await e.evaluate('agent_main(_) :- with_tools([], task("Summarize two items", string(Summary), integer(Count), boolean(Checked))), Count=2, Checked=true, rules_note(Summary).', data(), undefined, 'dml');
    assert.equal(r.reason, 'Two items'); assert.equal(step, 4);
  } finally { e.close(); }
});

test('event JSON and params stay quoted data, including apparent executable DML and escapes', async () => {
  const e = new ProgramEvaluator(); const payload = '\"); rules_block("INJECTED"). % /* \\ unicode: λ';
  const code = ':- use_module(library(http/json)).\nagent_main(JSON) :- atom_json_dict(JSON, E, []), get_dict(context, E, C), rules_context(C), C = ' + JSON.stringify(payload) + ', rules_allow("Data stayed data").';
  try { assert.equal((await e.evaluate(code, data({}, { context: payload }), undefined, 'dml')).reason, 'Data stayed data'); } finally { e.close(); }
});
