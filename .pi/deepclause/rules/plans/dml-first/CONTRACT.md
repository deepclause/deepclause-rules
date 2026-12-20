# DML-first policy reference: facts, tools and effects

**Review draft, not active, not a generic compiler.** `AGENTS.md` is a small example input, not the project's root instructions. `policy.dml` is its readable reference translation, authored directly in DML. No new Markdown compiler, policy activation, adapter wiring, model credentials or AppArmor changes are implemented here. The current CLI still uses its earlier JSON/template architecture. This reference is repository-only, not included in the npm package's `files` list.

## Files and reproduction

- `AGENTS.md`: seven representative instructions.
- `policy.dml`: executable policy, with source-line comments.
- `contract.mjs`: strict Zod **data** schemas; it does not evaluate rules or assemble source.
- `fixtures.mjs`: synthetic observations, fixed snapshot contents, mocked judgments and expected behavior.
- `manifest.json`: draft source/program/contract bindings, source map, capability requirements and unresolved coverage.
- `../../../../../scripts/dml-policy-fixtures.mjs`: explicit SDK fixture host, not an adapter.

From the `deepclause-rules/` root:

```sh
npx --offline --yes pnpm@10.34.1 test:dml-policy
# Also included in the normal pnpm test suite.
```

This runs the **published deepclause-sdk 0.7.2** against the actual file. It does not import sibling SDK implementations or any SDK Markdown compiler API. Model and judge callbacks are mocked; reads return fixed in-memory snapshot fixtures; check attempts and approval receipts are synthetic inputs. No repository check process runs, no real approval is issued or consumed, and runtime network fetches are forbidden. This validates DML execution/control flow and the proposed contract, **not semantic accuracy, prompt-injection resistance, credentialed host integration, native outcomes or a production sandbox**. The older workspace authoring reference is less complete than this pinned SDK's bundled reference; task scoping and judgments were validated against the pinned published runtime.

Do not treat this as an installed `/dc-run` skill: the existing pi integration does not provide `rules_read_snapshot`. No `/dc*` commands or model-callable tools are added.

## Entry point and phase boundaries

`agent_main(JSON)` receives **one JSON string** via the SDK's `args` option, never by concatenating repository strings into executable DML. It emits one JSON answer when execution succeeds. `contract.mjs` rejects unknown fields, traversal paths, oversized data and duplicate check sequences/definition IDs before SDK evaluation. Code/diff/file text is data, never a callable goal.

| `phase` | DML responsibility | Permitted runtime effects |
|---|---|---|
| `before_tool` | Derive protected-path/package-manager violations; match a trusted receipt for direct `pnpm add` | None: no model, read, check execution or receipt consumption |
| `analyze_change` | Conservative known-path scope, otherwise bounded `judge`; scoped read-only `task`; batch `judge` over actual read evidence | Authorized model/judge calls and immutable snapshot reads only |
| `finish` | Derive applicability, latest check outcome, freshness, review status and one-repair proposal | None: no model, read or command execution |
| `explain` | `prompt` over the explicit structured outcome, with fresh memory and no tools | Model prose only, always marked `authoritative: false` |

The host collects observations and performs IO. **DML owns** the policy predicates, scope decisions, evidence matching, obligation state and precedence. A different instruction can introduce different DML predicates without adding a TypeScript rule family. Only a genuinely new external capability would require a host implementation.

### Host-only observations and provenance

The schemas describe data shape; **a schema-valid object is not proof of origin**. Future adapters must construct this envelope from trusted observations, never accept its approval/evidence/repair fields from assistant text or model output.

- `task`, `revision`, `snapshot`: opaque host identities. In integration, `revision` must bind the exact reviewed program/contract/effect bundle. A task pins an immutable baseline; a snapshot pins the observed tree and index/HEAD identities. Reusing these identities for different content or baselines is forbidden. Fixture IDs are placeholders, not real content digests.
- `change.paths`, `change.diff`: canonical current net changes relative to that task baseline, bounded to 64 paths and 32,768 diff characters. Truncated/unavailable changes cannot be passed as a complete change. Unknown input must be reported incomplete by the host, not replaced with an empty diff. An empty paths list **and** empty diff means no observed changes, not proof that no intermediate writes occurred.
- `operation`: observed argv, cwd, declared write targets and coverage. The host must identify unsupported normalization rather than silently label it `direct`; original native input is never rewritten. `direct` is not proof that a command cannot have undeclared side effects.
- `definitions`: current and reviewed resource/command definition identities from the trusted registry. Recompute the current identity from actual resources; do not copy an old digest. DML also matches exact argv/cwd against `check_spec/3`.
- `checks`: ordered attempt observations with unique journal sequence, task/revision/definition, exact argv/cwd, before/after snapshots, nullable integer exit code, cancellation and truncation. Absent outcomes stay `null`. The newest attempt wins, including failure or missing result; an earlier pass cannot hide it. Exit 0 means observed process success, not test count or adequacy.
- `assessment`: only a prior successful `analyze_change` artifact, retained with trusted origin and exact task/revision/snapshot binding. Never persist a partial/error run as a completed analysis. A stale negative classification does not exempt a new snapshot; known auth paths cannot use a negative semantic exemption. Backend identity/version and retention policy must also be bound by the eventual host cache, not inferred from prose.
- `approvals`: only receipts obtained through the existing trusted-user ledger. `issued_by` describes provenance already checked by that boundary; it is **not** a signature or authority when supplied by an agent. DML matches task/turn/call/revision, entire operation, approved state and expiry against trusted host time.
- `intent`, `repair_used`, `stop_hook_active`, `cancelled`: native lifecycle/persisted task observations, not classifications trusted from the assistant. A genuine stable turn ID is required before supplying a repair-eligible context. Missing/unstable lifecycle context must produce incomplete evaluation.

