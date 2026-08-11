# Task 2.1.3-H Final Audit Remediation Round 1 Change Record

Status: Completed / Accepted

Date: 2026-08-11

## Task Name

Task 2.1.3-H Final Audit Remediation Round 1

## Objective

Resolve only the two Release Blockers identified by the Task 2.1.3-H Technical Final Audit:

- P1-1: enforce database-level Owner consistency between Snapshot / Manifest records and their source Ingestion Run;
- P1-2: restore the frozen transaction-owned Snapshot persistence sequence in the H-5 Integration Coordinator.

No feature, algorithm, publication-policy, Recovery-policy, Scheduler, API, UI, or legacy behavior is added by this remediation.

## Milestone

2.1.3 — Repository Intelligence Layer

## Task ID

2.1.3-H Final Audit Remediation Round 1

## Sub Tasks

1. Governance Gate synchronization for the completed NOT PASS Final Audit.
2. P1-1 database Owner-isolation strengthening.
3. P1-2 H-5 transaction-owned Snapshot orchestration correction.
4. Focused, full-regression, clean-Migration, and isolated-PostgreSQL verification.

## Commit Hashes

- Governance synchronization: `0ea877e89639e6ebf11db3797b0464f64f15a56c`
- P1-1 implementation: `5f9edfa7803dc053005299b6979b350df0e1530e`
- P1-2 implementation: `538d047f304638ec4dc38ee883fa64df09ba6d89`
- Change Record: recorded by the documentation Commit containing this file.

## Changed Files

- `PROJECT_STATUS.md`
- `ROADMAP.md`
- `docs/AI_INTELLIGENCE_TASK_2_1_3_H_PERSISTENCE_EXTENSION_DESIGN.md` — status / Gate ledger only
- `src/lib/supabase/database.types.ts`
- `src/lib/supabase/database.types.test.ts`
- `src/features/ai-intelligence-center/services/github-intelligence-persistence-integration-service.ts`
- `src/features/ai-intelligence-center/services/github-intelligence-persistence-integration-service.test.ts`

## Added Files

- `supabase/migrations/202608110005_github_ai_source_run_owner_consistency.sql`
- `docs/change-records/2.1.3/task-2.1.3-h-final-audit-remediation-round-1.md`

## Removed Files

None.

## P1-1 Root Cause

The H-1 Snapshot and Manifest tables referenced `github_ai_ingestion_runs(id)` through a single-column foreign key. Repository code checked source Run ownership before insertion, but the database did not require the child `owner_id` to match the source Run `owner_id`. A privileged Service Role insert could therefore create an Owner A Snapshot or Manifest referencing an Owner B source Run.

Application validation was not an equivalent database isolation guarantee and did not satisfy the frozen Persistence design.

## P1-1 Fix

The forward-only Remediation Migration adds:

- candidate key `github_ai_ingestion_runs_id_owner_unique` on `github_ai_ingestion_runs(id, owner_id)`;
- composite Snapshot foreign key `(source_ingestion_run_id, owner_id) -> github_ai_ingestion_runs(id, owner_id)`;
- composite Manifest foreign key `(source_ingestion_run_id, owner_id) -> github_ai_ingestion_runs(id, owner_id)`.

The existing single-column foreign keys remain intact. The new constraints only strengthen Owner consistency and do not change Ingestion Run lifecycle, status, Persistence API, or runtime behavior. `source_ingestion_run_id` remains `NOT NULL`; no nullable source reference was introduced.

Database relationship metadata in `database.types.ts` is synchronized with both new composite foreign keys.

## P1-1 Migration / Security Impact

- Database Layer: one new forward-only Migration, one candidate key, and two composite foreign keys.
- Security: Owner consistency is now enforced by PostgreSQL even for Service Role inserts.
- Data: no row is inserted, updated, deleted, backfilled, or rewritten by the Migration.
- Production / Preview: no database operation was performed.
- Existing tables: only the explicitly authorized candidate key is added to `github_ai_ingestion_runs`; no lifecycle column, status, RPC, RLS policy, or Persistence method changes.

## P1-2 Root Cause

The H-5 Coordinator independently called the H-3 Snapshot Repository before creating the running Manifest:

```text
persist Snapshot
-> create running Manifest
-> H-4 atomic lifecycle transaction
```

If running Manifest creation failed after the Snapshot insert committed, an immutable Snapshot could remain without an associated Manifest. This bypassed the frozen transaction-owned persistence sequence even though the H-4 RPC already supported atomic Snapshot insert-or-verify plus Manifest finalization.

## P1-2 Fix

The Coordinator no longer imports, injects, or calls independent Snapshot persistence. The corrected sequence is:

```text
build and validate Snapshot in memory
-> build and validate Publication Manifest in memory
-> create or reuse running Manifest
-> call the existing H-4 atomic Shadow / Publish transaction
-> H-4 inserts or verifies the immutable Snapshot
-> H-4 attaches Snapshot and Manifest fields and writes the terminal lifecycle
-> authoritative Manifest readback
```

The returned `snapshotId` now comes from the authoritative terminal Manifest `snapshot_id`. No second transaction or lifecycle implementation was introduced.

## P1-2 Transaction Impact

