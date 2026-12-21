# Architecture

The supported product surface is a **pi extension**. Claude Code and Codex integration remain TODO; historical adapters/replay fixtures do not establish support.

## Teach → review → execute

1. pi loads the bundled authoring skill and exposes two narrow proposal/context tools. The normal agent writes DML; no Markdown compiler or separate provider account is involved.
2. Candidate code is bound to exact source/working/accepted bases and validated by published SDK 0.7.2 using bounded synthetic examples. Validation never spends live model credentials, but it **does execute trusted candidate code**, not hostile-code sandboxing.
3. A genuine TUI or trusted terminal presents exact DML, behavioral instructions, mode/runtime changes and preservation consequences. Model/RPC/MCP prose cannot approve.
4. Rechecked confirmation commits history and the external accepted-code pin transactionally. Optional working publication is recoverable and preserves previous/concurrent bytes; working files are not authority.
5. The engine reloads the accepted revision at the next supported boundary. Code changes restart the worker; unchanged code can remain warm. Native policy changes, permission invalidation and session generation are rechecked after asynchronous work.

## Language and host boundary

`packages/engine/src/program-worker.ts` runs the published SDK in a private child. Semantic programs use disposable execution modules through the SDK's public `DMLSession` API. Modules are disposed after each evaluation; event parameters are restored as encoded quoted JSON data. Archived deterministic execution retains its previous SDK path.

`program-language.ts` supplies readable phase/operation/context/decision helpers. Opt-in reviewed `contextAccess` adds a per-evaluation `session_context` sidecar collected through pi's public projection/boundary APIs. It is separate from event transport/legacy context, capped at 128 KiB / 1,000 messages, and never automatically forwarded to inference or persisted as conversation bodies. `rules_session_context/1` exposes the dict and a completeness helper supports explicit unknown handling. Relevant context changes invalidate assessments/permissions; state-only usage does not. DML owns policy reasoning, predicates, constraints, model judgments and local agent loops. The host owns observations, exact validation, resource limits, approval and dispatch. It does not infer a business-rule outcome from model prose.

`program-evaluator.ts` brokers bounded completion/judgment/input/activity/model-resolution messages. Session close/branch replacement/abort closes effects and suppresses stale output. Missing fixtures, missing bridges, oversized replies and failed effects are not successful assessments.

The pi model host uses the selected model's public registry API, existing authentication, native base instructions, streaming/cancellation and usage. `pi-active` is the portable `with_model` alias; foreign models/providers are rejected. Nested calls do **not** automatically replay main-agent context/provider/header hooks. Normal native tool policies remain untouched. See [DML](DML.md).

No native registry, shell, immutable repository-read capability or independent process runner is registered. The only internal recipe tool returns bounded exact-name context from literal declarations in the same policy. Resource bounds, stripped environment and fetch denial are not OS/network isolation.

## Behavioral instructions and follow-ups

Literal `rules_instruction` facts are reviewed guidance delivered to normal pi user/custom turns without additional model calls. Observe/pause suppress delivery. Literal `rules_recipe` facts are policy-owned in-memory context. Computed declarations, duplicate recipes and unsafe/oversized text are rejected.

Relevant request/after advice may become hidden normal-agent guidance. Finish `rules_require` can request one eligible ordinary-agent continuation, not a hook-owned execution. Handoff, question, cancellation, missing correlation or spent budget prevents automatic continuation. Model instructions do not prove that a process ran.

## Observations, modes and persistence

Semantic policies use event-only markers. Bounded paired allowed/successful write targets can be observed per turn; there is no repository enumeration, historical diff or changed-byte proof. Snapshot restoration starts tracking then and declares prior work uncovered. Archived deterministic policies retain their original snapshot contract.

Observe does not intervene; Assist guides; semantic Guard defers incomplete before-boundary checks, including reads. Permissions bind exact operation/native-input digest, task/call/turn/session and revision; native approvals remain necessary. Unknown operations cannot receive a falsely scoped one-use permission.

Project artifacts live under `.pi/deepclause/rules/`. Accepted policy/history and minimal task/dispatch/approval metadata live in a user-local SQLite state journal. pi remains conversation/session owner. No separate DeepClause conversation is created. Trusted custom code/results can still persist/echo data; source, fixtures, reasons and command arguments must not contain secrets.

## Distribution

Git source includes reproducible compiled `dist/` because pi installs production dependencies without the TypeScript development toolchain. The manifest exposes only the pi entry point and one authoring skill. Packages exclude workspace state, raw local measurements/research and dependency trees. The source retains only the inactive synthetic reference required by conformance tests, not live policies or captured sessions.
