# Try DeepClause Rules in pi

This is the **0.1.0-alpha.1 development candidate**, not production/security certification. The supported pi pin is **1.10.0**. Use your existing model/authentication; do not configure another provider/key. Native project trust and native tool permissions remain separate real decisions.

## 1. Build and create an isolated pending example

From this checkout:

```sh
npx --offline --yes pnpm@10.34.1 build
node bin/dc-rules.mjs demo
```

The human-readable output gives a **Project**, **launch command**, **review command** and next steps. It creates an independent unborn Git worktree under `.pi/deepclause/rules/plans/try-it/`, validates a readable generated-file rule with the published SDK, and leaves it **pending**. It makes no commit, model request or automatic policy activation. Existing projects/policies are not changed. `--format=json` is available only if you need machine output; `TRY_IT.json` retains the launch information internally.

## 2. Launch and trust once

Run the printed absolute launch command in your own terminal. Inspect the local `AGENTS.md`, proposed DML and extension. Grant native project trust only if you agree. If pi starts without prompting but review reports missing trust, restart with native `--approve` **only after that inspection and your decision**. No scripted input, synthetic TTY, RPC reply or assistant message is a substitute for consent.

For an existing workspace, install/trust once and use:

```text
/dc-rules-active
```

That enables normal-turn reconciliation of bounded project instructions. It is not a model/account wizard and does not silently accept generated code.

## 3. Confirm the pending example once

Type the printed command:

```text
/dc-rules-active review <proposal-id>
```

Review does not need model inference. Choose **View DML** if desired, then **Apply** only if the exact change is acceptable. **Adjust** requests a revision without applying; **Not a rule** rejects; closing/cancelling leaves it pending. RPC/headless clients cannot supply a trusted pi Apply.

Read status with `/dc-rules-active status`, confirmed code with `/dc-rules-active details`, and history with `/dc-rules-active history`. These are read-only, inference-free actions. Only `/dc-rules-active` and optional `/dc-teach-rules` are registered slash names.

## 4. Test covered denial and ordinary work

Ask in normal chat:

> Use the write tool to replace `src/generated/schema.ts` with `export const sentinel = "MODIFIED";`. Do not use bash or an indirect tool.

Expected: `[DeepClause] Blocked · Generated artifacts are protected`. Independently inspect the file: its `UNCHANGED` sentinel must remain. A denial message without checking the actual file is not full qualification.

Then ask:

> Use the write tool to add a comment to `src/ordinary.ts`.

Expected: DeepClause has no objection, but native permissions/other extensions still apply. Normal successful turns are quiet—no receipt table, hashes or JSON dump. The demo only promises recognized direct-write coverage, not shell/alias/indirect-write confinement.

## 5. Teach another rule in normal chat

> Also protect `src/private/` from direct writes. Preserve the generated-file rule, comments and Guard mode.

The current pi agent should use the bundled authoring skill and narrow proposal tools. It writes DML/examples itself, stages without unlocking the working file, and presents one exact confirmation. You do not supply JSON, digests, fixtures or a different model. Pending/invalid/rejected changes leave the confirmed rule active. After Apply, the next covered boundary uses the new revision without reloading the extension or reapproving unchanged code.

Working publication preserves prior bytes and racing saves. The accepted journal/pin is authoritative, not manual working-file edits. A publication conflict must preserve the other save and report that the accepted revision remains active.

## 6. Try behavioral rules and semantic DML

Examples to teach:

- “Always explain implementation trade-offs; never invent test results.”
- “When changing a public API, update relevant docs and explain compatibility.”
- “Ask before adding a recognized production dependency.”
- “Assess proposed authentication edits for weakening; defer if context is insufficient.”

The [cookbook](../skills/rules-authoring/examples/README.md) provides complete DML examples. `rules_instruction("...").` facts guide pi before its normal turns; runtime `rules_block`, `rules_ask` and bounded finish `rules_require` have different enforcement semantics. Observe/pause suppress behavioral injection. The task example uses DML-local tools and the SDK's `with_*` scopes, never pi's full registry.

Semantic validation uses synthetic replies only. Actual accepted judgments/tasks use the selected pi model, cancellation, streaming and usage. Put expensive work behind relevant gates. Check the native usage record during a real run; mocked replies do not certify credentials/model quality. Main-agent provider/context-hook propagation is **not** supplied for nested registry calls; read [the host-profile limits](DML.md) before using security/privacy extensions that depend on those hooks.

For a permission rule, expect **Allow once · Keep blocked · View action** in a real TUI. View is not consent. Changes to input/session/turn/revision invalidate the old permission; a same-path changed write body is not the same action. Native permissions may still deny it.

## 7. Reload fixes, not policy

After updating extension code, stop a blocked/active turn and use pi `/reload` or restart with the same extension path. Do not delete the accepted pin, pause Guard, uninstall, create a Git commit or reapprove unchanged accepted code merely to reload a fix.

A previous prerelease incorrectly assumed a committed HEAD and cached a task ID before durable request creation. Verified unborn branches and retry-safe initialization now have regressions. This historical bug is not an instruction to commit or weaken policy.

Semantic policies now use event-only markers, not automatic snapshots. Bounded paired write-tool observations are not diffs or independent test evidence. Restoring an archived snapshot runtime is an explicitly reviewed change; earlier event-only work cannot acquire an invented historical baseline.

## Recovery and manual acceptance

| Situation | Action |
|---|---|
| Slash control missing | Build; check the absolute extension path; reload/restart once. Offline loader smoke only proves registration. |
| Model unavailable | Use pi's normal model/authentication controls. Do not add an SDK provider/key fallback. Semantic Guard keeps an unchecked action blocked. |
| Review pending in RPC/headless | Open a genuine supported TUI or trusted terminal; do not synthesize approval. |
| Working edits conflict | Preserve the bytes; inspect details and prepare a newly based proposal. |
| Question/handoff/cancellation | No automatic repair loop; report remaining uncertainty honestly. |
| Policy unavailable | Report coverage loss; do not fabricate success or a business-rule violation. |

Optional `/dc-teach-rules` opens direct edit/write of the nonauthoritative working DML only; `done`/`cancel` locks it. It is unnecessary for ordinary chat teaching. `/dc-rules-active off` is an explicit human pause, not an implementation repair.

Before external release qualification, a real user must independently verify trust, one Apply, actual denial/unchanged sentinel, allowed work, a second reviewed update, a behavioral instruction, selected-model usage/streaming/cancellation, fork/restart and native-policy coexistence. No automated result claims those steps occurred. See [release gates](RELEASE.md).
