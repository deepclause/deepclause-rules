# DeepClause Rules for pi

**Teach your coding agent a rule once. Review the DML. Keep using it.**

DeepClause Rules turns durable project instructions into readable, executable DML policies for [pi](https://pi.dev). It can guide the agent's behavior, block covered operations, ask for permission, and request a bounded follow-up when work needs attention.

It uses **your selected pi model and existing authentication**. No separate model account, API key, Markdown compiler or rule-setup questionnaire.

**Status:** first `0.1.0-alpha.1` development candidate, targeting pi **1.10.0**. Automated SDK tests use synthetic model replies; genuine human/model end-to-end qualification is still outstanding. **Claude Code and Codex integrations are TODO**, not supported release targets.

## What it helps with

- **Protect files:** prevent recognized direct edits to generated or private paths.
- **Review risky actions:** ask before dependency additions, migrations or broad edits.
- **Build good habits:** “Always explain trade-offs,” “Never invent test results,” or “When changing an API, update its docs.”
- **Assess meaning:** use judgments or bounded DML agent tasks to review supplied proposed-edit context.
- **Follow through:** ask the normal pi agent for one eligible follow-up, rather than silently calling incomplete work finished.

Guidance, operation gates and follow-ups are different mechanisms. None is an OS sandbox or independent proof that tests passed.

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

### Ask before adding a dependency

```prolog
agent_main(_) :-
    ( rules_phase("before"), rules_kind("dependency")
    -> rules_ask("Review this dependency's purpose and alternatives before adding it")
    ; rules_allow("No dependency permission needed") ).
```

In Guard, a recognized dependency addition opens **Allow once · Keep blocked · View action** in the real pi TUI. The permission covers the exact recorded call/input/revision/session, not all future additions. Native tool approvals still apply. Unsupported package syntax is not silently treated as covered.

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

The [cookbook](skills/rules-authoring/examples/README.md) provides twelve complete examples plus two minimal assets: private files, package manager, migrations, force-push, write size, API documentation, auth review, risk ratings, behavior and scoped tasks. See the [language/host-profile matrix](docs/DML.md) for exactly what is supported.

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
