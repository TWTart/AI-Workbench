# Task 2.1.3-H-4 Development Change Record

Status: Completed / Accepted

Date: 2026-08-11

## Task Name

Manifest Lifecycle / Atomic Transaction / Recovery

## Objective

Implement the authorized Task 2.1.3-H-4 boundary without starting H-5 integration:

- freeze and enforce measured Snapshot/Manifest JSONB capacity limits;
- atomically insert or verify an immutable Snapshot and attach it to a running Manifest;
- support only the frozen `running → shadow_complete`, `running → published`, and `running → failed` transitions;
- preserve publication eligibility separately from actual Published lifecycle state;
- reject same-Owner, same-analysis-date publication with a different Snapshot Digest;
- provide deterministic Last Known Good selection;
- provide explicit, idempotent Manifest finalization Recovery;
- preserve stable credential-safe errors and No Silent Permanent Running semantics.

## Milestone

2.1.3 — Repository Intelligence Layer

## Task ID

2.1.3-H-4

## Dependencies

- H-1/H-2 Persistence foundation: `9291ce0b7a3c7187a9cb50eff4976c1af5cb2ecf`
- H-3 Base Persistence Repository: `5c53b1fe338e076b0a1a92d93e61f2eab9cc6db7`
- Frozen Snapshot Contract: `github-ai-ranking-snapshot-v1`
- Frozen Publication Manifest Contract: `github-ai-publication-manifest-v1`
- `docs/AI_INTELLIGENCE_TASK_2_1_3_H_PERSISTENCE_EXTENSION_DESIGN.md`

## Changed Files

- `src/features/ai-intelligence-center/repositories/github-ranking-snapshot-repository.ts`
- `src/lib/supabase/database.types.ts`
- `src/lib/supabase/database.types.test.ts`

## Added Files

- `src/features/ai-intelligence-center/intelligence/snapshot/h4-capacity-gate.measurement.test.ts`
- `src/features/ai-intelligence-center/repositories/github-artifact-capacity.ts`
- `src/features/ai-intelligence-center/repositories/github-analysis-manifest-lifecycle-repository.ts`
- `src/features/ai-intelligence-center/repositories/github-analysis-manifest-lifecycle-repository.test.ts`
- `src/features/ai-intelligence-center/services/github-analysis-manifest-recovery-service.ts`
- `src/features/ai-intelligence-center/services/github-analysis-manifest-recovery-service.test.ts`
- `supabase/migrations/202608110004_github_ai_manifest_lifecycle_transactions.sql`
- `docs/change-records/2.1.3/task-2.1.3-h-4.md`

## Removed Files

None.

## Affected Layers

- Frontend Layer: None.
- API Layer: Added internal Supabase RPC type mappings only; no browser or HTTP API was added.
- Service Layer: Added fixed lifecycle transition, Last Known Good, and explicit Recovery boundaries.
- Database Layer: Added two capacity CHECK constraints and four fixed server-only RPCs.
- Infrastructure Layer: None; no Scheduler, Cron, Queue, Worker, or deployment operation was added.
- Governance Documentation: Added this Change Record.

## JSONB Capacity Gate

Measured with valid frozen Contract artifacts:

| Fixture | Serialized bytes | PostgreSQL `jsonb::text` bytes | PostgreSQL JSONB storage bytes |
| --- | ---: | ---: | ---: |
| Top10 Snapshot | 19,561 | 21,063 | 3,267 |
| Top100 Snapshot | 187,923 | 202,385 | 18,694 |
| 2,400-candidate high-metadata Snapshot | 27,266,160 | 29,339,817 | 2,413,921 |
| Representative Manifest | 787 | 818 | 826 |

The 2,400-candidate fixture represents the frozen Registry v1 acquisition ceiling before Repository-ID deduplication and exercises all six Categories with high Score Breakdown repetition.

Frozen persistence limits:

- Snapshot Payload: 32 MiB (`33,554,432` bytes).
- Manifest Payload: 16 KiB (`16,384` bytes).

