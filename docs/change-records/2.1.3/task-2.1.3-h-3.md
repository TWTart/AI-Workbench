# Task 2.1.3-H-3 Development Change Record

Status: Completed / Accepted

Date: 2026-08-11

## Task Name

Snapshot / Manifest Base Persistence Repository Boundary

## Objective

Implement only the base server-side Persistence Repository operations that are legal under the approved Task 2.1.3-H-1 Schema and H-2 Database Types:

- create or idempotently read back an immutable, Owner-scoped Ranking Snapshot;
- find an Owner-scoped Snapshot by ID or Snapshot Digest;
- create or idempotently read back an Owner-scoped Analysis Manifest in the frozen `running` state;
- find an Owner-scoped Manifest by ID or frozen identity and read its status;
- sanitize Persistence and validation failures;
- grant the Service Role only the new-table INSERT capability required by these commands.

This Task intentionally does not implement Manifest Artifact attachment, lifecycle transitions, publication, Last Known Good selection, or recovery.

## Milestone

2.1.3 — Repository Intelligence Layer

## Task ID

2.1.3-H-3

## Dependencies

- H-1/H-2 Persistence foundation Commit: `9291ce0b7a3c7187a9cb50eff4976c1af5cb2ecf`
- Frozen Task 2.1.3-F Snapshot Contract
- Frozen Task 2.1.3-G Manifest / Publication Contract
- Approved H-3 Revised Scope

## Changed Files

None.

## Added Files

- `src/features/ai-intelligence-center/repositories/github-ranking-snapshot-repository.ts`
- `src/features/ai-intelligence-center/repositories/github-analysis-manifest-repository.ts`
- `src/features/ai-intelligence-center/repositories/github-snapshot-manifest-repositories.test.ts`
- `supabase/migrations/202608110003_github_ai_snapshot_manifest_repository_permissions.sql`
- `docs/change-records/2.1.3/task-2.1.3-h-3.md`

## Removed Files

None.

## Affected Layers

- Frontend Layer: None.
- API Layer: None; no Route Handler, RPC, browser command, or public publication endpoint was added.
- Service Layer: Added the Snapshot and running Manifest Repository boundaries.
- Database Layer: Added a forward Migration granting `service_role` INSERT on the two H-1 tables only. No table, column, constraint, index, RLS policy, Database Type, or RPC changed.
- Infrastructure Layer: None.
- Governance Documentation: Added this Change Record.

## Database Impact

Migration:

- `supabase/migrations/202608110003_github_ai_snapshot_manifest_repository_permissions.sql`

Exact impact:

- grants INSERT on `public.github_ai_ranking_snapshots` to `service_role`;
- grants INSERT on `public.github_ai_analysis_manifests` to `service_role`;
- updates only the comments on those two new H-1 tables to document their H-3 capability;
- preserves the existing SELECT grants;
- does not grant UPDATE, DELETE, or TRUNCATE;
- does not add or change an RPC, table, column, constraint, index, trigger, or RLS policy;
- does not modify any legacy or Ingestion table;
- performs no backfill or data rewrite.

No Production or Preview database Migration was applied and no Production data was written during this Task. The Migration was applied only to an isolated temporary PostgreSQL instance for static verification.

## API Impact

No external API or RPC impact.

The new internal server-side Repository API consists of:

- `createGithubAiRankingSnapshotRecord(...)`
- `findGithubAiRankingSnapshotByDigest(...)`
- `findGithubAiRankingSnapshotById(...)`
- `createRunningGithubAiAnalysisManifest(...)`
- `findGithubAiAnalysisManifestByIdentity(...)`
- `findGithubAiAnalysisManifestById(...)`
- `findGithubAiAnalysisManifestStatusById(...)`

No generic Snapshot or Manifest update method exists.

## Architecture Impact

The authorized base flow is now:

```text
Frozen validated Snapshot
↓
Owner-scoped immutable Snapshot Repository
↓
H-1 Snapshot table

Frozen version tuple + terminal source Ingestion Run
↓
Owner-scoped running Manifest Repository
↓
H-1 Manifest table with every Artifact/terminal field null
```

Snapshot creation reuses the frozen Task 2.1.3-G validator, verifies the exact Owner-scoped source Ingestion Run, performs Owner-plus-Digest idempotent insertion, and rejects conflicting immutable content.

Running Manifest creation derives all frozen versions from the existing Registries and Contracts, validates its Owner-scoped terminal source Run, accepts only the exact creation input shape, writes `lifecycle_status = running`, and explicitly writes all Snapshot, Digest, Coverage, publication, failure, and terminal fields as null.

Neither Repository owns lifecycle transition behavior. No direct database client is exposed above the server-side Repository boundary.

## Security Impact

