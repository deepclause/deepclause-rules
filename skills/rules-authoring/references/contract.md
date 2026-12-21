# Internal policy contract: rules.event.v1

**Agent/host reference—not a user form.** Ordinary authors use readable DML helpers; users never assemble this envelope. See [DML and boundaries](../../../docs/DML.md) for the simple language interface. Semantic DML is implemented through pi's current model; the separate richer process/snapshot reference is still not a production bridge. All objects are strict: unknown fields reject. The source schema and validator are in `packages/contracts/src/program.ts` and `packages/compiler/src/program.ts`. Paths are workspace-relative; do not touch the separate DeepClause runtime config or skills.

## Candidate

```json
{
  "schema": 1,
  "contract": "rules.event.v1",
  "language": "dml",
  "baseRevision": null,
  "baseLegacyRevision": null,
  "expectedWorkingDigest": null,
  "code": "<complete DML, at most 32 KiB>",
  "summary": "One short, accurate consequence/coverage summary",
  "mode": "assist",
  "scope": "project",
  "sources": [{"kind":"file","path":"AGENTS.md","digest":"<64 lowercase hex SHA-256 of exact bytes>"}],
  "limitations": ["Explicit unsupported cases"],
  "capabilities": [],
  "retiredFixtures": [],
  "fixtures": ["<at least one fixture from each category: positive, negative, unknown>"]
}
```

- `language:"dml"` enables SDK computational/semantic DML and the host helper prelude. pi adds it automatically for new proposals. Omission preserves archived deterministic semantics and hashes; CLI/MCP callers set it explicitly for semantic programs. It is not a grant of host tools or native permissions.
- `baseRevision`: current accepted DML revision, or `null` if none. Legacy catalogue revisions are not DML base revisions. For an initial migration, `baseLegacyRevision` must match `status.baseLegacyRevision` (and the `legacyPolicyToReplace`); otherwise it is `null`. Both bases are rechecked after review so a concurrent legacy edit cannot be silently replaced.
- `expectedWorkingDigest`: SHA-256 of the current `policy.dml` bytes, or `null` only when absent. It binds the exact current copy before validation and again before/after review. Ordinary pi teaching stages changed `code` in the proposal instead of editing the protected file. The pi tool adds optional `publishWorking:true` when needed; after human acceptance the host publishes complete independent bytes with exclusive creation, retaining the previous inode and preserving racing saves. An existing copy is never truncated or renamed over with new bytes. A publication conflict leaves the accepted journal revision active and the concurrent working save intact. Older candidates without this optional field retain the exact-working-bytes requirement; archived bundle hashes remain compatible. Explicit direct edits require `/dc-teach-rules`, then a refreshed digest. This metadata belongs to the agent/host, not a user setup form.
- `mode`: `observe | assist | guard`; default `assist`. Only recognized Guard denial/approval blocks a tool. Native permissions are not granted by a pass.
- `sources`: 1–30 current `AGENTS.md`/`CLAUDE.md` file identities, or `{kind:"message",id:"<observed ID>",digest:"<observed digest>"}` from the host-supplied message binding. Do not invent IDs. Direct interactive pi messages/Adjust input have host-observed bindings; RPC/assistant text does not become a human source. Accepted message-source bindings survive the bounded observation cache. A manual edit may instead cite `{kind:"working",path:".pi/deepclause/rules/policy.dml",digest:"<current working digest>"}`. That digest must equal `expectedWorkingDigest` and current bytes; refresh working-source refs on each edit. It is provenance, not proof of human authorship or approval; prior accepted bundles retain older source history.
- Each fixture is `{name, category, input, expected}` with optional synthetic `modelReplies` and `judgeReplies`. A model reply is `{text, toolCalls?:[{id,name,arguments}]}`; judge replies are one array per batch, with `{value?,probability?}` per question. SDK task/prompt replies must call `set_result` and `finish`, not merely return prose. Runtime brokerage permits 16 model/judge/input effects; fixture scripts are likewise bounded. Validation never makes live model requests. These examples are not evidence of real model accuracy or process execution. Names are unique IDs, categories `positive | negative | unknown`. Maximum 20. `expected` is an exact ProgramResult; omitted default arrays normalize to `[]`. New code is also tested against unretired previous fixtures. List intentionally retired previous fixture names in `retiredFixtures`; review surfaces this explicitly.
- The total serialized candidate is at most 256 KiB. The short `summary` is 1–400 chars. Reasons and each limitation are 1–1600 chars without terminal control characters. DML code also rejects terminal control bytes (ordinary CRLF/tab/newline are allowed).
- No `approval`, `confirmation`, `activePin`, shell effect, model selection or capability grants are accepted. `capabilities` must be empty. Task scope is not yet supported.

