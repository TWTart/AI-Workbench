# Task 2.1.3-F Development Change Record

Status: Completed, pending human acceptance

Date: 2026-08-11

## Task Name

GitHub AI Ranking Snapshot and Publication Contract

## Objective

Implement the server-only, in-memory Snapshot and Publication Contract that consumes the frozen Semantic Contract, Search Profile Registry, Classification results, Growth results, and Ranking Engine output without modifying Persistence or performing publication.

The contract:

- publishes the append-only `github-ai-ranking-snapshot-v1` Snapshot version;
- requires explicit Search Profile Registry, Taxonomy, Classifier, Ranking Algorithm, Weight, Score Breakdown, and Semantic Contract versions;
- reconstructs Classification from trusted Profile attribution and normalized Repository metadata;
- reconstructs Growth from the exact Metrics history, first-seen timestamp, analysis date, and source coverage;
- reconstructs Ranking from the same candidate universe and rejects any Score, Rank, Category, exclusion, or Breakdown mismatch;
- canonicalizes object keys, Repository order, Profile attribution, Topics, Metrics history, Category order, Ranking order, timestamps, and JSON-safe numbers;
- calculates `inputDigest` as SHA-256 over the canonical analysis input and all semantic versions;
- calculates `snapshotDigest` as SHA-256 over the validated Snapshot output including `inputDigest`;
- freezes the validated Ranking result inside a deeply immutable Snapshot;
- labels source coverage explicitly as `complete` or `partial`;
- marks Partial output as `shadow_only` and never canonical-publication-eligible;
- marks complete output with missing current Metrics as `blocked`;
- allows a complete first-observation Growth result while keeping Growth unknown rather than zero;
- requires an explicit future publication action and records that no automatic publication was performed.

## Milestone

2.1.3 — Repository Intelligence Layer

## Task ID

2.1.3-F

## Changed Files

None.

## Added Files

- `src/features/ai-intelligence-center/intelligence/snapshot/github-ai-ranking-snapshot.ts`
- `src/features/ai-intelligence-center/intelligence/snapshot/github-ai-ranking-snapshot.test.ts`
- `docs/change-records/2.1.3/task-2.1.3-f.md`

## Removed Files

None.

## Affected Layers

- Frontend Layer: None.
- API Layer: None.
- Service Layer: Added a pure Snapshot validation, canonicalization, digest, and publication-eligibility contract.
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

None. The Snapshot contract has no Route Handler, browser entry point, RPC, external request, or Persistence integration.

## Architecture Impact

The Repository Intelligence flow now has a pure validation and freeze boundary:

```text
Canonical Repository + Profile Attribution + Metrics History
↓
Reproduce Classification
↓
Reproduce Growth
↓
Reproduce and Validate Ranking
↓
Canonical Input Digest
↓
Frozen Snapshot + Snapshot Digest + Publication Eligibility
```

The contract creates a deterministic in-memory Snapshot candidate only. It does not create a Manifest, persist a Snapshot, replace last-known-good data, or publish anything.

## Security Impact

- Snapshot processing is server-only.
- Candidate count, identifiers, Profile attribution, timestamps, Metrics, and bounded Repository metadata are validated.
- Classification, Growth, and Ranking failures are converted into one stable Snapshot error code and bounded message.
- Canonical digest input uses an explicit field allowlist, so extra object properties are not included.
- Returned Snapshot does not contain Repository descriptions, raw queries, full canonical input, Metrics history, Token values, Authorization Headers, credentials, upstream bodies, or database errors.
- SHA-256 is calculated locally through the server runtime with no network request.
- No Token, Service Role, database client, logging path, API, UI, or automatic publication path was introduced.

## Testing Result

- Snapshot Contract focused tests: 17 passed.
- Full Test Suite: 33 test files, 428 tests passed.
- TypeScript (`tsc --noEmit`): passed.
- ESLint: passed.
- Production Build: passed.
- `git diff --check`: passed.

Coverage includes complete publication eligibility, fixed Snapshot/version fields, exact Golden Fixture digests, candidate/Topic/Profile order normalization, Profile attribution digest binding, full Metrics-history digest binding, Partial Shadow-only behavior, missing-current blocking, first-observation unknown Growth, Score/Rank/Breakdown tamper rejection, Classification reproduction, Growth reproduction, duplicate identity rejection, unknown Registry rejection, normalized timestamp enforcement, stable credential-safe errors, deep immutability, bounded output, and wall-clock independence.

## Known Limitations

- Snapshot creation is in-memory only; no Schema currently stores the Snapshot, input digest, Snapshot digest, or publication state.
- No Manifest lifecycle, atomic publication transaction, supersession operation, or last-known-good selection is implemented.
- A trusted server-side caller must provide the exact Profile attribution, first-seen timestamp, Metrics history, Classification result, Growth result, and Ranking result.
- Profile attribution remains unavailable to asynchronous database-only analysis under the existing frozen Schema.
- The contract rejects future Metrics observations and non-normalized timestamps instead of silently rewriting analysis input.
- Snapshot versioning is append-only; a semantic output-shape change requires a new Snapshot version.
- No UI, API Route, Scheduler, automatic publication, Persistence integration, or production data operation is implemented.

## Commit Hash

- Snapshot Contract implementation: `07fd9728bd53e924c9415eff5d4b7fdb01da2ffa`

## Rollback Method

Revert the implementation Commit while preserving history:

```text
git revert 07fd9728bd53e924c9415eff5d4b7fdb01da2ffa
```

No database rollback, Type regeneration, RPC rollback, data repair, digest cleanup, or production operation is required.

The separate documentation Commit that adds this Change Record may remain as audit history or be reverted independently if the Task is withdrawn.
