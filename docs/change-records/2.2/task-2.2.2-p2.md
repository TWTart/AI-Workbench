# Task 2.2.2-P2 Development Change Record

Status: Completed / Accepted

Date: 2026-08-13

## Task Name

Scheduler Claim Control Plane Implementation

## Objective

Implement the separately authorized server-only Claim Control Plane on top of the accepted `github_ai_daily_pipeline_claims` table. The Control Plane provides fixed Owner-scoped transaction RPCs, fencing-aware lifecycle transitions, explicit Recovery/Reclaim, authoritative readback, stable credential-safe errors, and a narrow Repository boundary without implementing Scheduler Runtime or any trigger/coordinator infrastructure.

## Milestone

Phase 2.2 — AI Intelligence Data Pipeline

## Task ID

2.2.2-P2

## Dependencies

- Task 2.1.3-H frozen Tag: `ai-intelligence-ingestion-v2.1.3`
- Task 2.2.2-P1 Claim Migration: `42ada9c7f5b2c67fe0fedef677a5dfcd72140169`
- Claim Control Plane Governance Sync: `cd12db70b94360d08d0416e81f619aaed3c2edf5`
- Task 2.2.2 Claim Control Plane Design: Completed / Accepted

## Changed Files

- `src/lib/supabase/database.types.ts`

## Added Files

- `supabase/migrations/202608130002_github_ai_daily_pipeline_claim_control_plane.sql`
- `src/features/ai-intelligence-center/repositories/github-daily-pipeline-claim-repository.ts`
- `src/features/ai-intelligence-center/repositories/github-daily-pipeline-claim-repository.test.ts`
- `src/lib/supabase/github-ai-daily-pipeline-claim-control-plane-migration.test.ts`
- `docs/change-records/2.2/task-2.2.2-p2.md`

## Removed Files

None.

## Affected Layers

- Frontend Layer: None.
- API Layer: Added internal Supabase RPC type mappings only; no HTTP route, Server Action, browser API, or external contract was added.
- Service Layer: Added one server-only Claim Repository as the sole application boundary for Claim acquisition, readback, lifecycle, Fencing, and Recovery operations.
- Database Layer: Added seven fixed `SECURITY DEFINER` Claim RPCs through one forward-only Migration. No table, column, CHECK, index, RLS, or existing RPC was changed.
- Infrastructure Layer: None. Scheduler Runtime, Cron, Worker, Queue, and Pipeline Coordinator remain unimplemented.
- Governance Documentation: Added this Change Record.

## RPC Implementation

Migration:

- `202608130002_github_ai_daily_pipeline_claim_control_plane.sql`

Fixed RPCs:

- `acquire_github_ai_daily_pipeline_claim(...)`;
- `heartbeat_github_ai_daily_pipeline_claim(...)`;
- `complete_github_ai_daily_pipeline_claim(...)`;
- `fail_github_ai_daily_pipeline_claim(...)`;
- `mark_github_ai_daily_pipeline_claim_recovery_required(...)`;
- `recover_github_ai_daily_pipeline_claim_to_failed(...)`;
- `reclaim_github_ai_daily_pipeline_claim(...)`.

Acquisition uses an Owner/UTC-slot transaction advisory lock plus the existing unique `(owner_id, scheduled_for)` identity. It returns one of `acquired`, `already_running`, `already_completed`, `already_failed`, or `recovery_required` and never creates a second Claim for the same Owner/day.

Every lifecycle write locks the Owner-scoped Claim, validates the expected source status and `fencing_generation`, performs a fixed transition, and returns the authoritative row. Exact terminal or reclaim replays are idempotent; conflicting replays fail closed.

## Claim Lifecycle

Persisted states remain exactly the P1 states:

```text
no row
↓ acquire
running
├─ succeeded
├─ partial
├─ failed
└─ recovery_required
   ├─ failed
   └─ running (explicit reclaim, Fence +1, Attempt +1)
```

- No new lifecycle status was added.
- Terminal states cannot be reopened or overwritten.
- Recovery Required does not claim a terminal outcome.
- Reclaim is explicit, accepts only `recovery_required`, and is bounded to three total attempts.
- Heartbeat updates only `updated_at` for one matching running Fence.

## Repository and Error Boundary

The new Repository:

- is marked `server-only`;
- resolves Owner identity inside the trusted boundary;
- accepts no Owner ID, SQL, Query, arbitrary status, or JSON patch from callers;
- exposes fixed acquire/read/heartbeat/complete/fail/recovery/reclaim operations;
- validates RPC response shape before returning it;
- sanitizes bounded failure summaries with the existing Credential Sanitizer;
- maps raw database failures to stable Claim error codes;
- performs authoritative readback after an uncertain acquisition or transition response;
- returns safe `claimId`, expected Fence, and `recoveryRequired = true` when a transition remains unresolved.

