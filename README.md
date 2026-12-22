# DeepClause Rules - Prolog-based Policy Layer for the pi coding agent

DeepClause Rules turns durable project instructions into readable, executable DML (a Prolog dialect) policies for [pi](https://pi.dev). It can guide the agent's behavior, block covered operations, ask for permission, and request a follow-up when work needs attention. Once the extension is loaded, just talk to your agent and explain your rules and instructions, which will then be "compiled" into executable DML Code. DML is a Prolog-based DSL extended with LLM- and Judgement-Model (Jev etc.) based primitives. This allows all generated rules to be implemented using a mix of plain old deterministic and also LLM-driven code (e.g you can check for certain strings in tool calls, but also let a sub agent or Jev-like model validate it). For more background please visit the parent project: [DeepClause SDK](https://github.com/deepclause/deepclause-sdk).

![CodeExample](docs/dml_screenshot.png)

It uses **your selected pi model and existing authentication**. No separate model account, API key, Markdown compiler or rule-setup questionnaire.

**Status:** first `0.1.0-alpha.1` development candidate, targeting pi **1.10.0**. Automated SDK tests use synthetic model replies; genuine human/model end-to-end qualification is still outstanding. **Claude Code and Codex integrations are TODO**, not supported release targets. Looking for feedback and early adopters.

## What it helps with

- **Protect files:** prevent recognized direct edits to generated or private paths.
- **Review risky actions:** ask before dependency additions, migrations or broad edits.
- **Build good habits:** “Always explain trade-offs,” “Never invent test results,” or “When changing an API, update its docs.”
- **Assess meaning:** use judgments or agent tasks to review supplied proposed-edit context.
- **Follow through:** ask the normal pi agent for one eligible follow-up, rather than silently calling incomplete work finished.

Guidance, operation gates and follow-ups are different mechanisms. None is an OS sandbox or independent proof that tests passed.

## Relationship to the DeepClause SDK

DeepClause Rules is built on the **[DeepClause SDK](https://github.com/deepclause/deepclause-sdk)**, the reusable runtime for DML (DeepClause's Prolog-based language). It uses the published [`deepclause-sdk`](https://www.npmjs.com/package/deepclause-sdk) package, currently pinned to **0.7.2**—not a separate implementation of the language.

The responsibilities are split:

- **The SDK executes DML:** predicates, backtracking, constraints, semantic judgments and bounded agent tasks/loops.
- **Rules makes DML a reviewed policy layer for pi:** it supplies the `rules_*` helpers and bounded observations/context, validates proposals, manages confirmation and accepted history, and maps policy decisions to supported tool gates and follow-ups.
- **pi remains the host:** it supplies the selected model, existing authentication, session, UI, cancellation and usage accounting. Native tool permissions and other extensions remain authoritative.

You do not need to install or configure the SDK separately; pi installs it as a runtime dependency of Rules. pi authors DML directly, and Rules does **not** invoke the SDK's compiler APIs. SDK capabilities do not automatically become host permissions: Rules exposes only its documented runtime profile, not pi's full tool registry or an OS sandbox. For the available language features and host restrictions, see [the DML reference](docs/DML.md).

## Install and use

Install from [the GitHub repository](https://github.com/deepclause/deepclause-rules):

```sh
pi install git:github.com/deepclause/deepclause-rules
```

Or add `--local` to install only for a project. Git installs include the built runtime, so you do not need TypeScript or pnpm merely to use the extension. Runtime dependencies are installed by pi. Review the source before installing; packages are executable code.

Verified in a fresh, isolated pi 1.10.0 profile: GitHub checkout, default npm production dependency installation, both Rules commands and the bundled authoring skill. No development dependency tree was reused; dependency install scripts were disabled for this check. This is installation/resource-loading evidence, not real-human consent or credentialed model/enforcement qualification.

Open pi **1.10.0** in a trusted Git worktree (a first commit is not required), then:

```text
/dc-rules-active
```

Teach in normal chat:

> Never edit `src/generated/` directly. Ask before adding a dependency. Preserve my existing rules and mode.

The agent prepares DML and behavior examples. DeepClause offers **Apply · Adjust · Not a rule · View DML**. Nothing changes until you Apply. Confirmed rules continue to apply while another change is pending.

Next time, just say:

> Also protect `src/private/` from direct writes. Keep the generated-file rule and Guard mode.

No plugin edit or reload is needed for a confirmed policy change. Reopening an enabled workspace is quiet. Routine successful turns do not produce receipt tables or JSON dumps; notices start with **`[DeepClause]`**.

## Readable DML examples

These are independent starting points. The bundled authoring skill composes them into **one** policy entry point and preserves existing code/comments.

### Never edit generated files directly

```prolog
protected_file(Path) :- string_concat("src/generated/", _, Path).

agent_main(_) :-
    ( rules_phase("before"), rules_kind("write"),
      rules_path(Path), protected_file(Path)
    -> rules_block("Regenerate generated files instead of editing them directly")
    ; rules_allow("No objection; native permissions unchanged") ).
```

In **Guard**, covered direct writes are blocked. This is not protection against arbitrary shell commands, scripts or indirect writes.

### Always / never / when behavior

```prolog
rules_instruction("Always explain significant implementation trade-offs.").
rules_instruction("When changing a public API, update docs and explain compatibility.").
rules_instruction("Never invent test results or human approval.").

agent_main(_) :- rules_allow("No additional action gate").
```

These reviewed facts guide pi's normal turns without starting an extra SDK model request. They are **agent instructions, not a deterministic output filter**. Pause and Observe mode suppress their injection. Conditions in the text are interpreted by the agent; mechanical conditions belong in runtime predicates.

### Ask before a dependency change

The complete [dependency approval program](skills/rules-authoring/examples/dependency-approval.dml) defines `dependency_change(Classification)` **in DML**, with a deterministic-first, judgment-fallback implementation:

1. Recognized additions return `change`; recognized reads without coverage gaps return `unchanged`. Neither needs a model call.
2. Other proposed operations get a bounded `choose/4` judgment over normalized operation facts and supplied original arguments. This includes workspace commands and proposed manifest edits, even if `rules_kind` did not label them as dependencies.
3. `change` requests permission, `unchanged` allows without granting native permission, and `unknown` defers in Guard. Possibly truncated context defers without asking the model to guess.

In Guard, a supported operation assessed as a dependency change opens **Allow once · Keep blocked · View action** in the real pi TUI. The permission covers the exact recorded call/input/revision/session, not just the dependency-changing fragment or future additions. Unknown tool routes cannot acquire a permission scope from a judgment. Native tool approvals still apply.

This is a fallible assessment, not proof of all dependency effects. The judgment is instructed to return `unknown` for unseen scripts or insufficient file contents, but a wrong `unchanged` answer can still let an operation pass this rule. No repository snapshot or command execution is added. The fallback uses pi's selected model and can add latency/cost on unresolved calls; deterministic clauses can be extended in DML. Existing accepted policies are **not** silently replaced by this cookbook update.

### Use a bounded DML agent task

```prolog
tool(character_count(Text, Count), "Count supplied text", [string]) :-
    string_length(Text, Count).

agent_main(_) :-
    ( rules_phase("before"), rules_kind("write")
    -> rules_context(Context),
       with_fresh_memory(
         with_tools([character_count],
           task("Review this supplied edit context: {Context}. State uncertainties.",
                string(Assessment)))),
       rules_note(Assessment)
    ; rules_allow("No proposed write to review") ).
```

This task can use the **DML-local** counting tool—not pi's shell, file tools or full registry. `task`, `prompt`, `llm`, judgments, backtracking, constraints and the SDK's `with_*` scopes run through the published SDK. Model operations reuse pi's selected model, streaming, cancellation and usage.

The [cookbook](skills/rules-authoring/examples/README.md) provides fourteen complete examples plus two minimal assets: private files, package manager, migrations, force-push, write size, API documentation, auth review, risk ratings, behavior and scoped tasks. See the [language/host-profile matrix](docs/DML.md) for exactly what is supported.

## Customize the DML policy layer

**Yes: the vocabulary between native tool events and policy decisions is customizable in DML.** You can define project-specific predicates, change their deterministic checks, add a judgment fallback, and customize its question, labels and unknown handling. No extension patch or new TypeScript rule family is required.

The bundled interface uses the plural prefix **`rules_*`**. Distinguish that interface from your own policy vocabulary:

| Layer | Examples | What you customize |
|---|---|---|
| Runtime observations | `rules_kind`, `rules_path`, `rules_context`, `rules_operation_gap` | Read these supplied facts and interpret them in your own predicates. They do not become more complete just because a policy uses them. |
| Your policy's middle layer | `dependency_change/1`, `project_needs_review/0`, `project_review_prefix/1` | Define or edit the clauses, facts, judgment questions, fallback order and decision criteria. These names are yours, not a fixed rule catalog. |
| Policy declarations | `rules_instruction/1`, `rules_recipe/2` | Author the supported literal instructions and named recipes, subject to their documented bounds. |
| Runtime decision interface | `rules_allow`, `rules_block`, `rules_ask`, `rules_unknown` | Choose which result your policy emits and its explanation; the host still applies mode, scope, confirmation and native-permission checks. |

For example, this **standalone starting point** puts the project's review vocabulary in ordinary DML predicates:

```prolog
project_review_prefix("db/migrations/").
project_review_prefix("infra/").

project_needs_review :-
    rules_kind("write"), rules_path(Path),
    project_review_prefix(Prefix), string_concat(Prefix, _, Path).

agent_main(_) :-
    ( rules_phase("before"), project_needs_review
    -> rules_ask("Review this migration or infrastructure change")
    ; rules_allow("No review requested by this policy") ).
```

Add a `project_review_prefix` fact to cover another directory, or change `project_needs_review` to express a different condition. This example covers recognized direct writes only; its fallback is not proof that other operations are safe. Compose it with existing gates rather than replacing your policy or adding a second `agent_main/1`.

For interpretation instead of a path check, use the same pattern as [dependency_change/1](skills/rules-authoring/examples/dependency-approval.dml): deterministic clauses first, then a bounded judgment with an explicit `unknown` outcome. That predicate is defined in the example, **not automatically injected into every program**; include its helper clauses when composing a policy. Classify once and route the resulting label, rather than making a fresh judgment for each possible decision. Judgments remain fallible and can add inference latency/cost.

**Wrap the bundled helpers; do not rely on redefining their names.** They are not a supported override API. Use distinct names such as `project_needs_review` for your logic. A custom predicate can interpret available observations, but cannot create missing file contents, trusted test evidence, human consent or new native permissions.

Usually, customize through normal chat:

> Change our dependency classifier: keep deterministic recognition first, then use a judgment for unresolved operations. Return unknown when evidence is insufficient. Preserve our other rules, comments and mode, and propose the change for review.

The agent updates the DML proposal and positive/negative/unknown examples; you review the exact change before Apply. For manual authoring, `/dc-teach-rules` opens the working `.pi/deepclause/rules/policy.dml` for direct editing. Saving alone never activates it: validation and explicit review are still required. See the [language and helper reference](docs/DML.md) for supported observations, declarations, decisions and limits.

## Let rules use the conversation

Policies can opt into a **structured snapshot of the active pi conversation**. For example:

> Review proposed changes against the task constraints from earlier in this conversation. Propose branch-context access, preserve my other rules and mode, and use unknown when the context is insufficient.

The agent adds `contextAccess: {"scope":"branch"}` to the proposal. **Apply explicitly reviews this additional data access.** Existing accepted policies gain nothing automatically. System instructions are excluded unless the reviewed profile also sets `includeSystemPrompt: true`.

Inside the DML policy, read the snapshot as a named parameter or pass it to your own predicates:

```prolog
rules_session_context(Context),        % same value as param(session_context, Context)
get_dict(messages, Context, Messages),
get_dict(current, Context, Current).
```

This is a fragment for use inside a predicate. `Context` is a Prolog dict, not another prompt string. It contains ordered visible messages (including effective requests), source entry IDs and origins, tool calls/results, the current call/result, coverage metadata, and optionally system instructions. Raw request copies are not added back after context edits. `rules_session_context_complete` tests whether the requested visible-text profile is complete. Keep deterministic checks first; a judgment can then receive the relevant fields explicitly. Reading the parameter alone makes **no model call** and does not automatically forward the history to tasks/judgments.

Two complete starting points:

- [Earlier task constraints](skills/rules-authoring/examples/context-task-scope.dml): assess a proposed mutation against prior user constraints; ask for exact-action review when it appears outside scope.
- [Final-answer review](skills/rules-authoring/examples/context-answer-review.dml): assess whether the visible answer addresses the task; request at most one eligible follow-up, then report unresolved obligations.

**Scope and limits:** this uses pi's current branch projection, including compaction summaries and context edits—not every archived original or other branches. Snapshots are detached per evaluation; after/finish boundaries capture fresh data. The export is capped at **128 KiB / 1,000 messages**. Oversize/unavailable context returns an explicit unavailable snapshot, not a silently shortened "full" transcript; media omissions report partial coverage. Native reasoning/provider-private metadata and binary media blocks are excluded, and no files are implicitly read. The optional system prompt is data, not a new authority grant. Tool declarations are not exported in this initial version.

The existing `rules_context/1` remains the short current-operation string (up to 16,000 characters). Without reviewed branch access, `rules_session_context/1` returns unavailable metadata and no history. The examples use `rules_unknown` when required context is missing or partial, which defers in Guard. Whole-snapshot forwarding may exceed a model/broker budget even if local export fits; failure is explicit, not automatic summarization.

Conversation text can contain secrets or misleading claims. It is **not consent, proof a test ran, or independent evidence of changed files**. Context bodies are transient and not automatically journaled, but trusted DML can echo them into results. Nested registry calls still do not replay all main-agent privacy/provider hooks, and a projection is not guaranteed identical to the final provider request. **Do not enable this profile where those hooks are mandatory privacy/security controls.** Model assessments remain fallible.

## Controls and modes

Only two slash names are added:

| Control | Purpose |
|---|---|
| `/dc-rules-active` | Enable Rules; teach and review changes in normal chat |
| `/dc-rules-active off` | Pause pi checks without deleting accepted rules/history |
| `/dc-rules-active status`, `history`, `details` | Read status, confirmed changes or DML; no inference |
| `/dc-rules-active review` | Review a pending proposal |
| `/dc-rules-active resume` | Explicitly resume work without transferring old permissions |
| `/dc-teach-rules [request]` | Optional direct working-file editing; `done`/`cancel` locks it |

**Assist** is the new-policy default: guide rather than deny. **Guard** blocks covered denials/permission requests and defers uncertain semantic checks, including reads. **Observe** does not intervene or inject behavioral instructions. Existing mode/rules are preserved unless a reviewed change explicitly alters them.

## Important limits

- DML language support does **not** grant arbitrary host shell, repository reads, native tools, forms/media/downloads/suspension or independently spawned processes. Missing host bridges fail explicitly.
- Semantic mode uses event observations, **not automatic repository snapshots**. Paired successful write targets are not diffs or proof that bytes changed. Model judgments are not calibrated security guarantees, human consent or evidence that tests ran.
- Normal pi tool hooks/permissions stay authoritative. Nested registry model calls do **not** automatically replay main-agent context/provider/header hooks; do not use semantic policies where those hooks are a required privacy/security boundary.
- Policy code is trusted executable code. Synthetic validation runs it before review in a resource-bounded SDK child. This is **not an adversarial/OS/network sandbox**. Do not submit hostile third-party code on a sensitive machine.
- Accepted code/history/pin is authoritative, not a manually edited working copy. Stale reviews, pending changes and concurrent saves do not silently replace it. Working publication preserves prior/racing bytes.
- Working files live under `.pi/deepclause/rules/`; accepted policy/task metadata lives in the user's local state directory. Do not put secrets in code, summaries, fixtures or result reasons. Custom code can echo/persist data.
- Independent test-evidence bridges, DML-first CI, overlays/full source reconciliation, Claude Code and Codex integration remain **TODO**.

## Development and release

Node **22.13–22.x or 24.x**, pnpm **10.34.1**, published SDK **0.7.2**. pi is a host-supplied peer; the development/runtime qualification pin is **1.10.0**.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm typecheck
pnpm test
pnpm smoke
pnpm benchmark
pnpm benchmark:program
pnpm benchmark:pi
pnpm smoke:pi-load
```

Built `dist/` is committed for pi's production-only Git installation; keep it reproducible with `pnpm build`. Local policies, journals, sessions, demos, research captures, environment files and raw live-result measurements are excluded from release source/package scope. The inactive synthetic conformance reference is intentionally retained as a test fixture.

See [TRY_IT](docs/TRY_IT.md), [security](docs/SECURITY.md), [architecture](docs/ARCHITECTURE.md), [implementation](docs/IMPLEMENTATION.md), [compatibility/TODO](docs/COMPATIBILITY.md), [CHANGELOG](CHANGELOG.md) and [release gates](docs/RELEASE.md). Package installation/loader registration and mocked replies do not certify a real user's Apply or credentialed/native policy enforcement.