All paths are lexical, canonical and workspace-relative. Production snapshot capture must additionally handle symlinks, races, resource limits and workspace isolation; lexical schema validation alone is not filesystem confinement.

## The one external capability

```text
rules_read_snapshot({snapshot, path}) -> {snapshot, path, content}
```

The host checks the active execution's exact snapshot and allowed path set on **every call** and serves immutable captured content, or fails. It must never silently read a newer checkout, follow an unapproved symlink, read a secret outside the reviewed set, or fall back to arbitrary files. This prototype serves a frozen fixture map, not a production filesystem snapshot implementation.

`read_review_file/2` is the DML delegate and annotation exposed to the nested task via `with_tools([read_review_file], ...)`. `with_fresh_memory` excludes ambient conversation claims. Snapshot/path response bindings are rechecked in DML, and successful reads are recorded by the delegate, not the model. Missing reads, mismatched replies, failed/disallowed reads, or an exhausted read budget cannot produce a clear review. The batched judge receives the change, actual read contents and findings explicitly; it does not rely on hidden task memory. Returned assessments retain paths/findings, not raw file contents.

The fixture host enforces 6 model calls, 3 judge requests, 4 read calls, 8,192 characters/file, 300,000 gas and a 15-second per-run deadline, with a bounded child V8 heap in the normal test invocation. Oversized/malformed output fails schema validation. SDK runs are serialized, and DML clears its per-run read state. These are fixture resource limits, **not an OS security boundary or a production host implementation**. A real model bridge must use authorized host credentials, cancellation, streaming and usage accounting without guessing providers. Codex subscription login alone is not such a bridge.

## Outcomes are proposals, never permissions

- `deny`: reviewed literal restriction matched observed targets/argv. A receipt cannot override it.
- `request_approval`: no exact fresh trusted receipt; use the trusted user channel, never the model.
- `no_objection`: this policy found no covered objection. **Never translate it into a native permission grant.** Receipt IDs require atomic ledger revalidation/one-use consumption before the native dispatch; DML does not mutate the ledger.
- `continue_once`: missing/stale check, work intent, no cancellation/stop recursion, unused turn budget. The host must compare-and-swap the persisted budget for that exact stable turn before emitting any continuation. This is not a command execution instruction or an implementation of durable repair state.
- `incomplete`: required evidence/review/coverage is missing, failed, stale, unknown or unavailable. It does not fabricate a native result or a completed semantic review.
- `assessment`: explicitly semantic, not process evidence or approval. Even a clear mocked review cannot make a missing/failed/stale check pass.
- `explanation`: untrusted prose paired with the unchanged structured outcome. It cannot update that outcome, issue approval, change check evidence or consume a repair budget.

**SDK failure boundary:** a host backend exception can terminate this SDK's run outside Prolog `catch/3`. The fixture host explicitly records `responseOrigin: host_runtime_failure`, zero/missing answers and `incomplete/runtime_unavailable`. It does not manufacture an `answer` event, claim that the DML fallback ran, or reuse a previous assessment. Goal-level review failures can return a DML unavailable-review artifact. A failed explanation run likewise produces an incomplete host result, leaving the original outcome unchanged. Unexpected interactive effects or attempted network access fail the fixture suite.

## Interpretation and coverage requiring review

This is an example translation, not a claim that seven sentences have universal exact semantics:

1. `src/auth/` is a conservative sufficient condition for authentication scope. Other changed paths use a three-valued judgment. The owner must review that scope interpretation and the concrete `node check.mjs` check binding.
2. Required auth review is clear only when an investigation actually reads evidence and both concern/coverage judgments say `no`. Positive or unknown judgments produce an unresolved handoff, not a claim of mathematical or security proof. Model quality remains unmeasured here.
3. Package-manager recognition covers the literal plain argv forms listed in the program; unknown package forms/options become incomplete. `pnpm add` (including flags) needs an exact receipt. Aliases, executable wrappers, embedded scripts and arbitrary command side effects are not fully intercepted. A caller must retain those coverage limits.
4. Direct protected writes and observable protected **net** changes are covered. Edits restored before observation, ignored inputs, external writers and arbitrary indirect effects are not reconstructed from a final diff.
5. Dependency manifest reconciliation is **not implemented** in this new reference. A changed root/nested `package.json` explicitly produces `manifest_reconciliation_not_implemented`, rather than a false complete result. Lockfiles, transitive/install side effects and other package formats still need a reviewed observation/capability design. Do not mistake the legacy engine's separate manifest support for support in this artifact.
6. Review output can contain sensitive supplied information. Production caching/reporting needs deliberate retention, redaction and size limits; this fixture does not persist real source, model transcripts or user sessions.

## Next compiler milestone, not implemented here

Build the compiler around this executable contract: decompose source instructions; select deterministic/judgment/task/prompt primitives; expose ambiguous interpretations and missing capabilities; emit actual source-linked DML, effect manifest, data interface and positive/negative/unknown fixtures. Review their **exact diff and bindings**, then activate the exact bundle atomically through the trusted channel. Source or capability changes must invalidate review. The manifest in this folder is draft metadata, not a user approval or an active pin. No template-record selection or exported copy of the old integer template substitutes for that compiler.
