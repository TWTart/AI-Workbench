# Task 2.2.2-P1 Development Change Record

Status: Completed / Accepted

Date: 2026-08-13

## Task Name

Scheduler Daily Claim Migration Implementation

## Objective

Add the separately authorized, forward-only `github_ai_daily_pipeline_claims` Schema boundary for future durable daily execution claims. This Task implements only the table, constraints, indexes, Owner foreign key, RLS/grants, required Database Types synchronization, and Migration verification. It does not implement Scheduler Runtime, claim RPCs, Persistence API, Cron, Worker, Queue, or Pipeline Coordinator behavior.

## Milestone

Phase 2.2 — AI Intelligence Data Pipeline

## Task ID

2.2.2-P1

## Dependencies

- Task 2.1.3-H frozen Tag: `ai-intelligence-ingestion-v2.1.3`
- Task 2.2.1 GitHub Source Adapter: Completed / Accepted
- Task 2.2.2 Scheduler Design Audit: Completed / Accepted
- Task 2.2.2 Governance Resolution: Completed / Accepted
- Task 2.2.2-P1 Claim Schema Design: Completed / Accepted
- Task 2.2.2-P1 Governance Sync: `4156f50ad712f41cb082880fd265b13e8504ddb8`

## Changed Files

- `src/lib/supabase/database.types.ts`

## Added Files

- `supabase/migrations/202608130001_github_ai_daily_pipeline_claims.sql`
- `src/lib/supabase/github-ai-daily-pipeline-claims-migration.test.ts`
- `docs/change-records/2.2/task-2.2.2-p1.md`

## Removed Files

None.

## Affected Layers

- Frontend Layer: None.
- API Layer: None; no Route Handler or RPC was added.
- Service Layer: None; Scheduler Runtime and Persistence API remain unimplemented.
- Database Layer: Added one isolated daily claim table and synchronized its generated-shape TypeScript definition.
- Infrastructure Layer: None; no Cron, Scheduler provider, Queue, Worker, or deployment behavior was added.
- Governance Documentation: Added this Change Record.

## Migration and Schema Impact

Migration:

- `202608130001_github_ai_daily_pipeline_claims.sql`

Additive Schema only:

- creates `public.github_ai_daily_pipeline_claims`;
- uses Owner-scoped unique daily identity `(owner_id, scheduled_for)`;
- requires exact UTC-midnight `scheduled_for` slots;
- records a safe execution UUID, trigger/start/terminal timestamps, lifecycle status, fencing generation, attempt count, bounded failure metadata, and recovery-required state;
- restricts lifecycle values to `running`, `succeeded`, `partial`, `failed`, and `recovery_required` with terminal timestamp invariants;
- adds an Owner foreign key to `auth.users(id)` with cascade deletion;
- adds Owner/status/time, active-claim, and recovery lookup indexes;
- enables RLS and grants no browser-role access;
- grants `service_role` readback only and deliberately withholds direct INSERT, UPDATE, and DELETE until a separately authorized atomic claim boundary exists.

No old Migration was edited. No Production or Preview Migration was applied and no Production data was written.

## Database Types Impact

`database.types.ts` was synchronized only for the newly authorized table because `DEVELOPMENT_CHANGE_TRACKING_RULES.md` requires Database Types to remain synchronized with Schema changes and the Task authorization permits this synchronization when required by Migration rules.

No existing table type, RPC signature, Relationship metadata, or Persistence API contract was changed.

## Security Impact

- Owner identity is required and enforced by a database foreign key.
- One Owner can hold at most one claim for a given UTC daily slot.
- RLS is enabled with no browser-access policy.
- `public`, `anon`, and `authenticated` have no table privileges.
- `service_role` has SELECT only; direct writes fail closed.
- No browser write path, public execute path, RPC, generic update, credential handling, or error serialization path was added.
- H-0 through H-5 Owner Isolation and Service Role boundaries remain unchanged.

## Testing Result

- Task 2.2.2-P1 focused Migration and Database Types tests: passed.
- Full Test Suite: 41 files, 532 tests passed.
- TypeScript (`tsc --noEmit`): passed.
- ESLint: passed.
- Production Build: passed.
- `git diff --check`: passed.
- Clean full Migration chain in isolated PostgreSQL: passed.
- Real isolated PostgreSQL validation: passed for valid claims, duplicate daily-slot rejection, non-UTC-slot rejection, invalid lifecycle rejection, invalid Owner rejection, RLS/grant metadata, browser-role denial, Service Role readback, and Service Role direct-write denial.

No Production or Preview database was accessed.

## Known Limitations

- The table is not writable through application code in this Gate. Atomic claim/reclaim/finalization RPCs require separate authorization.
- Scheduler Runtime, Trigger, Cron, Worker, Queue, Pipeline Coordinator, execution recovery orchestration, and Persistence API are not implemented.
- Source Artifact Persistence, Dashboard API, and UI remain unimplemented.
- Database lifecycle status is stored as constrained text; a future authorized Repository must expose a narrower domain type without weakening the database CHECK.
- No Production-scale concurrency or stale-worker takeover test was performed because the required transaction/RPC boundary is not authorized.

## Frozen Boundary Impact

Authorized additive change only:

- new `github_ai_daily_pipeline_claims` table, constraints, indexes, Owner foreign key, RLS/grants, forward-only Migration, and matching new-table Database Types entry.

Preserved without modification:

- H-0 through H-5;
- B-1 through B-6;
- `github_ai_rankings` and `ai_discovery_snapshots`;
- Snapshot and Manifest Contracts;
- existing Database Schema semantics, Database Types entries, RPCs, and Persistence API;
- Owner Isolation, Service Role server-only boundary, Browser Write Boundary, and Legacy Compatibility Boundary.

No Tag was created.

## Commit Hash

- Task 2.2.2-P1 implementation: `42ada9c7f5b2c67fe0fedef677a5dfcd72140169`
- Original Task 2.2.2-P1 Change Record: `e3084cd47e08fae61a2b7b9ab5d493352d01d51c`

## Acceptance Status

- Human acceptance: Completed on 2026-08-13.
- Task 2.2.2-P1 Migration status: Completed / Accepted.
- Next authorized Gate: Task 2.2.2 Scheduler Runtime.
- Scheduler Runtime, Cron, Worker, Queue, Pipeline Coordinator, Source Artifact Persistence, Dashboard API, and UI remain not started.

## Rollback Method

Before database deployment, revert the implementation Commit while preserving history:

```text
git revert 42ada9c7f5b2c67fe0fedef677a5dfcd72140169
```

If the Migration has already been applied to a non-production environment, rollback must use a separately reviewed forward Migration that drops only `public.github_ai_daily_pipeline_claims` after confirming that no authorized claim data or dependent objects exist. Do not edit the applied Migration in place. The Change Record Commit can be reverted independently.
