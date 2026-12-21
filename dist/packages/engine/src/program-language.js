// Small DML conveniences. Event transport stays internal; policies need not manipulate JSON.
export const RULES_PRELUDE = `
:- use_module(library(http/json)).
rules_phase(Phase) :- param(phase, Phase).
rules_tool(Tool) :- param(tool, Tool).
rules_kind(Kind) :- param(kind, Kind).
rules_path(Path) :- param(paths, Paths), member(Path, Paths).
rules_operation_gap(Gap) :- param(operation_gaps, Gaps), member(Gap, Gaps).
rules_intent(Intent) :- param(intent, Intent).
rules_event(Event) :- param(event, Event).
rules_context(Context) :- param(context, Context).
rules_session_context(Context) :- param(session_context, Context).
rules_session_context_complete :- rules_session_context(Context), get_dict(coverage, Context, Coverage), get_dict(status, Coverage, "complete").
rules_observed_path(Path) :- param(observed_paths, Paths), member(Path, Paths).
rules_follow_up_available :- param(follow_up_available, true).
rules_allow(Reason) :- rules_result("pass", Reason).
rules_block(Reason) :- rules_result("deny", Reason).
rules_note(Reason) :- rules_result("advise", Reason).
rules_unknown(Reason) :- rules_result("incomplete", Reason).
rules_ask(Reason) :- rules_result("approval", Reason).
rules_require(Instruction) :- rules_result("continue", Instruction).
rules_block(Reason, RuleIds) :- rules_result("deny", Reason, RuleIds).
rules_result(Kind, Reason) :- rules_result(Kind, Reason, []).
rules_result(Kind, Reason, RuleIds) :- atom_json_dict(JSON, result{kind:Kind,reason:Reason,ruleIds:RuleIds}, []), answer(JSON).
`;
//# sourceMappingURL=program-language.js.map