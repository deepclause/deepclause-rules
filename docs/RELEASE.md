# First-release checklist

## Release classification

Prepare **`0.1.0-alpha.1`**, a pi-focused development alpha. Publish under an **alpha** tag, never imply stable/security/live certification. **Claude Code and Codex integration remain TODO.** Retained legacy plumbing and replay do not change that scope.

Source preparation, GitHub push, npm publication and real-world qualification are different events. Do not claim any happened merely because this checklist or CI configuration exists. A human must authorize publication and confirm the GitHub namespace/visibility.

## Before the initial source push

1. Use Node 22.13–22.x or 24.x, pnpm 10.34.1, SDK 0.7.2 and pi 1.10.0. No sibling SDK/compiler or ambient provider fallback.
2. Freeze runtime source; typecheck, build, full tests and deterministic smoke. Exercise cookbook, behavioral injection, permissions/unknowns, cancellation, runtime transitions and source/working races.
3. Run legacy/event-DML/comparative pi zero-model benchmarks and actual offline pi loader. Record measured numbers/registration, not a universal latency guarantee or a genuine human/model run.
4. Verify package contents: compiled runtime, bin, skill/examples, README/CHANGELOG/LICENSE and public docs. Exclude dependency trees, workspace state, local policies/proposals/journals/sessions, raw captures, environment files and local research. Git intentionally includes compiled `dist/`, required for pi's production-only Git installs; verify it matches source.
5. Secret-scan the **exact intended/staged files**, including `dist/` and the synthetic conformance reference. Review suspicious paths/credential patterns and staged metadata; do not print secret values. Scan the final commit tree before push. Scanners reduce risk, not mathematical proof of absence.
6. Review/commit only the intended package root. Use privacy-preserving Git metadata where appropriate. Never add local `.pi/` runtime captures or use a broad forced add/force-push. Do not alter actual accepted user policies or host security settings.
7. Create the authorized GitHub repository and push only the reviewed branch. Verify the remote tree and the documented pi Git package source.

## Local automated commands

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

The build precedes tests. Build output is committed for Git consumers; CI should fail if a rebuild changes tracked output. Verify every script before use. Cached/offline tooling is preferred for local checks.

Package with `pnpm pack --out /tmp/deepclause-rules-alpha.tgz`; inspect archive names, runtime/skill byte identity and secret scan. A packed probe reusing development dependencies is not a clean independent dependency install.

## GitHub installation qualification

After source push, use a clean **isolated pi configuration**, not the user's real global/project settings, to run the README's Git installation. Verify checkout/ref, production dependencies, compiled extension and bundled authoring-skill loading. Actual no-prompt registration should expose exactly the two Rules slash controls. Do not send a model prompt or fabricate Apply during this check.

A one-shot `-e` loader and a successful dependency install are not genuine native rule enforcement. If dependency resolution/network or namespace access blocks a clean install, report it explicitly; do not label a reused-node_modules test clean.

## Real-user/manual gates still required

- Real native trust, ordinary-turn teaching, exact View DML/Apply and pending rejection/cancellation.
- Actual covered denial with independently unchanged sentinel and allowed ordinary work.
- Second reviewed rule, preserved comments/Guard, hot refresh and concurrent working-save behavior.
- Behavioral instruction in ordinary turns; pause/Observe suppression; question/handoff/cancellation prevent blind follow-up.
- Selected-model credentials, streaming/usage, task scopes, cancellation/model switching, fork/restart and no extra credentials/history.
- Exact one-use native permission; changed input/session/revision invalidation; other native hooks/approvals remain authoritative.
- Required privacy/security hook compatibility: **not supplied** for nested registry calls; do not enable this profile where those hooks are mandatory.
- Clean Node 22/24/platform installation and reproducible build; completed CI, not just workflow declarations.

Independent process/check evidence, immutable reads, DML-first CI, full overlays/reconciliation, cross-host qualification and hostile-code isolation are future work, not alpha acceptance claims. No AppArmor/security deployment is authorized by this checklist.

## Optional later npm publication

Only after a reviewed commit and explicit publisher decision, publish with the `alpha` tag using existing npm authorization. The manifest sets public access and the alpha tag. No automated publication, new account/key wizard, approval bypass or `--no-git-checks` is part of this task. GitHub installation does not require npm publication.
