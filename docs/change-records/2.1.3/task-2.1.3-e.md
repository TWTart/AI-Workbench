# Task 2.1.3-E Development Change Record

Status: Completed, pending human acceptance

Date: 2026-08-11

## Task Name

Deterministic GitHub AI Repository Ranking Engine

## Objective

Implement the server-only Ranking Engine that consumes the frozen Semantic Contract, Taxonomy Registry, Classifier results, Growth results, and normalized Repository metadata without adding Snapshot publication, Persistence, API, UI, Scheduler, or AI-generated scoring.

The engine:

- publishes the immutable `github-ai-ranking-v1` Algorithm and Weight version;
- publishes the bounded `github-ai-score-breakdown-v1` in-memory explainability shape;
- ranks eligible Repositories independently within every frozen Taxonomy Category;
- emits every Taxonomy Category in Registry order, including empty sections;
- applies frozen logarithmic Stars, Forks, and available Growth transforms;
- applies per-Category min-max normalization with neutral `0.5` for equal populations;
- applies the deterministic 30-day activity half-life from explicit `analysisAt`;
- uses frozen base weights and availability-aware normalization;
- excludes unavailable Growth weight from both numerator and denominator rather than treating it as zero;
- rounds the clamped final score half-up to four decimal places;
- assigns contiguous ranks using persisted score and the complete frozen tie-break chain;
- exposes structured Ranking Confidence using evidence availability and source coverage without inventing a numeric Partial-coverage penalty;
- labels Partial coverage as `shadow_partial` and always makes it ineligible for canonical publication;
- retains bounded exclusion diagnostics for unclassified, Archived, Fork, and missing-current candidates;
- returns deterministic, deeply immutable, versioned in-memory output.

## Milestone

2.1.3 — Repository Intelligence Layer

## Task ID

2.1.3-E

## Changed Files

None.

## Added Files

- `src/features/ai-intelligence-center/intelligence/ranking/github-ai-ranking-engine.ts`
- `src/features/ai-intelligence-center/intelligence/ranking/github-ai-ranking-engine.test.ts`
- `docs/change-records/2.1.3/task-2.1.3-e.md`

## Removed Files

None.

## Affected Layers

- Frontend Layer: None.
- API Layer: None.
- Service Layer: Added a pure deterministic Ranking service.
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

None. The engine has no Route Handler, browser entry point, RPC, external request, or Persistence integration.

## Architecture Impact

The Repository Intelligence flow now has an executable pure Ranking boundary:

```text
Repository Domain
+ Classifier Result
+ Growth Result
+ Fixed Analysis Time and Coverage
↓
Frozen Version and Eligibility Validation
↓
Per-Category Signal Normalization and Scoring
↓
Stable Tie-break and Contiguous Rank Assignment
↓
Versioned In-memory Ranking Result and Score Breakdown
```

The engine reads no database state, performs no network request, uses no process time, and does not create or publish a Snapshot.

## Security Impact

- Ranking is server-only.
- Candidate count is bounded.
- Repository identity, Classification shape, Taxonomy version, Growth state, Coverage, Metrics availability, and timestamps are validated.
- Invalid input fails through one stable error code and bounded message.
- Score Breakdown contains bounded numeric/version/identity fields only.
- Errors and results do not include raw queries, Repository descriptions, Token values, Authorization Headers, credentials, upstream bodies, or database errors.
- No Token, Service Role, database client, logging path, API, or UI entry point was introduced.

## Testing Result

- Ranking Engine focused tests: 20 passed.
- Full Test Suite: 32 test files, 411 tests passed.
- TypeScript (`tsc --noEmit`): passed.
- ESLint: passed.
- Production Build: passed.
- `git diff --check`: passed.

Coverage includes fixed versions and weights, score transforms, min-max normalization, neutral equal-population normalization, missing-Growth weight renormalization, Partial Shadow behavior, missing-current publication blocking, bounded exclusions, every tie-break stage, future Activity clamping and validation flags, fixed empty Category sections, candidate-order determinism, wall-clock independence, deep immutability, duplicate identity rejection, frozen-version mismatch rejection, Coverage mismatch rejection, and credential-safe errors.

## Known Limitations

- Ranking is an in-memory Service and is not connected to Persistence or lifecycle orchestration.
- The caller must supply the exact canonical candidate universe, fixed analysis time, source coverage, Repository metadata, Classifier results, and Growth results.
- `weightVersion` intentionally equals `github-ai-ranking-v1` because the frozen weights are part of that Algorithm version; any weight change requires a new Algorithm version.
- Ranking Confidence reports evidence availability and coverage state; it does not invent a probability or claim statistical certainty.
- Partial results remain useful only for Shadow analysis and cannot be canonically published.
- A complete input containing missing current Metrics is returned with diagnostics but is not publication-eligible.
- Golden Fixtures are covered through deterministic unit fixtures but are not yet extracted into the future cross-stage canonical fixture artifact.
- No Snapshot digest, Manifest, persistence, publication, API, UI, Scheduler, or AI scoring capability is implemented.

## Commit Hash

- Ranking Engine implementation: `ca3e635979940ce3973a3018af0ee02ba60e8267`

## Rollback Method

Revert the implementation Commit while preserving history:

```text
git revert ca3e635979940ce3973a3018af0ee02ba60e8267
```

No database rollback, Type regeneration, RPC rollback, data repair, or production operation is required.

The separate documentation Commit that adds this Change Record may remain as audit history or be reverted independently if the Task is withdrawn.