Limits are enforced both before Repository persistence and through database CHECK/RPC validation. Top100 remains comfortably below the boundary, and the maximum tested current-Registry fixture remains below the 32 MiB canonical JSONB text limit.

## Database Impact

Migration:

- `supabase/migrations/202608110004_github_ai_manifest_lifecycle_transactions.sql`

Additive changes on the two H-1 tables only:

- `github_ai_ranking_snapshots_payload_size_check`;
- `github_ai_analysis_manifests_payload_size_check`.

New fixed RPCs:

- `finalize_github_ai_analysis_manifest(...)`;
- `fail_github_ai_analysis_manifest(...)`;
- `recover_github_ai_analysis_manifest(...)`;
- `get_latest_published_github_ai_snapshot(...)`.

The finalization RPC:

- locks the Owner-scoped running Manifest;
- revalidates source Run ownership and terminal coverage state;
- verifies Snapshot and Manifest versions, Digests, dates, Coverage, and publication eligibility;
- serializes Snapshot Digest, input Digest, and publication-date races with transaction advisory locks;
- inserts or verifies the immutable Snapshot;
- attaches the Snapshot and exact Manifest payload;
- performs one legal terminal transition and writes `finished_at`;
- rejects same-day different-Digest publication;
- rolls back the entire transaction on any failure.

No old table, column, RLS policy, index, RPC, or persisted row was modified. No Production or Preview Migration was applied and no Production data was written.

## API Impact

Internal server-side commands:

- `completeGithubAiShadowManifest(...)`;
- `publishGithubAiSnapshot(...)`;
- `markGithubAiAnalysisManifestFailed(...)`;
- `recoverGithubAiAnalysisManifestRecord(...)`;
- `getLatestPublishedGithubAiSnapshot(...)`;
- `recoverGithubAiAnalysisManifestFinalization(...)`.

No generic JSON patch, generic Manifest update, direct Snapshot reference input, Route Handler, browser command, or public publication endpoint exists.

## Architecture Impact

```text
Validated Snapshot + Publication Manifest
↓
Capacity + Digest + Version validation
↓
Owner-scoped fixed Transaction RPC
↓
Immutable Snapshot insert/readback
+
Manifest Artifact attachment
+
Legal terminal transition
↓
Readback-confirmed shadow_complete / published / failed
```

Publication eligibility remains separate from actual lifecycle:

- `eligible` is only publication eligibility;
- only the explicit Publish transaction produces `lifecycle_status = published`;
- `shadow_only` and `blocked` cannot publish;
- `shadow_complete` cannot be promoted in place.

Last Known Good joins a valid Published Manifest to its immutable Snapshot and orders by `analysis_at DESC`, `published_at DESC`, then `id DESC`. Running, failed, Shadow, blocked, and merely eligible records cannot replace it.

## Transaction Atomicity Result

- Snapshot insertion/verification and Manifest attachment occur in one PostgreSQL transaction.
- Partial transaction failure leaves no Snapshot and keeps the Manifest running.
- Snapshot Digest, input Digest, and publication-date advisory locks close competing insert/publication races.
- Exact terminal replay is idempotent.
- Conflicting replay returns a stable error.
- Same-day different-Digest publication is rejected without last-write-wins behavior.

## Recovery Result

- An unresolved legal running Manifest can be explicitly recovered to `failed + finished_at`.
- An uncertain RPC response is followed by authoritative readback.
- A confirmed legal terminal Manifest is returned idempotently.
- Published and Shadow history is never rewritten by Recovery.
- Persistent database failure or a still-running readback returns safe `manifestId` plus `recoveryRequired = true`.
- Recovery uses two bounded attempts and does not introduce automatic scheduling.

## Security Impact

- All application modules are server-only.
- Owner ID is derived inside the trusted Persistence boundary.
- All transition and query operations are Owner-scoped.
- RPCs use `SECURITY DEFINER` with `search_path = ''` and fully schema-qualified database objects.
- Default/public, `anon`, and `authenticated` execute privileges are revoked.
- Execute is granted only to `service_role`.
- Service Role does not receive unrestricted table UPDATE or DELETE.
- RPC arguments are fixed and do not accept generic patches.
- Frozen validators run before database calls.
- Failure summaries are bounded and credential-sanitized.
- Raw SQL, PostgreSQL errors, Token, Authorization Header, Service Role credentials, raw Search Query, upstream response body, and sensitive Payloads are not exposed through application errors.

