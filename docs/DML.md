# DML language, behavior and host profile

DeepClause Rules uses the published **SDK 0.7.2** for DML execution, rather than translating business rules into TypeScript rule families. This is a language-wide execution path under a **restricted host profile**, not a promise that every SDK host capability is available. Existing archived deterministic bundles retain their original contract until a reviewed change.

## Supported language and scopes

| Feature | Support in this pi integration |
|---|---|
| Prolog clauses, alternatives, backtracking, higher-order computation, dynamic predicates and DCGs | SDK semantics; selected standard-library imports; resource bounded |
| CLP(FD), CLP(Q), CLP(R) | SDK libraries; bound domains/search before labeling |
| `task/N`, typed results and DML-defined `tool/3` | Bounded SDK agent loops; no implicit native tools |
| `prompt/N`, `llm/2`, memory/context predicates | SDK semantics through the selected-model backend |
| `choose/4`, `rate/4`, `verify/3`, `probability/3`, `holds`, `judge/2` | Same pi model; self-reported assessments, not calibrated proof |
| `with_tools/2`, `without_tools/2` | Scope DML-local tool catalogs, not pi's native registry |
| `with_fresh_memory/1` | Scoped SDK conversation memory; tested restoration |
| `with_model/2` | Resolves the currently selected pi model; `"pi-active"` is the portable alias |
| `with_reasoning(Goal, Level)` | Goal first; forwards supported pi reasoning settings, otherwise explicit unsupported-level errors |
| `with_judgment(Backend, Goal)` | `pi` and `llm` select the injected judge, not another account |
| `require_judgment(Capability, Goal)` | Truthful capability checks; no fabricated calibrated/confidence/independence guarantees |
| `with_recipe(Goal, Name)` | Exact-name recipe declared in this policy; no host/library/network lookup |
| Forms, media/images, downloads/HTML, suspension | Not adapted at this boundary; fail explicitly |
| Independently spawned DML processes, arbitrary shell/native registry/repository reads | No supported host bridge; denied rather than silently falling back |

The SDK's `createDeepClause` API in 0.7.2 does not expose a model resolver. Semantic Rules therefore use its public `DMLSession` execution-module API in the private worker, disposing each module without history/persistence. No separate durable DeepClause conversation, authoring session or credential owner is created. Pi remains the session owner. The archived runtime continues to use its previous SDK entry path.

Initialization/compiler hooks and file-loading directives are rejected before validation; selected library imports and static declarations are allowed. This is not unrestricted SWI-Prolog or a hostile-code sandbox. Quoted predicate heads/custom load-time syntax are outside this conservative loading profile. Ordinary quoted data is supported. Do not turn these checks into a claim of OS/network confinement.

## Readable helpers

Programs enter at `agent_main(_)` and emit exactly one decision. JSON transport is internal.

| Predicate | Meaning |
|---|---|
| `rules_phase(Phase)` | `"request"`, `"before"`, `"after"`, `"finish"`, etc. |
| `rules_kind(Kind)` | Normalized `"read"`, `"write"`, `"command"`, `"dependency"`, `"unknown"` |
| `rules_tool(Tool)` | Proposed native tool name, empty outside before |
| `rules_path(Path)` | Recognized operation targets, not file enumeration/content |
| `rules_operation_gap(Gap)` | Known limitations of the current normalized operation |
| `rules_intent(Intent)` | Coarse conservative intent hint; not completion evidence |
| `rules_context(Context)` | At most 16,000 characters of current request/proposed arguments; untrusted data |
| `rules_event(Event)` | Advanced typed event data; no implicit repository read |
| `rules_observed_path(Path)` | Bounded successful paired write-tool target observations for this turn |
| `rules_follow_up_available` | A normal-agent finish follow-up is currently eligible and unspent |

Finish with `rules_allow(Reason)`, `rules_block(Reason)`, `rules_note(Reason)`, `rules_unknown(Reason)`, `rules_ask(Reason)`, or `rules_require(Instruction)`. Reasons are at most 1,600 characters. `rules_block(Reason, RuleIds)` preserves IDs when needed. Advanced callers may still emit the `rules.event.v1` result; plain text answers are advice, not inferred blocking or permission.

- **Guard:** covered denials/permissions block; semantic before-boundary unknown/incomplete results also defer the action, including reads, without alleging a violation.
- **Assist:** advises rather than denies or grants authoritative permission. One eligible finish follow-up may still be requested.
- **Observe:** does not intervene or inject behavioral instructions.

A pass never grants native permission. Unknown routes cannot acquire a falsely scoped one-use permission. Supported TUI permission uses **Allow once · Keep blocked · View action** and rechecks revision/session/turn/call plus the original semantic native-input fingerprint after review. A changed body at the same path must be reviewed again. Another native policy/extension may still deny execution.

## Always / never / when behavior

Literal facts teach the ordinary pi agent reviewed behavior before its next normal user/custom turn:

