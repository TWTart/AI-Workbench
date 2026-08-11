# Task 2.1.3-D Development Change Record

Status: Completed, pending human acceptance

Date: 2026-08-11

## Task Name

Deterministic GitHub AI Repository Growth Calculator

## Objective

Implement the server-only Growth Calculator that consumes the frozen Semantic Contract, the frozen Taxonomy Registry, the existing Classifier output, and normalized Repository Metrics without adding Ranking, Snapshot, Persistence, API, UI, or scheduling behavior.

For one classified Repository, the calculator:

- requires the frozen Semantic Contract, Classifier, and Taxonomy versions;
- uses an explicit `analysisDate` rather than process wall-clock time;
- selects the latest Metrics observation on the analysis date as current;
- selects the latest valid Metrics observation on a strictly earlier UTC date as baseline;
- supports multi-day time windows using positive UTC calendar-day distance;
- calculates Stars and Forks delta and per-day delta independently;
- retains current Open Issues only as Metrics context;
- represents first observation, missing current, missing baseline, counter decrease, and Partial coverage explicitly;
- preserves a negative counter delta as an anomaly rather than clamping it;
- represents unknown Growth with `null` values and an `unknown` direction, never numeric zero;
- keeps true zero delta available and distinct from unknown;
- returns deterministic, deeply immutable, versioned in-memory output.

## Milestone

2.1.3 — Repository Intelligence Layer

## Task ID

2.1.3-D

## Changed Files

None.

## Added Files

- `src/features/ai-intelligence-center/intelligence/growth/github-ai-growth-calculator.ts`
- `src/features/ai-intelligence-center/intelligence/growth/github-ai-growth-calculator.test.ts`
- `docs/change-records/2.1.3/task-2.1.3-d.md`

## Removed Files

None.

## Affected Layers

- Frontend Layer: None.
- API Layer: None.
- Service Layer: Added a pure deterministic Growth calculation service.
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

None. The calculator has no Route Handler, browser entry point, RPC, external request, or Persistence integration.

## Architecture Impact

The Repository Intelligence flow now has an executable pure Growth boundary:

```text
Existing Classifier Result
+ Explicit Analysis Date and Coverage
+ Normalized Metrics History
↓
Frozen Semantic and Taxonomy Version Validation
↓
Deterministic Current/Baseline Selection
↓
Versioned In-memory Growth Result
```

The calculator reads no database state, performs no network request, uses no process time, and does not manage Ranking, Snapshot, lifecycle, or publication.

## Security Impact

- Growth calculation is server-only.
- Metrics history is bounded and every counter, timestamp, and Repository identity is validated.
- Classifier and Taxonomy versions are validated before calculation.
- Invalid input fails through one stable error code and bounded message.
- Errors do not include Metrics payloads, Repository text, Token values, credentials, headers, or database details.
- No Token, Service Role, database client, logging path, API, or UI entry point was introduced.

## Testing Result

- Growth Calculator focused tests: 17 passed.
- Full Test Suite: 31 test files, 391 tests passed.
- TypeScript (`tsc --noEmit`): passed.
- ESLint: passed.
- Production Build: passed.
- `git diff --check`: passed.

Coverage includes single-day and multi-day calculation, latest current/baseline selection, input-order determinism, future-observation isolation, first observation, missing baseline, missing current, Partial coverage, valid zero Growth, Stars decrease, Forks decrease, invalid Metrics, Repository identity mismatch, invalid time boundaries, duplicate observation rejection, frozen version validation, unclassified Classifier output, deep immutability, wall-clock independence, and credential-safe errors.

## Known Limitations

- The calculator is an in-memory Service and is not connected to Persistence or orchestration.
- The caller must provide the exact source coverage status, analysis date, first-seen timestamp, Classifier result, and Metrics history.
- A Partial source with valid current and baseline Metrics can still produce a Repository-level available calculation; a future Ranking/Publication boundary must continue to enforce Shadow-only treatment of Partial source runs.
- Counter decreases are detected but not repaired or reconciled against GitHub.
- Open Issues are context only and have no Growth contribution.
- Growth results are not persisted.
- No Ranking, Snapshot, Manifest, API, Scheduler, or UI capability is implemented.

## Commit Hash

- Growth Calculator implementation: `a16573f3d448f65e844952c2a331ea1bec9df455`

## Rollback Method

Revert the implementation Commit while preserving history:

```text
git revert a16573f3d448f65e844952c2a331ea1bec9df455
```

No database rollback, Type regeneration, RPC rollback, data repair, or production operation is required.

The separate documentation Commit that adds this Change Record may remain as audit history or be reverted independently if the Task is withdrawn.
