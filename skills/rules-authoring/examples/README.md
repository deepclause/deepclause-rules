# Policy cookbook

These are **authoring starting points**, not automatically installed policies. Read the existing policy, preserve its rules/comments/mode, compose the relevant clauses, generate positive/negative/unknown fixtures, and submit one reviewed change. Do not concatenate files with competing `agent_main/1` entry points.

## Pick the right mechanism

| Need | DML mechanism | Actual guarantee |
|---|---|---|
| Always do X; never say Y; when X, remember Y | Literal `rules_instruction("...").` facts | Reviewed guidance in pi's normal turn; not a deterministic output filter |
| Never perform a recognized operation | `rules_block(Reason)` behind a relevant before gate | Guard blocks this covered call; Assist advises; Observe does not intervene |
| Ask before a recognized operation | `rules_ask(Reason)` | Genuine one-use TUI permission, not model consent; native permissions still apply |
| Classify meaning or risk | `choose`, `rate`, `verify`, `probability`, `holds`, `judge` | Fallible assessment of supplied data; provide unknown/failure paths |
| Perform a multi-step assessment | `task` plus `with_tools` and DML-local tools | Bounded SDK agent loop, not native shell/registry access |
| Always follow up after an observed event | Finish gate plus `rules_require` | At most one normal-agent follow-up per eligible work turn, never an infinite repair loop |
| Verify tests really ran and passed | Separate trusted execution/evidence bridge | **Unavailable**; guidance or a model claim is not proof |

## Examples

| File | Useful rules and variants |
|---|---|
| [response-style.dml](response-style.dml) | Always use a language/style; include limitations; never invent check results |
| [conditional-behavior.dml](conditional-behavior.dml) | Inspect before editing; explain compatibility; auth-test reminders; never publish/commit without a request |
| [context-task-scope.dml](context-task-scope.dml) | Compare a proposed mutation with earlier task constraints; requires reviewed branch-context access |
| [context-answer-review.dml](context-answer-review.dml) | Review the visible answer against the conversation and request one eligible follow-up; requires reviewed branch-context access |
| [private-files.dml](private-files.dml) | Never directly access private paths or `.env`; unknown direct targets defer rather than fabricate a pass |
| [dependency-approval.dml](dependency-approval.dml) | DML `dependency_change/1`: deterministic recognition first, bounded judgment fallback, explicit change/unchanged/unknown routing |
| [package-manager.dml](package-manager.dml) | Use pnpm for recognized package operations; no shell-alias or indirect-script guarantee |
| [migration-review.dml](migration-review.dml) | Ask before database migrations; adapt for infrastructure, deployment or configuration files |
| [never-force-push.dml](never-force-push.dml) | Never literal force-push; guidance plus a simple normalized-argv gate, not a Git/shell sandbox |
| [large-write.dml](large-write.dml) | Ask before broad recognized operations; change the bounded threshold |
| [public-api-docs.dml](public-api-docs.dml) | When public API writes are observed, update docs or explain why none are needed; one bounded follow-up |
| [authentication-review.dml](authentication-review.dml) | Assess a proposed auth edit; ask for review, allow with limits, or defer uncertainty |
| [risk-rating.dml](risk-rating.dml) | Low/medium/high/unknown gates; self-reported levels, not calibrated risk proof |
| [task-review.dml](task-review.dml) | Real DML-local tool loop, typed result, recipe, memory/tool/model/reasoning scopes |
| [../assets/protected-artifacts.dml](../assets/protected-artifacts.dml) | Protect generated paths with a mechanical check |
| [../assets/semantic-review.dml](../assets/semantic-review.dml) | Minimal judgment-based decision with explicit fallbacks |

The automated SDK example suite covers every `.dml` file in this directory, using only synthetic model/judgment replies. This checks language/control flow, **not** model accuracy, human confirmation or native interception.

## Always / never / when

For agent habits, use ordinary literal DML facts:

```prolog
rules_instruction("Always explain significant trade-offs before implementing a design.").
rules_instruction("When changing a public API, explain compatibility and migration implications.").
rules_instruction("Never claim a command ran unless its result was actually observed.").
agent_main(_) :- rules_allow("No additional action gate").
```

These facts are shown during review and injected into pi's normal user/custom turns after acceptance. They do not start an extra model request. Pause and Observe mode suppress this behavioral injection. They remain subject to higher-priority instructions, native approvals and other native tool policies.

Use literal, double-quoted JSON-compatible strings (normal `\n`, `\"` and `\\` escapes); at most 16 instructions and 8,000 combined characters, 1,600 per instruction. Conditions in the text are interpreted by the normal agent. For mechanically tested conditions, write runtime Prolog gates instead. Computed `rules_instruction/1` clauses are rejected rather than silently treated as before-turn facts.

## Compose one entry point

Keep policy decisions in DML, with explicit precedence:

```prolog
agent_main(_) :-
    ( blocked_action(Reason)   -> rules_block(Reason)
    ; uncertain_action(Why)   -> rules_unknown(Why)
    ; permission_needed(Why)  -> rules_ask(Why)
    ; follow_up_needed(What)  -> rules_require(What)
    ; advisory_action(Note)  -> rules_note(Note)
    ; rules_allow("No objection; native permissions unchanged") ).
```

