# Task 2.2.6 Category Projection Implementation Change Record

Status: Completed / Accepted

Date: 2026-08-13

## Task Name

Task 2.2.6 Category Projection Implementation

## Objective

Implement a deterministic, server-only Category Projection Layer v1 that converts an already-published, complete, eligible Ranking Snapshot plus allowlisted Repository evidence into Dashboard-ready per-category Top10 projections without changing the frozen global Ranking, Snapshot, Manifest, or database contracts.

## Milestone

Phase 2.2 — AI Intelligence Data Pipeline

## Task ID

2.2.6

## Dependencies

- Task 2.2.5 Category Projection / Taxonomy Design: completed.
- Task 2.1.3 Taxonomy, Classification, Ranking, Snapshot, Manifest, and H Persistence contracts: frozen and reused without modification.
- Task 2.2.3 Source Artifact Persistence: Completed / Accepted; raw Artifact payload access is not used by this projection layer.

## Added Files

- `src/features/ai-intelligence-center/intelligence/projection/ai-discovery-category-taxonomy.ts`
- `src/features/ai-intelligence-center/intelligence/projection/ai-discovery-category-taxonomy.test.ts`
- `src/features/ai-intelligence-center/intelligence/projection/ai-discovery-category-classifier.ts`
- `src/features/ai-intelligence-center/intelligence/projection/ai-discovery-category-classifier.test.ts`
- `src/features/ai-intelligence-center/intelligence/projection/ai-discovery-category-projection.ts`
- `src/features/ai-intelligence-center/intelligence/projection/ai-discovery-category-projection.test.ts`
- `docs/change-records/2.2/task-2.2.6.md`

## Changed Files

None.

## Removed Files

None.

## Affected Layers

- Frontend Layer: None.
- API Layer: None; no Dashboard API or browser entry was added.
- Service Layer: Added a pure Taxonomy Registry, deterministic Category Classifier, and read-only Projection Builder.
- Database Layer: None.
- Infrastructure Layer: None.
- Documentation Layer: Added this Development Change Record.

## Implementation Architecture

```text
Published + Complete + Eligible Ranking Snapshot
+ allowlisted Repository Evidence
↓ validate frozen Snapshot and Owner scope
Category Taxonomy v1
↓ deterministic rule matching
Category Classification
↓ retain persisted score and frozen tie-break evidence
Independent per-category projection
↓
Top10 Category Projection Result
```

The Projection Builder is a pure server-only composition layer. It imports the frozen Snapshot and Manifest validators, but it does not import Supabase, a Repository, a Scheduler, Pipeline Execution, Source Artifact Persistence, or an HTTP/API boundary.

## Taxonomy Contract

- Taxonomy version: `ai-discovery-category-projection-taxonomy-v1`.
- Classifier version: `ai-discovery-category-classifier-v1`.
- Projection version: `ai-discovery-category-projection-v1`.
- Frozen v1 Category IDs: `agent`, `llm`, `coding_ai`, `image_ai`, `video_ai`, `audio_ai`, `framework`, and `developer_tools`.
- Categories and matching rules are deeply immutable and deterministic.
- Category Projection taxonomy remains a presentation/read-model concern and does not modify the frozen intelligence Taxonomy or global Ranking semantics.

## Classifier Flow

The Classifier accepts only bounded, allowlisted evidence:

- GitHub Repository ID;
- Repository name;
- description;
- language;
- topics;
- safe metadata identifiers.

It applies normalized exact/phrase signals and optional language corroboration. It returns one or more qualifying Category assignments with confidence, confidence band, stable reason code, bounded matched rules/signals, Classifier version, Taxonomy version, and a deterministic evidence Digest. It does not use an external AI API, network state, random values, current time, README bodies, raw Source Artifact payloads, or database access.

## Projection and Ranking Logic

- The source universe is restricted to Repository IDs already present in the validated published Snapshot.
- Projection membership is determined by the v1 Classifier; Classification confidence does not change persisted Ranking score.
- Every Category ranks independently.
- Ordering uses the existing persisted score descending and the frozen Ranking tie-break evidence: Growth availability, stars-per-day, current Stars, then GitHub Repository ID.
- Each Category is bounded to rank `1` through `10`.
- The global Snapshot ranking is never rewritten or re-scored.
- If a Repository appears in multiple frozen Snapshot categories, canonical evidence selection is deterministic: higher persisted score, lower source rank, then frozen source Category order.

## Database Impact

None.

- No Schema change.
- No Migration.
- No Database Types change.
- No RPC change.
- No Persistence API change.
- No database read or write was performed.

## API Impact

None. The result is an internal server-only DTO contract. Dashboard API implementation remains outside this Task.

## Security Impact

- All runtime modules are marked `server-only`.
- Owner IDs from the authorized caller, published Snapshot context, and Repository evidence context must match.
- The projection is read-only and exposes no database-write capability.
- Raw Source Artifact payloads, GitHub Token, Authorization Header, raw Query, upstream response Body, and database credentials are not accepted or returned.
- Validation failures are converted to stable bounded errors without sensitive payloads.

## Frozen Boundary Impact

Preserved without modification:

- H-0 through H-5;
- B-1 through B-6;
- `github_ai_rankings`;
- `ai_discovery_snapshots`;
- global Ranking Algorithm;
- Snapshot Contract;
- Manifest Contract;
- Owner Isolation;
- Browser Write Boundary;
- Scheduler Runtime, Pipeline Execution, and Source Artifact Persistence;
- Legacy Compatibility Boundary.

## Testing Result

- Task 2.2.6 focused tests: 3 files, 29 tests passed.
- Full Test Suite: 51 files, 619 tests passed.
- TypeScript (`tsc --noEmit`): passed.
- ESLint: passed.
- Production Build: passed.
- `git diff --check`: passed.
- Coverage includes immutable Taxonomy definition, all eight Categories, deterministic Classification, multi-label results, bounded evidence, invalid input rejection, published/complete/eligible gate validation, Owner isolation, Top10 bounds, score preservation, independent category ranks, deterministic tie-breaks, source-universe restriction, and input immutability.

## Known Limitations

- Dashboard API and UI are not implemented.
- The frozen Snapshot does not contain Repository names, descriptions, topics, or display URLs. The pure Projection Builder therefore requires the trusted caller to supply a safe, allowlisted Repository evidence view with matching Owner, Source Digest, and Analysis timestamp.
- Category Attribution is produced as a read-model result and is not persisted.
- Classification is deterministic rule-based v1. README text, external AI classification, and network enrichment are intentionally excluded.
- A Repository can qualify for multiple presentation Categories; this does not change its frozen global Ranking identity.

## Commit Hash

- Task 2.2.6 implementation: `8e09dc2d1233d2d7a0a5a42a9f14f1020c431f0f`
- Original Change Record: `01d91b5917e7ab8f84a4e8a8d2d855e86896db66`.

## Acceptance Status

- Implementation: Completed.
- Human acceptance: Completed on 2026-08-13.
- Acceptance Governance Commit: the documentation commit that records this section; its immutable hash is reported in the Acceptance Governance Sync Report.
- Category Taxonomy v1, Category Classifier v1, Category Projection v1, and the fixed eight-category presentation taxonomy are unchanged by acceptance.
- No subsequent Gate, Dashboard API, UI, Cron, Queue, Worker, or Pipeline Coordinator is authorized by this acceptance.

## Rollback Method

Application rollback:

```text
git revert 8e09dc2d1233d2d7a0a5a42a9f14f1020c431f0f
```

The Change Record commit can be reverted independently. No database rollback is required because this Task creates no Schema, Migration, RPC, Types, or persisted data.