## Input / fixture input

```json
{
  "schema": 1,
  "phase": "before",
  "host": "pi",
  "revision": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "task": "fixture-task",
  "turn": "fixture-turn",
  "mode": "guard",
  "intent": "work",
  "operation": {"tool":"write","kind":"write","paths":["src/generated/schema.ts"]},
  "baseline": "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "snapshot": "cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
  "changedPaths": [],
  "observations": {"files":{},"coverage":[]},
  "outcome": null,
  "repairAvailable": false
}
```

`phase`: `start | request | before | after | finish | abort`. `host`: `pi | codex | claude`. `intent`: `work | handoff | question | progress | unknown` (inferred host-side guidance, not proof of completeness). IDs start with a letter/digit and contain 1–128 chars of letters, digits, `._:-`. Digests are 64 lowercase hex.

`operation` is null except before a tool; otherwise `{tool,kind,paths,argv:[],cwd:".",manager?,packages:[],dependencyClass:"unknown",coverage:[]}`. Defaults are shown. `kind`: `command | write | dependency | unknown | read`. `manager` is an optional observed string; `dependencyClass`: `production | development | optional | peer | unknown`. A normalized operation is a mechanical observation, not a TypeScript applicability label. `paths` have workspace-relative targets; unsupported shell/wrapper effects remain explicit unknown/coverage, not proof of absence.

In semantic mode `observations.files` is empty, `changedPaths` is not a repository-change feed, and baseline/snapshot digests are event-observation markers with explicit coverage gaps. Optional `context` is up to 16,000 characters of current request/proposed tool arguments, transient at runtime; it is untrusted data, not implicit file-content access. In archived deterministic mode, `observations.files` maps bounded observed file paths to digests/markers and `changedPaths` is accumulated net change from this task's baseline; it is not an immutable file-content snapshot or a never-edited proof. `coverage` lists mechanical gaps. `outcome`, when present, is `{callId:string|null,exitCode:integer|null,failed:boolean,cancelled:boolean}` from the host. Missing exit codes stay null. This v1 launch subset does **not** provide accumulated, definition-bound trusted check receipts to a finishing DML run. Never manufacture them.

## Result / fixture expected

```json
{
  "kind": "deny",
  "reason": "Generated artifacts are protected",
  "ruleIds": ["generated-artifacts"],
  "evidenceIds": [],
  "results": []
}
```

`kind`: `pass | advise | deny | approval | continue | incomplete`. `reason` is mandatory. `ruleIds`, `evidenceIds`, `results` default to `[]`; `nextStep` is optional. Evidence IDs returned by DML do not become trusted authority: the host clears them and supplies only its own bound one-use approval IDs.

A result row is `{ruleId,status,reason,required,paths:[],evidenceIds:[],coverage:[]}`; arrays default to empty. `status` is `passed | failed | pending | stale | unknown | skipped | guidance | violation | approved`. These are DML assessments, not fabricated process receipts.

`approval` is meaningful only before a recognized operation in Guard mode. The host creates a task/turn/revision/operation-bound, expiring request. A real supported pi TUI opens **Allow once / Keep blocked** for the exact pending operation; session/branch/revision changes invalidate it. Trusted terminal `dc-rules approve <id>` remains an advanced compatibility route; native permissions still apply. No assistant text can approve. `continue` is permitted only at eligible finish, once per task turn, never for cancellation, progress-only requests or repeated stop continuations. It is a focused ordinary-agent repair proposal, not authorization to run commands.

## Semantic DML (`language:"dml"`)

