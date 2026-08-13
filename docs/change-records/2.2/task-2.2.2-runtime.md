# Task 2.2.2 Scheduler Runtime Development Change Record

Status: Completed / Accepted

Date: 2026-08-13

## Task Name

Task 2.2.2 Scheduler Runtime Implementation

## Objective

Implement the server-only Scheduler Runtime core on top of the accepted Claim Control Plane. The Runtime creates deterministic execution contexts, acquires the sole daily Claim through the existing Claim Repository/RPC boundary, coordinates lifecycle transitions, and fails closed when Owner, execution identity, fencing generation, or attempt validation does not match the authoritative Claim.

## Milestone

Phase 2.2 — AI Intelligence Data Pipeline

## Task ID

2.2.2-Runtime

## Dependencies

- P1 Claim Migration: Completed / Accepted
- Claim Control Plane Design: Completed / Accepted
- Claim Control Plane Implementation: `a613be232cf00d43707f5f3e228e986ba6d2b99a`
- Claim Control Plane Acceptance: `d692520b0bf0fb5ee55a39a12cafc2a66f503ead`
- Scheduler Runtime Gate Sync: `6312a9d66d0d864a2369080a72dc7b840a65f34e`

## Sub Tasks

- Deterministic server-only Execution Context creation.
- Runtime `created → claimed → running` coordination.
- Claim heartbeat, completion, failure, Recovery Required, explicit recovery, and reclaim coordination.
- Owner, execution identity, fencing generation, and attempt validation against authoritative Claim readback.
- Stable credential-safe Runtime error contract.
- Focused lifecycle, idempotency, fencing, Owner, and failure tests.

## Added Files

- `src/features/ai-intelligence-center/services/github-daily-pipeline-scheduler-runtime.ts`
- `src/features/ai-intelligence-center/services/github-daily-pipeline-scheduler-runtime.test.ts`
- `docs/change-records/2.2/task-2.2.2-runtime.md`

## Changed Files

None.

## Removed Files

None.

## Affected Layers

- Frontend Layer: None.
- API Layer: None; no Route Handler, Server Action, Cron endpoint, browser entry, or external response contract was added.
- Service Layer: Added the server-only Scheduler Runtime state machine and immutable Execution Context contract.
- Database Layer: None; the Runtime reuses the accepted Claim Repository and fixed Claim RPCs.
- Infrastructure Layer: None; no Cron, Queue, Worker, trigger, or Pipeline Coordinator was added.
- Documentation Layer: Added this Development Change Record.

## Runtime Architecture Impact

The Runtime adds one composition boundary:

```text
Scheduler Runtime
↓
Claim Repository
↓
Fixed Claim RPC
↓
github_ai_daily_pipeline_claims
```

The Runtime contains no Supabase client, `.from()` call, `.rpc()` call, SQL, or direct table write. `github_ai_daily_pipeline_claims` remains the sole persisted Claim source.

Runtime `created` and `claimed` are process-local orchestration states. The accepted database lifecycle remains unchanged: acquisition atomically creates a `running` Claim, and the existing RPCs persist `succeeded`, `partial`, `failed`, or `recovery_required` terminal/recovery states.

## Execution Context

The immutable Context is created only from explicit canonical timestamps. It does not read the current time, generate a random identity, accept an Owner ID, or contain credentials. After Claim acquisition, the safe execution identity is the authoritative Claim ID. The Context carries:

- Runtime version;
- execution and Claim identity;
- UTC daily slot and lifecycle timestamps;
- fencing generation;
- attempt number;
- Runtime lifecycle trace.

Duplicate acquisition does not return an executable Context. It returns a read-only existing-execution summary, preventing another delivery from assuming ownership of the active Fence.

## Claim Lifecycle Impact

Supported Runtime coordination:

```text
created
↓
claimed
↓
running
├─ completed (persisted succeeded / partial)
├─ failed
└─ recovery_required
   ├─ failed (explicit recovery)
   └─ claimed → running (explicit reclaim with Fence +1 / Attempt +1)
```

