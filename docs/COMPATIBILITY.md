# Compatibility and TODO

## Supported alpha target

| Component | Pin / scope |
|---|---|
| pi | **1.10.0** development/runtime qualification pin |
| Node | `>=22.13.0 <23 || >=24.0.0 <25`; Node 24 is a CI target, not proof a run completed |
| pnpm | **10.34.1** for development |
| deepclause-sdk | Published **0.7.2**, not a sibling checkout/compiler |
| Product host | **pi only** |
| Git | Worktree required; verified unborn branches supported |

The host-provided pi package is declared as a peer (`*`) per pi packaging guidance and is not bundled. A runtime version gate and the exact development dependency retain the 1.10.0 qualification boundary; the peer range is not a promise to support every pi version.

Git installation ships built `dist/`: pi's production-only dependency install does not require TypeScript or pnpm to compile the extension. Root runtime dependencies must be installed by pi. Npm publication is a separate optional human action, not required for GitHub installation.

Only `/dc-rules-active` and optional `/dc-teach-rules` are registered. Existing standalone review/history/status/resume names are consolidated into the first control. Other extensions' slash/tool namespaces, native tool permissions and active-tool policies are not rewritten.

## DML runtime compatibility

New pi-authored proposals use semantic DML. Omitted `language` retains the archived deterministic runtime/hashes; explicit advanced `deterministic:true` restores/preserves it and cannot be combined with `language:'dml'`. Mode/runtime changes appear in review; Assist is a new-policy default, not a silent downgrade of existing Guard.

Semantic mode uses event-only observations. Switching back to snapshots starts an honest new baseline and declares earlier event-only work uncovered. It must not inherit historical changes/check evidence. Unsupported operations, directory/pattern reads, shell wrappers/aliases and indirect writes are declared gaps, not fabricated coverage.

The public SDK execution-module API supplies DML computation and scopes. Only the current selected model (`pi-active` alias), self-reported judgment capabilities and immutable literal policy recipes are bridged. Native tool execution, repository IO, independent process evidence, media/forms/suspension/downloads and independently spawned DML processes remain unavailable. See [the complete profile](DML.md).

## Security/privacy extensions

Active-branch context export is an optional reviewed semantic-policy profile, not a new default. `rules_context/1` and archived hashes remain compatible. `rules_session_context/1` reads a public-projection/boundary snapshot with explicit omissions and a 128 KiB / 1,000-message cap; system instructions require a separate opt-in option. It is not a byte-identical final provider request or access to other branches/compacted originals. Native reasoning/provider metadata and media payload blocks are excluded. A custom message or a summary is not human approval, and visible tool text is not independent check evidence.

Normal pi tool hooks/approvals remain authoritative. Nested registry inference does **not** automatically replay the main agent's context/provider-payload/provider-header/response hooks or all request settings. Do not enable semantic policies if those hooks are a required privacy/security control. No compatibility with such controls is claimed without an explicit qualified bridge.

A native TUI Apply or Allow once is a real authority event; generic `hasUI`, RPC/MCP responses, model text and synthetic test answers are not real-human qualification. Policy code is trusted executable code, not sandboxed hostile input.

## TODO integrations and release gates

- **Claude Code: TODO.** No supported conversational teaching/review/model/event integration in this alpha.
- **Codex: TODO.** No supported conversational teaching/review/model/event integration in this alpha.

Legacy hook helpers and documentation-derived three-host replay fixtures are retained internally for regression/development, not advertised as usable integrations. New CLI installation accepts pi only; unsupported host installs report TODO without editing their native settings. Native trust/API/version/sandbox requirements for other hosts need separate future design and qualification. No OS settings are changed.

Actual credentialed/human/native and clean-platform checks remain outstanding even for pi. See [release gates](RELEASE.md); SDK fixtures, loader registration and declarations of CI jobs are narrower evidence.
