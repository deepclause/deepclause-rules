# Conformance map

The Node test runner executes every `tests/*.test.mjs` on each pull request. These are deterministic/replay tests, not credentialed live host certification.

| Contract | Tests |
|---|---|
| Published SDK, safe facts, empty policy, cancellation and no stale worker facts | contracts.test.mjs, worker.test.mjs |
| Structured input/output, deny rather than allow, Stop shape, child isolation, missing native outcomes | adapters.test.mjs |
| pi final actionable boundary, preserving other entries, notification-only settlement, no dc_* collisions | adapters.test.mjs |
| Passing then edited, one repair, fresh receipt, failed/empty/TAP/cancelled/truncated/racing outcomes | engine.test.mjs |
| Dirty baselines, restored/renamed/protected/untracked/hostile paths and symlinks | engine.test.mjs, contracts.test.mjs |
| Exact approvals, transaction concurrency, identity collision/replay and resume without authority transfer | engine.test.mjs |
| Persistent pin, source/lock/definition drift and unknown evaluation | engine.test.mjs |
| Markdown templates, guidance fallbacks, conflicts and source deduplication | contracts.test.mjs |
| Installer idempotency, backups, pre-existing ownership and modified-loader preservation | adapters.test.mjs |
| Advisory model opt-in, exact-input cache, citations, uncertainty, offline/timeout | contracts.test.mjs |
| Trusted-base CI, candidate weakening, missing evidence, isolated checkout and exit priority | ci.test.mjs |
| Private sockets, serial clients, restart/orphan continuity and worktree isolation | worker.test.mjs |

For credentialed acceptance use `scripts/live-smoke.mjs` and `docs/RELEASE.md`. Never satisfy a live gate by copying a replay result into its column.
