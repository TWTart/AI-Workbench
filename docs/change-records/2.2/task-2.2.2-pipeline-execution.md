# Task 2.2.2 Pipeline Execution Development Change Record

Status: Completed / Accepted

Date: 2026-08-13

## Task Name

Task 2.2.2 Pipeline Execution Implementation

## Objective

Implement the server-only Pipeline Execution core driven by an authoritative Scheduler Runtime Execution Context. The service coordinates Claim validation, the accepted GitHub Source Adapter, deterministic normalized candidate validation, ranking preparation, frozen Snapshot/Manifest generation interfaces, and Claim finalization without directly accessing the Claim table, Supabase, or any Persistence API.

## Milestone

Phase 2.2 — AI Intelligence Data Pipeline

## Task ID

2.2.2-Pipeline-Execution

## Dependencies

- GitHub Source Adapter: Completed / Accepted.
- Claim Control Plane: Completed / Accepted.
- Scheduler Runtime Implementation: `5bb05f579646c9a2e02ffaa6ed83b4a20244fbe0`.
- Scheduler Runtime Acceptance: `dab8131fe3f6923b55a4be5324aeeafae0357e8c`.
- H-0 through H-5: Frozen and reused without modification.

## Sub Tasks

- Authoritative Scheduler Runtime Claim start and finalization coordination.
- Deterministic Source Adapter request construction from one Execution Context.
- Registry, execution identity, analysis context, normalized Repository, Metrics, and Profile Attribution validation.
- Stable ranking-preparation contract and deterministic candidate ordering.
- Injected Snapshot generation boundary plus frozen Manifest generation/validation.
- Complete/Partial result assembly and safe failure classification.
- Focused lifecycle, boundary, determinism, and credential-sanitization tests.

## Added Files

- `src/features/ai-intelligence-center/services/github-pipeline-execution-service.ts`
- `src/features/ai-intelligence-center/services/github-pipeline-execution-service.test.ts`
- `docs/change-records/2.2/task-2.2.2-pipeline-execution.md`

## Changed Files

None.

## Removed Files

None.

## Affected Layers

- Frontend Layer: None.
- API Layer: None; no API Route, Server Action, browser entry, Cron endpoint, or Dashboard contract was added.
- Service Layer: Added the server-only Pipeline Execution orchestration boundary.
- Database Layer: None; no Schema, Type, Migration, RPC, table, or Persistence API change.
- Infrastructure Layer: None; no Cron, Queue, Worker, trigger, or Source Artifact storage was added.
- Documentation Layer: Added this Development Change Record.

## Pipeline Flow

```text
Scheduler Runtime
↓ authoritative Execution Context / Claim Fence
Pipeline Execution Service
↓
GitHub Source Adapter
↓
Frozen B-1–B-6 normalized and deduplicated candidates
↓
Deterministic normalization validation
↓
Ranking Preparation
↓
Snapshot Generator Interface
↓
Frozen Manifest Contract
↓
Scheduler Runtime Claim finalization
```

The Pipeline Execution service does not duplicate Source acquisition, normalization, pagination, deduplication, retry, rate-limit, classification, growth, ranking, digest, Manifest, Persistence, or Claim lifecycle logic.

## Execution Context and Claim Interaction

- Input must be a claimed Scheduler Runtime Execution Context.
- Scheduler Runtime performs authoritative Claim/Fence validation before source acquisition.
- The Pipeline derives `scheduledFor`, `analysisAt`, `analysisDate`, and execution identity from that Context and does not read the current time or generate a random identity.
- Claim acquisition and lifecycle writes remain in Scheduler Runtime → Claim Repository → fixed Claim RPC.
- The service contains no direct Claim table write, Supabase client, `.from()`, `.rpc()`, or SQL.
- Active failures are finalized through Scheduler Runtime; uncertain finalization preserves `recoveryRequired` without reporting success.

## Step Lifecycle

The immutable result records this stable order:

1. `claim_validation`
2. `source_acquisition`
3. `normalization_validation`
4. `ranking_preparation`
5. `snapshot_manifest_generation`
6. `claim_finalization`

Each step is `pending`, `completed`, or `failed`. Complete acquisition completes the Claim as succeeded. Partial acquisition remains Partial, requires a shadow-only Manifest, and completes the Claim as partial. A failure after Claim start attempts a safe failed-Claim finalization; finalization uncertainty is exposed as Recovery Required.

