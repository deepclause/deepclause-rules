# Changelog

## Unreleased

- Add reviewed opt-in active-branch context as a structured `rules_session_context/1` / `param(session_context, Context)` evaluation parameter, with completeness metadata and a strict 128 KiB / 1,000-message cap. Preserve legacy fields/hashes; no automatic policy migration, transcript journaling or model forwarding. Recheck context for assessments/permissions without self-invalidating on usage records.
- Add contextual task-scope and final-answer review examples, bringing the cookbook to fourteen programs. Media omissions and unavailable context are explicit; provider-hook parity and real-model accuracy remain unqualified.
- Replace the dependency-approval cookbook's kind-only gate with a DML-owned `dependency_change/1` classifier: deterministic recognition first, bounded selected-model judgment fallback, and explicit change/unchanged/unknown decisions. Unknown or possibly truncated evidence defers in Guard; no automatic accepted-policy migration.
- Add real-SDK normalizer-to-DML and mock-pi regressions for workspace commands, manifest edits, exact permission routing, unavailable/invalid judgments and unknown tool scopes. Replies/UI are synthetic, not live accuracy or native/human qualification.

## [0.1.0-alpha.1]

First pi-focused development alpha candidate. This is not a claim of production/security or live-model qualification.

### Added

- Normal-chat rule teaching, readable executable DML, bounded synthetic behavior fixtures and one exact human confirmation before activation.
- Accepted-code history/pin, pending proposals, concurrent-save protection and hot refresh at the next supported boundary.
- Published SDK 0.7.2 semantic judgments, `task`/`prompt`/`llm`, DML-local agent tools and bounded SDK scopes using pi's selected model/authentication, streaming, cancellation and usage.
- Literal behavioral instructions for always/never/when habits, with Observe/pause suppression.
- Literal policy-owned recipes, scoped model/reasoning/judgment support and twelve complete cookbook programs.
- Exact scoped TUI one-use permissions, including View action and changed-input/session/revision rejection.
- Event-only semantic observations, bounded paired write-target observations and one eligible normal-agent finish follow-up.
- Two slash controls: `/dc-rules-active` and optional `/dc-teach-rules`. Read-only status/history/details and quiet successful turns.
- Built runtime included in Git source for pi's production-only package installation, without a compiler on the user's machine.

### Compatibility and limitations

- Archived deterministic policies preserve their original runtime/hashes until an explicitly reviewed change. Returning from event-only to snapshot tracking cannot invent earlier coverage.
- Verified unborn Git worktrees and durable request creation fix the earlier phantom-task startup failure; unchanged accepted policies need not be reapproved merely to reload extension fixes.
- DML language support is not host authority. Native registry/shell/repository IO, independent process evidence, forms/media/downloads/suspension and independently spawned processes are not supplied.
- Main-agent provider/context/header hooks are not automatically replayed for nested registry calls. Do not enable semantic policies when those hooks are required privacy/security boundaries.
- The SDK child is not an OS/network or hostile-code sandbox. Model judgments are neither human approval nor test evidence.
- **Claude Code and Codex integrations remain TODO.** Legacy replay/plumbing is retained for development compatibility, not a supported alpha integration.
- Genuine human TUI, credentialed model, native interception, clean-platform and cross-host qualification remain separate release gates.