No automatic recovery, trigger, Worker, or Pipeline execution is introduced.

## Fencing and Owner Validation

Before active lifecycle writes, the Runtime performs Owner-scoped authoritative readback and validates:

- Claim ID equals execution identity;
- scheduled slot matches the Context;
- Owner matches the trusted server configuration;
- fencing generation matches;
- attempt matches;
- persisted lifecycle is compatible with the requested transition.

The fixed RPC revalidates Owner, status, and Fence atomically at write time. Returned transition rows are validated again before Runtime success is reported. Stale or forged Contexts fail closed.

## Database Impact

None.

- No Schema, table, column, constraint, index, RLS, grant, Database Type, Migration, or RPC change.
- No Production or Preview database access.
- No direct write to `github_ai_daily_pipeline_claims`.

## API Impact

Internal server-only Service contract only. No browser, HTTP, Dashboard, Cron, Worker, Queue, or public API was added.

## Security Impact

- `server-only` is enforced at module entry.
- Owner ID is resolved from the trusted server configuration and is not accepted in Runtime input or emitted in Execution Context.
- All Claim writes remain confined to the existing Claim Repository/RPC boundary.
- Runtime errors expose only stable codes and safe execution/Claim/Fence/attempt metadata.
- Failure summaries are credential-sanitized before being passed to the Claim Repository.
- Raw database errors, SQL, GitHub Tokens, Authorization Headers, Service Role credentials, raw queries, and sensitive payloads are not exposed.

## Frozen Boundary Impact

Preserved without modification:

- H-0 through H-5;
- B-1 through B-6;
- `github_ai_rankings`;
- `ai_discovery_snapshots`;
- Snapshot Contract;
- Manifest Contract;
- Claim Control Plane RPC and Repository contracts;
- Owner Isolation;
- Browser Write Boundary;
- Legacy Compatibility Boundary.

## Testing Result

- Scheduler Runtime focused tests: 1 file, 14 tests passed.
- Full Test Suite: 44 files, 561 tests passed.
- TypeScript (`tsc --noEmit`): passed.
- ESLint: passed.
- Production Build: passed.
- `git diff --check`: passed.
- Direct persistence boundary scan: no `.from()`, `.rpc()`, Supabase client, Claim table name, Cron, Queue, Worker, or Pipeline Coordinator reference in the Runtime implementation or test.

## Known Limitations

- No Cron, Queue, Worker, Pipeline Coordinator, Source Artifact Persistence, Dashboard API, or UI is implemented.
- The Runtime coordinates Claim ownership and lifecycle only; it does not execute GitHub acquisition or the H-5 Intelligence Pipeline.
- Recovery and reclaim are explicit trusted calls; no automatic stale-execution detector or recovery trigger exists.
- `claimed` is a Runtime orchestration state because the frozen Claim RPC persists acquisition directly as `running`; no database status was added.

## Commit Hash

- Task 2.2.2 Scheduler Runtime Implementation: `5bb05f579646c9a2e02ffaa6ed83b4a20244fbe0`
- Original Change Record: `c409266ee24f3273735ca269645ca4661bec98e9`

## Acceptance Status

- Human acceptance: Completed on 2026-08-13.
- Scheduler Runtime Implementation: Completed / Accepted.
- Next authorized Gate: Task 2.2.2 Pipeline Execution.
- Next Gate status: Authorized / Not Started.
- Cron, Queue, Worker, Pipeline Coordinator, Source Artifact Persistence, Dashboard API, and UI remain prohibited, not started, and outside this authorization.

## Rollback Method

Revert the implementation Commit without changing the accepted Claim Schema or Control Plane:

```text
git revert 5bb05f579646c9a2e02ffaa6ed83b4a20244fbe0
```

The Change Record Commit can be reverted independently. No database rollback is required because this Task contains no database change.