The Repository uses direct `.from()` only for Owner-scoped SELECT readback. Every write goes through one of the fixed RPCs.

## API Impact

Internal server-only Persistence boundary only. No Cron endpoint, Scheduler trigger, browser API, Route Handler, Server Action, Dashboard endpoint, or public RPC execution was added.

Database Types were synchronized only for the seven new RPC signatures, as required by the project database-change rules.

## Database Impact

Additive functions only:

- no new table or column;
- no P1 table semantic change;
- no data backfill;
- no existing Migration edit;
- no RLS change;
- no table-level write grant;
- no Production or Preview Migration execution.

The accepted `github_ai_daily_pipeline_claims` table remains the sole Claim source.

## Security Impact

- All seven RPCs are `SECURITY DEFINER` with an empty fixed `search_path` and fully qualified objects.
- Default/public, `anon`, and `authenticated` execute privileges are revoked.
- Execute is granted only to `service_role`.
- Service Role retains SELECT-only table access and has no INSERT, UPDATE, or DELETE privilege.
- Cross-owner Claim lifecycle operations are rejected inside the database even for a Service Role caller.
- Fencing validation occurs in the same transaction as every lifecycle update.
- Failure inputs are bounded and credential-sanitized before RPC invocation.
- Raw SQL, PostgreSQL errors, GitHub Token, Authorization Header, Service Role credentials, raw Query, and sensitive Payloads are not exposed.

## Testing Result

- Claim Control Plane focused Migration/Repository tests: 2 files, 15 tests passed.
- Full Test Suite: 43 files, 547 tests passed.
- TypeScript (`tsc --noEmit`): passed.
- ESLint: passed.
- Production Build: passed.
- `git diff --check`: passed.
- Clean full Migration chain in an isolated PostgreSQL cluster: passed.
- Real concurrent same-Owner/same-slot acquisition: exactly one `acquired`, one `already_running`, and one persisted Claim.
- Real Fence validation: stale generation rejected after Reclaim; current generation completed successfully.
- Real Recovery validation: Recovery Required → Failed passed; repeat Recovery was idempotent.
- Real Reclaim validation: Fence and Attempt increased monotonically; fourth total attempt was rejected at the configured limit.
- Real cross-owner negative test: rejected for a Service Role caller.
- Real security metadata: 7/7 functions are `SECURITY DEFINER`, 7/7 use fixed empty `search_path`, 7/7 are executable by Service Role, 0/7 by `anon` or `authenticated`, and Service Role has no direct table INSERT/UPDATE/DELETE privilege.

No Production or Preview database was accessed.

## Known Limitations

- Scheduler Runtime Implementation is authorized / not started following human acceptance of this Control Plane.
- No Cron, Worker, Queue, Pipeline Coordinator, Source Artifact persistence, Dashboard API, or UI exists in this Task.
- There is no automatic stale-worker takeover. Heartbeat timestamps provide authoritative activity evidence, but moving an abandoned running Claim into Recovery remains an explicit trusted operation.
- Recovery/Reclaim is bounded to three attempts and is not automatically invoked.
- The Repository is an internal server-only boundary and has no browser/public caller.

## Frozen Boundary Impact

Authorized additive changes only:

- seven fixed Claim RPCs;
- matching RPC Database Types;
- one server-only Claim Repository;
- Control Plane tests.

Preserved without modification:

- H-0 through H-5;
- B-1 through B-6;
- `github_ai_rankings` and `ai_discovery_snapshots`;
- Snapshot and Manifest Contracts;
- Classification, Growth, Ranking, Ingestion, Publication, Last Known Good, and H Recovery semantics;
- Owner Isolation, Browser Write Boundary, Service Role server-only boundary, and Legacy Compatibility Boundary.

No Tag was created.

## Commit Hash

- Task 2.2.2-P2 implementation: `a613be232cf00d43707f5f3e228e986ba6d2b99a`
- Original Task 2.2.2-P2 Change Record: `ed7f86190845905cf78bf04460b88f40edd1e334`

## Acceptance Status

- Human acceptance: Completed on 2026-08-13.
- Task 2.2.2 Claim Control Plane Implementation: Completed / Accepted.
- Next authorized Gate: Task 2.2.2 Scheduler Runtime Implementation.
- Next Gate status: Authorized / Not Started.
- Cron, Queue, Worker, Pipeline Coordinator, Source Artifact Persistence, Dashboard API, and UI remain prohibited and not started.

## Rollback Method

Before database deployment, revert the implementation Commit while preserving history:

```text
git revert a613be232cf00d43707f5f3e228e986ba6d2b99a
```

If the Migration has already been applied to a non-production environment, rollback requires a separately reviewed forward Migration that revokes and drops exactly the seven Claim RPC signatures before reverting the Repository and RPC Types. The accepted P1 Claim table and any Claim rows remain intact. Do not edit the applied Migration in place. The Change Record Commit can be reverted independently.