- Manifest creation failure occurs before any new Snapshot write.
- Failure after Snapshot insertion rolls back the Snapshot and leaves the running Manifest free of artifact fields inside the transaction; the existing Coordinator failure policy may then finalize that running Manifest as failed.
- Failure after Manifest attachment also rolls back Snapshot insertion, attachment fields, and lifecycle changes.
- Successful finalization commits Snapshot, Manifest attachment, Digests, Coverage, publication eligibility, lifecycle, and timestamps together.
- Existing H-4 retry, authoritative readback, Recovery Required, explicit Recovery, publication, and Last Known Good semantics are unchanged.

## Idempotency Result

- Existing Snapshot lookup and immutable-content verification remain inside the H-4 transaction.
- Exact replay reuses one Snapshot and one terminal Manifest.
- Conflicting content for the same Digest remains rejected.
- Same-day different-Digest publication remains rejected.
- No overwrite, last-write-wins, implicit supersession, or generic update was added.

## Affected Layers

- Frontend Layer: None.
- API Layer: None; no HTTP or browser contract changed.
- Service Layer: H-5 call order only; independent Snapshot persistence was removed from the Coordinator.
- Database Layer: explicitly authorized P1-1 candidate key and composite foreign keys.
- Infrastructure Layer: None.
- Governance Documentation: Final Audit NOT PASS and Remediation Round 1 status synchronized.

## API Impact

- Existing H-3 Snapshot Repository remains available and unchanged.
- Existing H-4 RPC signatures and lifecycle behavior remain unchanged.
- Existing exported H-5 request/result contracts remain unchanged.
- No public API, Route Handler, browser write surface, generic database update, or new RPC was added.

## Security Impact

- Cross-Owner source Run references are rejected at the database layer for Snapshot and Manifest writes, including Service Role writes.
- Server-only, RLS, Browser write, and Service Role boundaries remain unchanged.
- No unrestricted UPDATE or DELETE grant was added.
- Stable error mapping remains credential-safe; SQL, raw database error, Token, Authorization Header, Service Role credential, raw Query, and sensitive Payload are not exposed.

## Testing Result

- P1-1 Database Types focused test: 1 file, 11 tests passed.
- P1-2 / H-3 / H-4 focused regression: 3 files, 60 tests passed.
- H-1 through H-5 focused regression: 6 files, 82 tests passed.
- Full Test Suite: 39 files, 515 tests passed.
- TypeScript (`tsc --noEmit`): passed.
- ESLint: passed.
- Production Build: passed.
- `git diff --check`: passed.
- Clean Migration chain through `202608110005`: passed in a new isolated PostgreSQL cluster.
- Same-Owner Snapshot and Manifest source references: passed.
- Cross-Owner Snapshot and Manifest source references under Service Role: rejected by PostgreSQL.
- Source Run nullability: remains `NOT NULL`, matching the existing Contract.
- H-4 success transaction: Snapshot / Manifest / lifecycle consistency passed.
- Exact transaction replay: one Snapshot remained; idempotency passed.
- Injected failure after Snapshot insert: Snapshot rolled back; Manifest remained running with null artifact fields before the existing failure finalization path.
- Injected failure after Manifest attachment: Snapshot and every Manifest attachment/lifecycle field rolled back.
- Manifest creation failure: no Snapshot was created.
- No Production or Preview database write was performed.

## Frozen Boundary Exception

The only database-boundary exception is the Final Audit-authorized Owner Isolation strengthening:

- add `(id, owner_id)` as an Ingestion Run candidate key;
- add composite Owner-consistent source Run foreign keys to the two H tables.

The only Service-layer correction is removal of the H-5 pre-Manifest Snapshot write so the Coordinator again follows the already frozen H-4 transaction boundary.

Unchanged:

- B-1 through B-6;
- GitHub Ingestion Engine behavior and Run lifecycle;
- Taxonomy, Classifier, Growth, and Ranking algorithms;
- Snapshot and Manifest Semantic Contracts;
- Publication Eligibility, Last Known Good, Recovery, and capacity rules;
- `github_ai_rankings` and `ai_discovery_snapshots`;
- Legacy Compatibility, Owner read isolation, and Browser write boundaries.

## Known Limitations

- Final Audit Round 2 passed and Task H Freeze was separately authorized after this remediation was accepted.
- Recovery remains explicit and server-side; no Scheduler, Queue, or Worker was added.
- Same-day different-Digest supersession remains unsupported by design.
- No Legacy Backfill, API, UI, or production database validation was performed.

## Rollback Method

P1-2 application rollback:

1. Revert implementation Commit `538d047f304638ec4dc38ee883fa64df09ba6d89`.
2. Re-run focused and full tests.
3. This rollback would intentionally restore the audited P1-2 defect and therefore must not be released without renewed authorization.

P1-1 database rollback before deployment:

1. Revert implementation Commit `5f9edfa7803dc053005299b6979b350df0e1530e`.

P1-1 database rollback after the Migration is deployed requires a separately reviewed forward rollback Migration in this order:

1. drop `github_ai_analysis_manifests_source_ingestion_run_owner_fk`;
2. drop `github_ai_ranking_snapshots_source_ingestion_run_owner_fk`;
3. drop `github_ai_ingestion_runs_id_owner_unique`;
4. synchronize `database.types.ts`;
5. verify Owner consistency before any later reapplication.

No rollback step deletes Snapshot, Manifest, Ingestion Run, Ranking, or legacy data.