## Testing Result

- H-4 JSONB capacity tests: 3 passed.
- H-4 lifecycle/transaction tests: 15 passed.
- H-4 Recovery tests: 8 passed.
- H-4 plus Database Types focused run: 4 files, 36 tests passed.
- H-3 regression included in focused run: 5 files, 56 tests passed.
- Full Test Suite: 38 files, 489 tests passed.
- TypeScript (`tsc --noEmit`): passed.
- ESLint: passed.
- Production Build: passed.
- `git diff --check`: passed.
- Clean H-1 → H-3 → H-4 Migration sequence in isolated PostgreSQL: passed.
- Real isolated PostgreSQL transaction scenarios: passed.
- Real JSONB storage measurement: passed.
- Security metadata verification: all four RPCs are `SECURITY DEFINER`, use an empty fixed search path, allow Service Role execution, and deny `authenticated`/`anon` execution.

Real PostgreSQL coverage included Shadow and Published finalization, full rollback on mismatch/conflict, same-day different-Digest rejection, Recovery idempotency, Published preservation, deterministic Last Known Good, and browser-role execution denial.

No Production database write test was performed.

## Known Limitations

- At H-4 completion time, H-5 orchestration/integration had not started. H-5 has since completed and been accepted; H-4 lifecycle commands remain restricted to an explicit trusted server-side caller.
- Recovery is explicit and has no Cron, Scheduler, Queue, or Worker.
- A completely unavailable database cannot be changed until it recovers; the application returns Recovery Required rather than claiming success.
- Same-day supersession is intentionally unsupported and rejected.
- Last Known Good covers new Snapshot/Manifest publication history only; no historical backfill or legacy projection was implemented.
- `github_ai_rankings` remains an unchanged non-authoritative compatibility projection.
- The 32 MiB limit is safe for the frozen Registry v1 ceiling. A future Registry version exceeding it requires a new capacity review or normalized-storage redesign.
- No automatic publication, API Route, UI, Radar integration, or production-load benchmark was added.

## Frozen Boundary Impact

Preserved without modification:

- `github_ai_rankings` and `ai_discovery_snapshots`;
- Ingestion Engine and B-1 through B-6;
- Classifier, Growth, Ranking Algorithm, Snapshot Contract, and Manifest Contract;
- H-1 table/lifecycle core semantics;
- H-3 Base Repository public contract;
- Owner Isolation, Service Role server-only boundary, browser write boundary, and legacy compatibility boundary.

Authorized additive changes only:

- H-4 capacity constraints;
- H-4 Transaction/Recovery/LKG RPCs;
- corresponding RPC Database Types;
- minimal server-side lifecycle and Recovery code.

## Commit Hash

- H-4 implementation: `83f27f932ead5326b67a401e09fb5bc88866aa39`
- H-4 Change Record: `de23034e4e827b5a8ff54ea366c9b2da7ef606d7`

## Rollback Method

Revert the implementation Commit while preserving history:

```text
git revert 83f27f932ead5326b67a401e09fb5bc88866aa39
```

If the H-4 Migration has been applied, do not rewrite Migration history. After stopping H-4 callers, apply a separately reviewed forward rollback Migration that:

1. revokes Service Role execute on the four H-4 RPCs;
2. drops the four H-4 RPCs using their exact signatures;
3. drops `github_ai_ranking_snapshots_payload_size_check`;
4. drops `github_ai_analysis_manifests_payload_size_check`.

Preserve existing immutable Snapshot rows and terminal Manifest history. Do not delete or rewrite Published, Shadow, or failed audit records as part of rollback. H-1/H-2 Schema/Types and H-3 SELECT/INSERT permissions remain because they predate H-4.

The documentation Commit may remain as audit history or be reverted independently if H-4 is withdrawn.