```prolog
rules_instruction("Always explain significant trade-offs before implementation.").
rules_instruction("When changing a public API, explain compatibility and update its documentation.").
rules_instruction("Never invent test results or human approval.").
agent_main(_) :- rules_allow("No additional action gate").
```

These are agent guidance, not a deterministic output filter. They do not start an extra SDK model call. Conditions in the text are interpreted by the normal agent; mechanically verified conditions belong in runtime DML. Pause and Observe suppress injection. Instructions are shown in review, stored with the exact accepted source and subject to higher-priority instructions/native permissions.

Use double-quoted JSON-compatible literal facts: at most 16 instructions, 1,600 characters each and 8,000 combined. Computed `rules_instruction/1` definitions are rejected rather than silently ignored. Literal `rules_recipe("short-slug", "context").` facts supply at most 16 policy-owned recipes. The sole internal `consult_recipes` tool reads those immutable in-memory declarations by exact name; it does not access the checkout or pi tools. Missing recipes fail explicitly.

For conditional follow-up, combine finish-time `rules_observed_path`, `rules_follow_up_available` and `rules_require`. At most one continuation is requested per eligible work turn; cancellation/question/handoff/unknown intent or a spent budget must become an honest notice instead of a loop. The normal pi agent performs any follow-up with its normal approvals. The hook does not run a repository check.

Observed paths mean an allowed write-tool call had a matching result reporting no error/cancellation/nonzero exit. At most 200 paths of 512 characters are retained per turn; coverage limits are reported. This is **not** a diff, proof of changed bytes, a never-edited guarantee, documentation quality, shell effects or independent test evidence. Failed, blocked, orphaned and cancelled calls do not establish these observations.

See the [cookbook](../skills/rules-authoring/examples/README.md) for complete programs, combinations and guard/guidance distinctions.

## Semantic work

Use literal Prolog for path/shape/arithmetic checks. Put interpretation behind a relevant phase/kind/path gate. Typed task/prompt outputs require SDK `set_result` and `finish`; prose alone does not finish the protocol. A `task` can loop over explicitly named DML-local tools, not the native registry. The task-review cookbook example exercises tool, memory, model, reasoning and recipe scopes with an actual tool call.

All model work uses `ctx.modelRegistry.streamSimple`, selected pi model/authentication, native base instructions, cancellation, streaming and `pi.appendUsage`. No key/provider/environment wizard or foreign-model fallback exists. `with_model` cannot change the user's account/model; use pi `/model`. Validation uses only declared `modelReplies`/`judgeReplies` and retained regressions, never live inference. It checks synthetic control flow, not accuracy, calibration, prompt-injection resistance, genuine consent or native interception.

**Provider-hook compatibility limit:** these are registry/library model calls, not main-agent requests. Registered providers/authentication are reused, but main-agent `context`, `before_provider_request`, header/response hooks are not automatically replayed by this bridge. Do not enable semantic policies where those main-agent hooks are a required privacy/security boundary. That integration needs additional qualification/adaptation; do not infer blanket extension-policy equivalence. Normal native tool hooks and approvals are not removed or overridden.

Model work begins at cancellable active boundaries, not undefined-signal pre-run bootstrap. Session/branch changes abort brokerage and prevent stale usage/UI/permission publication. Model results never become human consent or proof a process ran.

## Internal state and limits

Accepted code/history/pin, source/base/working identities and one-use dispatch records remain necessary protections against stale reviews, unconfirmed saves and concurrent edits. Working publication preserves prior bytes/racing saves. These identities are not a user authoring form.

Semantic baseline/snapshot fields are event markers, not filesystem evidence; `observations.files`/`changedPaths` do not supply snapshots. Paired bounded write-target observations are separate. Archived deterministic code keeps its old snapshot contract. An explicit restoration after an event-only baseline starts snapshot tracking now and reports earlier task changes as unobserved, rather than inventing a baseline. Runtime/mode changes are exposed in review; `deterministic: true` is an advanced proposal-tool restoration flag, not an everyday user requirement.

Limits: published SDK 0.7.2, 384 MiB child heap, temporary workspace, stripped credential environment, denied direct `fetch`; 20-second startup, 90-second semantic evaluation/validation, 200,000 gas/run. Brokerage allows 16 model/judge/input/resolution effects, 200 forwarded events and 512 KiB messages/replies. Native output is capped at 8,192 tokens/request. Bounds are not an OS or hostile-code sandbox. Validation executes trusted executable source before review; do not submit hostile third-party code on a sensitive machine.

Independent process evidence, immutable repository-read bridges, overlays/full source hierarchy and DML-first CI remain absent. Codex/Claude have no qualified semantic model/behavior bridge. Credentialed model use, genuine TUI/native end-to-end tests, coexistence, platform coverage and stable-release gates remain manual. See [release readiness](RELEASE.md).