- Both Repository modules are marked server-only.
- Owner ID is derived inside the trusted boundary and is never accepted from the caller.
- Every read includes Owner scope.
- Source Ingestion Runs are resolved through the existing Owner-scoped Repository before insertion.
- Cross-Owner Snapshot and Manifest reads return no row.
- Cross-Owner source Run references are rejected before insertion.
- Snapshot payloads are revalidated against the frozen Digest/version/publication Contract before persistence.
- Running Manifest input uses an exact field allowlist; callers cannot attach lifecycle, Artifact, status, Owner, or failure fields.
- Errors expose only stable codes and bounded messages, with no raw database error, SQL, Token, Authorization Header, credential, query, or upstream response body.
- `service_role` receives only SELECT plus the newly authorized INSERT on the two new tables. UPDATE and DELETE remain denied.
- Browser database writes, Owner Isolation, and the existing Service Role boundary remain unchanged.

## Idempotency and Immutability Result

- Same Owner plus same Snapshot Digest and identical immutable content returns the existing Snapshot.
- Same Owner plus same Snapshot Digest with conflicting content returns `GITHUB_AI_SNAPSHOT_INTEGRITY_CONFLICT`.
- Same Manifest identity and identical running creation fields returns the existing Manifest.
- Same Manifest identity with conflicting Mode or creation semantics returns `GITHUB_AI_ANALYSIS_MANIFEST_IDENTITY_CONFLICT`.
- No Repository update or delete method was introduced.
- Database privileges do not permit Service Role update or delete on either new table.

## Testing Result

- H-3 Snapshot/Manifest Repository focused tests: 20 passed.
- H-3 plus Database Types regression tests: 2 test files, 29 tests passed.
- Full Test Suite: 35 test files, 462 tests passed.
- TypeScript (`tsc --noEmit`): passed.
- ESLint: passed.
- Production Build: passed.
- `git diff --check`: passed.
- H-1 then H-3 Migration execution in isolated PostgreSQL: passed.
- Permission metadata verification: `service_role` has SELECT/INSERT and does not have UPDATE/DELETE on either H-1 table.

Coverage includes valid Snapshot creation, idempotent replay, conflicting duplicate rejection, find by Digest, find by ID, cross-Owner read isolation, invalid payload rejection, cross-Owner source rejection, sanitized database failures, valid running Manifest creation, every frozen running-null invariant, identity/ID/status queries, cross-Owner isolation, forbidden lifecycle input rejection, Partial source Publish rejection, Shadow acceptance, identity conflict rejection, and sanitized database failures.

No Production database write test was performed.

## Explicitly Deferred to H-4

The following are not implemented by H-3 and require separate H-4 authorization:

- Manifest payload persistence or attachment;
- valid Snapshot reference attachment to a Manifest;
- Snapshot/Manifest payload consistency transaction;
- `running → shadow_complete` transition;
- `running → failed` transition;
- `running → published` transition;
- atomic lifecycle update or transition RPC;
- Publication Flow;
- supersession;
- Last Known Good transition or query promotion;
- Recovery transaction and Recovery workflow.

H-3 must not be interpreted as complete Manifest Persistence.

## Known Limitations

- A Manifest can only be created and read in the legal `running` state.
- H-3 cannot attach the Task 2.1.3-G Manifest payload or a Snapshot reference.
- H-3 cannot terminally finalize a running Analysis Manifest; H-4 must provide the separately authorized atomic transition and recovery path.
- Snapshot and Manifest linkage consistency is intentionally unavailable until H-4.
- Last Known Good selection is not exposed.
- The source Run table remains frozen and lacks the proposed composite `(id, owner_id)` foreign key; H-3 therefore enforces source Owner consistency through an Owner-scoped Repository read before insertion.
- No payload-capacity policy, Scheduler, Cron, Worker, Queue, API Route, UI, automatic publication, supersession, or legacy projection was added.

## Frozen Boundary Impact

Preserved without modification:

- Task 2.1.2 Ingestion Engine and B-1 through B-6;
- Classifier, Growth, Ranking, Snapshot, and Manifest Contracts;
- H-1 Schema and lifecycle CHECK constraints;
- H-2 Database Types;
- existing Migrations, RPCs, and Persistence APIs;
- old tables including `github_ai_rankings` and `ai_discovery_snapshots`;
- Owner Isolation, Service Role server-only boundary, browser write boundary, and legacy compatibility boundary.

The only Database authorization is the additive H-3 permission Migration for the two new H-1 tables.

## Commit Hash

- H-3 base Repository implementation: `5c53b1fe338e076b0a1a92d93e61f2eab9cc6db7`
- H-3 Change Record: `9bac577b104810059539fc990315549e0bbc4396`

## Rollback Method

Revert the H-3 implementation Commit while preserving history:

```text
git revert 5c53b1fe338e076b0a1a92d93e61f2eab9cc6db7
```

If the H-3 permission Migration has been applied to an environment, do not delete or rewrite Migration history. Apply a separately reviewed forward rollback Migration that:

```sql
revoke insert on public.github_ai_ranking_snapshots from service_role;
revoke insert on public.github_ai_analysis_manifests from service_role;
```

Preserve any rows already written for audit and data safety unless a separately authorized data-retention operation approves their removal. The H-1 tables, constraints, indexes, RLS, SELECT grants, and H-2 Types remain in place because they belong to the prerequisite Persistence foundation, not this H-3 Commit.

The separate documentation Commit that adds this Change Record may remain as audit history or be reverted independently if the Task is withdrawn.
