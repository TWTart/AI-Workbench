# Task 2.1.3-G Development Change Record

Status: Completed, pending human acceptance

Date: 2026-08-11

## Task Name

GitHub AI Manifest / Publication Layer

## Objective

Implement the server-only, deterministic Manifest Contract that connects a validated Task 2.1.3-F Ranking Snapshot to a future explicit publication operation without adding Persistence, automatic publication, Scheduler, API, or UI behavior.

The Manifest Contract:

- publishes the append-only `github-ai-publication-manifest-v1` version;
- includes Snapshot, Semantic Contract, Search Profile Registry, Classifier, Taxonomy, Ranking Algorithm, Ranking, Weight, and Score Breakdown versions;
- carries the Snapshot and canonical input SHA-256 digests;
- carries the fixed analysis timestamp and date;
- carries explicit complete or Partial coverage;
- uses only the authorized publication statuses `eligible`, `shadow_only`, and `blocked`;
- maps complete publication-eligible Snapshots to `eligible`;
- maps every Partial Snapshot to `shadow_only`;
- maps complete but publication-ineligible Snapshots to `blocked`;
- cryptographically revalidates the Snapshot digest;
- validates version completeness, normalized analysis time, six-Category Registry order, contiguous ranks, score/Breakdown consistency, candidate coverage, exclusions, and Ranking Confidence coverage semantics;
- produces the same deeply immutable Manifest for the same Snapshot;
- performs no publication side effect.

## Milestone

2.1.3 — Repository Intelligence Layer

## Task ID

2.1.3-G

## Changed Files

None.

## Added Files

- `src/features/ai-intelligence-center/intelligence/manifest/github-ai-publication-manifest.ts`
- `src/features/ai-intelligence-center/intelligence/manifest/github-ai-publication-manifest.test.ts`
- `docs/change-records/2.1.3/task-2.1.3-g.md`

## Removed Files

None.

## Affected Layers

- Frontend Layer: None.
- API Layer: None.
- Service Layer: Added a pure Manifest validation and publication-eligibility projection.
- Database Layer: None.
- Infrastructure Layer: None.
- Governance Documentation: Added this Change Record.

## Database Impact

None.

- Schema: unchanged.
- Database Types: unchanged.
- RPC contracts: unchanged.
- Migration history: unchanged.
- Persistence APIs: unchanged.
- Production/Preview data: unchanged.

## API Impact

None. The Manifest Contract has no Route Handler, browser entry point, RPC, external request, Persistence integration, or automatic publication path.

## Architecture Impact

The Repository Intelligence flow now has a deterministic publication decision boundary:

```text
Validated Frozen Ranking Snapshot
↓
Version + Digest + Ranking Trace Validation
↓
Complete / Partial Publication Eligibility Mapping
↓
Immutable Publication Manifest
```

This Manifest is a stable in-memory publication envelope. It does not implement the separately frozen persisted Analysis Manifest lifecycle, publication transaction, recovery, supersession, or last-known-good selection.

## Security Impact

- Manifest creation is server-only.
- Snapshot SHA-256 is recalculated locally before Manifest creation.
- Version, digest, Category, Ranking, Score Breakdown, candidate, exclusion, Coverage, and publication fields are validated.
- Downstream validation failures are converted into one stable Manifest error code and bounded message.
- The Manifest contains only bounded versions, digests, timestamps, Coverage, and publication status.
- It contains no Repository text, Metrics, raw queries, Token values, Authorization Headers, credentials, Service Role key, upstream bodies, or database errors.
- No network request, random value, process wall-clock dependency, database client, logging path, API, UI, or publication side effect was introduced.

## Testing Result

- Manifest Contract focused tests: 14 passed.
- Full Test Suite: 34 test files, 442 tests passed.
- TypeScript (`tsc --noEmit`): passed.
- ESLint: passed.
- Production Build: passed.
- `git diff --check`: passed.

Coverage includes eligible, Shadow-only, blocked, and first-observation decisions; exact version and digest projection; deterministic deep freezing; serialized Snapshot validation; Snapshot digest rejection; missing input digest rejection; version mismatch; Coverage/status mismatch; non-contiguous rank rejection; candidate trace rejection; stable credential-safe errors; and absence of wall-clock, randomness, network, and publication side effects.

## Known Limitations

- The Manifest is in-memory only and is not stored in a database.
- This Task does not implement persisted Analysis Manifest lifecycle states such as `running`, `shadow_complete`, `published`, or `failed`.
- No Manifest ID, Owner ID, source Ingestion Run ID, lifecycle timestamps, recovery state, or supersession reference is introduced because the frozen Persistence boundary was not authorized for change.
- The Snapshot digest is recalculated, while the input digest can only be format-validated at this boundary because the Manifest consumes the frozen Snapshot rather than its full canonical input.
- `algorithmVersion` and `rankingVersion` both resolve to `github-ai-ranking-v1` because the frozen Ranking Algorithm is the current Ranking version.
- Publication status is an eligibility decision only; `eligible` does not mean the Snapshot has been published.
- No atomic publication, last-known-good selection, Persistence integration, Scheduler, Cron, Worker, API Route, UI, or automatic publication is implemented.

## Commit Hash

- Manifest Contract implementation: `9ccf7269b3300bfc627a8c7803339b93e66b0e28`

## Rollback Method

Revert the implementation Commit while preserving history:

```text
git revert 9ccf7269b3300bfc627a8c7803339b93e66b0e28
```

No database rollback, Type regeneration, RPC rollback, data repair, Manifest cleanup, or production operation is required.

The separate documentation Commit that adds this Change Record may remain as audit history or be reverted independently if the Task is withdrawn.