## Data and Contract Impact

- Preserves GitHub Source Adapter Registry Version, coverage, safe statistics, coherent Rate Limit metadata, Profile Attribution, and normalized Repository candidates.
- Ranking preparation uses the frozen GitHub Repository ID identity and Source Adapter deterministic candidate order.
- Snapshot generation is an explicit injected interface. The Task does not invent a second Snapshot implementation.
- Manifest generation reuses the frozen `createGithubAiPublicationManifest` contract.
- No Source Artifact or Pipeline result is persisted by this Task.

## Error Handling and Security Impact

- Stable Pipeline error codes distinguish input, Claim validation, Source acquisition, normalization, ranking preparation, Snapshot generation, Manifest generation, and Claim finalization failures.
- Errors expose only safe execution/Claim identity, failed step, stable Source error code, Recovery Required flag, and bounded step states.
- Raw causes are not stored or serialized.
- GitHub Token, Authorization Header, Service Role credentials, raw GitHub responses, raw database errors, raw queries, and sensitive payloads are not accepted or returned.
- The implementation is `server-only`; no browser write or execution entry was added.

## Database Impact

None.

- No Schema, Database Type, Migration, RPC, constraint, RLS, grant, or Persistence API change.
- No Production or Preview database access.
- `github_ai_daily_pipeline_claims` remains the sole Claim source and is accessed only through the accepted Scheduler Runtime/Claim Control Plane.

## API Impact

Internal server-only Service contract only. No HTTP, Dashboard, browser, Cron, Queue, Worker, or external API contract was added.

## Frozen Boundary Impact

Preserved without modification:

- H-0 through H-5;
- B-1 through B-6;
- `github_ai_rankings`;
- `ai_discovery_snapshots`;
- Snapshot Contract;
- Manifest Contract;
- Scheduler Runtime and Claim Control Plane contracts;
- Owner Isolation;
- Browser Write Boundary;
- Legacy Compatibility Boundary.

## Testing Result

- Pipeline Execution focused tests: 1 file, 12 tests passed.
- Full Test Suite: 45 files, 573 tests passed.
- TypeScript (`tsc --noEmit`): passed.
- ESLint: passed.
- Production Build: passed.
- `git diff --check`: passed.
- Direct boundary scan: no Claim table reference, `.from()`, `.rpc()`, Supabase client, environment credential access, Cron, Queue, Worker, or Dashboard dependency in the implementation.

Focused coverage includes deterministic success, Partial/Shadow propagation, authoritative Claim validation, Registry and execution-context mismatch rejection, normalized candidate validation, Source error classification, Snapshot/Manifest separation, Recovery Required propagation, credential sanitization, and direct-boundary scanning.

## Known Limitations

- This Task does not add Cron, Queue, Worker, Source Artifact Persistence, Dashboard API, or UI.
- It provides no automatic trigger; a trusted server-side caller must invoke the Pipeline with a Scheduler Runtime Execution Context.
- The Source Adapter result contains current normalized Metrics but not the Metrics history and repository first-seen inputs required by the frozen ranking/snapshot pipeline. Therefore this Gate exposes a Snapshot Generator interface and does not claim to independently implement or persist the complete H-5 intelligence analysis.
- No Pipeline output is persisted by this Task. Snapshot/Manifest Persistence remains exclusively in the frozen H-5 boundary and was not modified.

## Commit Hash

- Task 2.2.2 Pipeline Execution Implementation: `2c714b8abb6aa3799103a6a49fb8de4a37c29b1a`
- Original Change Record: `8ff62bc46bf0048c779bc92b2cf74ba0bfce59f1`

## Acceptance Status

- Implementation: Completed.
- Human acceptance: Completed on 2026-08-13.
- Pipeline Execution: Completed / Accepted.
- Next authorized Gate: Task 2.2.3 Source Artifact Persistence.
- Next Gate status: Authorized / Not Started.
- Cron, Queue, Worker, Pipeline Coordinator, Dashboard API, and UI remain prohibited, not started, and outside this authorization.

## Rollback Method

Revert the implementation Commit:

```text
git revert 2c714b8abb6aa3799103a6a49fb8de4a37c29b1a
```

The Change Record Commit can be reverted independently. No database rollback is required because this Task contains no database change.