Optional semantic candidate metadata `contextAccess: {"scope":"branch"}` requests transient active-branch visible-text/tool context; `includeSystemPrompt: true` explicitly includes system instructions. No default is inserted into archived candidates. The pi proposal tool preserves existing access on ordinary semantic edits and treats an explicit `contextAccess:null` as removal; canonical CLI/MCP candidates omit the field for no access. Review must explain this data exposure and the unreplayed privacy-hook limitation. Never enable where those hooks are mandatory controls.

Fixtures may add a synthetic `sessionContext` sidecar (not a field of `input`). It is exposed only when the candidate requests access. Use schema 1 snapshot fields `source`, `sessionId`, `contextVersion`, `phase`, `current`, `messages`, optional `systemPrompt`/`model`, `coverage`. Message fields are `entryId`, `origin`, `role`, `content`. Coverage is `{status:"complete"|"partial"|"unavailable",compacted:boolean,omissions:[],providerEquivalent:false}`. Export is capped at 128 KiB / 1,000 messages; oversize/unavailable returns no transcript, media omissions are partial, and provider-private/reasoning fields are excluded. Never store actual conversation in source/fixtures. See the full [snapshot contract](../../../docs/DML.md#active-branch-context-parameter).

DML reads `rules_session_context(Context)` or `param(session_context, Context)`; `rules_session_context_complete` checks coverage. Existing `rules_context/1` remains the 16,000-character current-operation string. Snapshot data is neither automatically forwarded to tasks/judgments nor added to `rules_event`/persistent task bodies. The transcript is not human consent or independent process evidence.

Use SDK judgments (`choose/4`, `rate/4`, `verify/3`, `probability/3`, `holds/2,3`, `judge/2`), `task`, `prompt`, `llm`, DML-defined tools, backtracking and constraints. Host helpers avoid JSON construction. Model calls use pi's selected model/authentication/native instructions/streaming/cancellation/usage; foreign model/provider selection cannot add credentials. There is no live inference during synthetic validation.

Load-time initialization/compiler hooks and file-loading directives are rejected; selected standard-library imports and static declarations are allowed. This is executable trusted code, not a hostile-Prolog sandbox. SDK external tools remain unregistered, direct fetch is denied, and pi's native registry is never exposed. Forms/media/downloads/suspension, repository capabilities, accumulated independent test evidence and task overlays remain unavailable. Full language support is not unrestricted SWI/host access.

Semantic startup is bounded at 20 s and evaluation/validation at 90 s; 384 MiB heap, 200,000 gas/run, 16 broker effects, 200 forwarded events, 512 KiB broker messages and one bounded final decision. Unavailable effects/model failures do not become fake answers or evidence. Plain text answers are advice; use explicit decision helpers for permission/blocking. Semantic Guard failures keep actions including reads blocked; other native permissions are unchanged.

## Archived deterministic DML (language omitted)

The deterministic runtime and validator refuse models, judgments, external tools, mutable clauses, directives outside the allowlist, module-qualified/variable goals and unqualified effects. Allowed directives are only `use_module(library(http/json))` and `library(clpfd|clpq|clpr)`. Use ordinary unquoted ASCII predicate names and double-quoted data; Unicode comments/string content is permitted. Quoted atoms/backtick literals, DCG/SSU rules, dotted dict-function syntax, `format`, arbitrary meta-calls, source evaluation and shell/file IO are intentionally unavailable. Pure user-defined predicates, JSON/dict operations, string/list processing, bounded recursion and common pure arithmetic/CLP are supported; validation will report an unsupported name rather than enabling it. `findall`, `forall`, `once`, `catch` and a small pure meta subset have statically checked goal positions. This is a conservative launch subset, not a universal Prolog safety theorem or OS sandbox.

Execution uses published SDK 0.7.2 in a child with 384 MiB heap limit, temporary working directory, restricted environment, rejecting explicit model/judgment backends, denied fetch and empty tool whitelist. Startup deadline is 20 s; one runtime request 10 s; candidate fixture batch 30 s; gas 200,000/run. Cancellation kills the child; backend/interpreter failure never fabricates an answer. Only exactly one bounded JSON answer is accepted. Repository JSON is passed as a data argument, never concatenated as executable source.