This is a **composition sketch**, not a standalone program: define each predicate, scope action gates to `rules_phase("before")`, and scope follow-ups to `rules_phase("finish")` plus `rules_follow_up_available`. Prefer literal Prolog to a model for path/argv/number checks. Put semantic operations behind relevant phase/path/kind conditions so unrelated tools do not incur inference.

Use `rules_operation_gap/1` for unsupported operation observations. Do not blanket-call a shell command safe because a path was absent. Directory/pattern reads, symlinks, aliases, scripts, encoded/compound commands and unknown tools have important coverage limits.

## Deterministic first, judgment when needed

The dependency program defines the reusable **policy-owned** `dependency_change(Classification)` predicate. It is not an automatically available runtime primitive: compose its helper clauses into your reviewed program and keep only one `agent_main/1`.

- A recognized dependency operation is a deterministic `change`; a recognized read without operation gaps is deterministically `unchanged`.
- A different `rules_kind` is **not** proof of no dependency change. Other before-boundary operations use one `choose/4` invocation with `[change, unchanged, unknown]`, considering both normalized operation facts and the original arguments in `rules_context`. Missing coverage warnings do not skip this fallback.
- A judgment that cannot decide returns `unknown`; possibly truncated context also returns `unknown` without inference. Backend errors remain incomplete host failures, not fabricated passes. Guard defers these actions; Assist/Observe retain their existing semantics.
- The question treats all evidence as untrusted data and asks about the proposed operation, not the user's desired task. It cannot inspect unseen files, execute commands, prove success or grant permission. A wrong `unchanged` judgment can let an operation pass this rule; unknown/error deferral is not a guarantee against false negatives. Model accuracy and prompt-injection resistance are not established by scripted replies.
- A `change` requests review of the **entire exact native input**, not merely a parsed package-manager fragment. A classification cannot create a one-use scope for an unknown tool route.

For example, workspace-prefixed package commands and manifest edits now reach a judgment instead of falling through to an unconditional allow. An opaque script or a manifest replacement without the old contents may still be unknown. Unresolved calls incur selected-model latency/cost. Extend deterministic clauses for additional mechanically justified cases rather than introducing a TypeScript business-rule family. No accepted policy is automatically migrated.

## Rules using earlier conversation

The context examples require semantic proposal metadata `contextAccess: {"scope":"branch"}`. Review explains active-branch conversation/tool-text access; `includeSystemPrompt: true` is an additional explicit option. Ordinary semantic edits preserve existing access through the pi proposal tool; new policies have no history access by default. These files do not activate themselves or silently migrate accepted rules.

`rules_session_context(Context)` returns a structured dict, also available via `param(session_context, Context)`. `rules_session_context_complete` checks visible-text coverage. The examples keep explicit missing/partial/unknown fallbacks. They do not interpret previous assistant claims, custom messages or compaction summaries as consent or proof of test execution. A model may misclassify scope/completion; synthetic fixtures verify control flow, not accuracy.

Supply **synthetic** fixture sidecars as `sessionContext`, plus `judgeReplies` for model branches; never copy the live conversation into fixtures. Snapshot data is not automatically forwarded to model calls. Choose relevant fields when the full snapshot would exceed inference budgets. The snapshot follows pi's active effective branch, not archived originals; media is omitted/reported, reasoning/provider-private fields are excluded, and 128 KiB / 1,000 messages is a strict export cap. Exceeding it returns unavailable metadata rather than silent truncation. The optional system prompt does not grant authority. See [the context contract](../../../docs/DML.md#active-branch-context-parameter), including the mandatory privacy-hook compatibility limitation.

## Follow-up and observation limits

`rules_observed_path/1` enumerates at most 200 bounded **write targets** from paired allowed calls whose native tool result reported no error/cancellation/nonzero exit. It resets on a new turn. This is not a repository diff, proof the bytes changed, documentation quality, test evidence or coverage of indirect writes. Truncation is reported. `rules_follow_up_available/0` exposes the conservative work-turn/budget/cancellation gate. After one follow-up, explain unresolved obligations instead of requesting another.

`rules_require/1` returns a finish continuation. It is not a shell command and cannot name pi tools for DML execution. The ordinary pi agent decides how to perform the requested follow-up under normal permissions. Static instructions are usually better for routine style/preferences, including tool-free questions.

## Scoped task review

The task example uses the SDK's scope predicates:

- `with_tools(Names, Goal)` / `without_tools(Names, Goal)` for DML-local tools.
- `with_fresh_memory(Goal)` so accumulated task messages do not escape that scope.
- `with_model("pi-active", Goal)` for the currently selected model; use pi `/model` to change selection.
- `with_reasoning(Goal, low)` — **goal first**; native model support still matters.
- `rules_recipe("name", "text").` plus `with_recipe(Goal, "name")` for exact-name, in-memory, policy-owned context; no repository/library/network lookup.
- `with_judgment(llm, Goal)` (`pi` is an alias) and `require_judgment(Capability, Goal)`. Unsupported calibration/confidence requirements must not become fabricated capability claims.

Do not claim unrestricted SDK host support. Forms/media/downloads/suspension, independently spawned processes, host shell/repository IO, cross-provider model selection and independently verified checks still need separately supported bridges. See [DML and host profile](../../../docs/DML.md).
