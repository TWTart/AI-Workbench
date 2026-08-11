# Task 2.1.2-B Freeze Report

Status: Frozen by human acceptance

Freeze Date: 2026-08-11

Milestone: 2.1.2

Task ID: 2.1.2-B

Task Name: GitHub Ingestion Coverage & Orchestration

Branch: `feature/ai-intelligence-ingestion-v2.1.2`

Freeze Target: `bb502aca1736cfcd5d5a0bf9f07d878e5087f0dc`

Tag Status: No Task 2.1.2-B Tag has been authorized or created.

## Objective

Extend the frozen Task 2.1.2-A GitHub ingestion foundation with deterministic, bounded, server-controlled GitHub coverage capabilities:

```text
Trusted Search Profiles
↓
Multi-page, Multi-profile Acquisition
↓
Repository ID Deduplication
↓
Run-level Rate Limit and Retry Control
↓
Bounded Worker Pool
↓
Coverage, Failure, and Run Statistics Policy
```

The Task improves coverage, reliability, determinism, and observability without implementing Ranking, Category, Growth, UI, scheduling, or another data source.

## Frozen Baselines

- Foundation Tag: `ai-intelligence-foundation-v2.1.1`
- Foundation Commit: `83a2b9213fb91db6f501b6ab5bf0daf7a060036d`
- Ingestion Engine Tag: `ai-intelligence-ingestion-engine-v2.1.2`
- Ingestion Engine Commit: `35e14967f7872d95a38b199b9fcba2d7bb24e898`

Both existing Tags and their targets remain unchanged.

## Sub Tasks and Commit Hashes

| Sub Task | Result | Commit |
| --- | --- | --- |
| B-1 Search Profile Registry | Versioned, append-only trusted server-side Registry | `c1392c346f6f6cd042125679b59dffd58c3648e1` |
| B-2 Pagination + Multi Profile Acquisition | Deterministic Registry-order acquisition with bounded stop conditions | `a917cc99397ea9d109da38c56b1418f7f3f3757c` |
| B-3 Repository Deduplication | GitHub Repository ID deduplication with deterministic resolution and attribution | `889d7ff6e31ecfcc03f2bf79ac8e7384fa4d30e0` |
| B-4 Retry / Backoff / Rate Limit Handling | Shared HTTP attempt, retry, wait, and coherent Rate Limit control | `8afd9eda7cf47639732753c3a41d645a04b5cea6` |
| B-5 Bounded Concurrency Boundary | Deterministic bounded Worker Pool; default 1, maximum 2 | `cb7c4caf6fad31fd366bf13fd059fb22afcd5df3` |
| B-6 Failure and Run Statistics Policy | Failure Matrix, terminal outcome, coverage, statistics, and frozen Run input mapping | `bb502aca1736cfcd5d5a0bf9f07d878e5087f0dc` |

## Added Files

- `src/features/ai-intelligence-center/ingestion/github-search-profile-contract.ts`
- `src/features/ai-intelligence-center/ingestion/github-search-profile-registry-v1.ts`
- `src/features/ai-intelligence-center/ingestion/github-search-profile-registry.ts`
- `src/features/ai-intelligence-center/ingestion/github-search-profile-registry.test.ts`
- `src/features/ai-intelligence-center/ingestion/github-multi-profile-acquisition-service.ts`
- `src/features/ai-intelligence-center/ingestion/github-multi-profile-acquisition-service.test.ts`
- `src/features/ai-intelligence-center/ingestion/github-repository-merge-service.ts`
- `src/features/ai-intelligence-center/ingestion/github-repository-merge-service.test.ts`
- `src/features/ai-intelligence-center/ingestion/github-repository-fetch-retry-service.ts`
- `src/features/ai-intelligence-center/ingestion/github-run-request-controller.ts`
- `src/features/ai-intelligence-center/ingestion/github-run-request-controller.test.ts`
- `src/features/ai-intelligence-center/ingestion/github-bounded-worker-pool.ts`
- `src/features/ai-intelligence-center/ingestion/github-bounded-worker-pool.test.ts`
- `src/features/ai-intelligence-center/ingestion/github-bounded-profile-acquisition-service.ts`
- `src/features/ai-intelligence-center/ingestion/github-bounded-profile-acquisition-service.test.ts`
- `src/features/ai-intelligence-center/ingestion/github-ingestion-run-policy.ts`
- `src/features/ai-intelligence-center/ingestion/github-ingestion-run-policy.test.ts`

## Changed Files

- `src/features/ai-intelligence-center/ingestion/github-run-request-controller.ts` — B-5 added a per-run exclusive execution boundary so concurrent workers cannot bypass the shared B-4 attempt, retry, wait, or Rate Limit controller. The B-4 public contract and classifications were not changed.

## Removed Files

None.

## Frozen Contracts

### Search Profile Registry

- Registry version is an immutable semantic version.
- Published Registry versions are append-only and cannot be edited in place.
- Semantic acquisition changes require a new Registry version.
- Profile IDs cannot be reused for a different discovery meaning.
- Profile discovery semantics remain separate from future Category semantics.
- Acquisition results carry `registryVersion` in the Service Layer.

### Pagination and Coverage

- Profiles execute in trusted Registry order.
- Page and result limits are bounded.
- Trusted total count and empty page completion require `incomplete_results = false` and consistent counts.
- Incomplete results, page limit, result limit, and future global limit truncation are incomplete coverage.
- GitHub page-number search can still miss moving results during a live search; deduplication cannot recover such omissions.

### Repository Deduplication

- Unique identity is GitHub Repository ID, never `owner/name`.
- The newest `githubUpdatedAt` candidate wins.
- Equal update times use Registry order, page order, then item order.
- Network completion order and local observation order do not control selection.
- Profile attribution remains an internal Service result.

### Request Control and Concurrency

- One Run-level controller owns HTTP attempt, retry, wait, and Rate Limit state.
- Every HTTP attempt, including retries and failed attempts, increments `requests_count`.
- Retry and wait budgets are finite and produce stable stop reasons.
- A Rate Limit snapshot is retained as one coherent response snapshot.
- Secondary Rate Limit handling prefers valid `Retry-After`; new scheduling stops when the controller stops.
- Worker Pool production default is 1 and maximum is 2.
- Output and failure selection do not depend on Promise completion order.

### Failure, Coverage, and Statistics

- Terminal outcomes are `succeeded`, `partial`, or `failed`.
- Coverage is explicitly `complete` or `incomplete`.
- Network or Rate Limit termination can be `partial` only when the Failure Matrix confirms usable prior work.
- Trusted Profile definition, authentication, configuration, persistence, and unexpected failures remain `failed`.
- Failure summaries are stable and do not accept raw upstream or database error text.
- Statistics semantics are frozen as:
  - `requests_count`: actual HTTP attempts, including retries.
  - `candidates_count`: all valid repository hits before deduplication.
  - `unique_repositories_count`: repositories after GitHub Repository ID deduplication.
  - `updated_repositories_count`: repositories confirmed by Persistence.
  - `ranked_repositories_count`: always 0 in Task 2.1.2-B.
  - `rate_limit_remaining` and `rate_limit_reset_at`: values from the same coherent response snapshot.

## Layer Impact

- Frontend Layer: None.
- API Layer: GitHub upstream request behavior is consumed through typed server-side services; no browser API, route, RPC, or public contract was added or changed.
- Service Layer: Added Profile Registry, acquisition, merge, request control, bounded worker, Failure Matrix, coverage, and statistics policies.
- Database Layer: None.
- Infrastructure Layer: None; no Cron, Scheduler, Queue, worker process, deployment setting, or environment contract was added.

## Database Impact

None.

- Repository Schema: unchanged.
- Metrics Schema: unchanged.
- Category and Ranking Schema: unchanged.
- Ingestion Run Schema: unchanged.
- Database Types: unchanged.
- Migration: none added, removed, or modified.
- No Preview or Production database write was performed for this Task.

## API Impact

- Frozen RPC contracts: unchanged.
- Frozen Persistence API: unchanged and only reused by type-safe mapping.
- Browser write API: none.
- New external data sources: none.

## Architecture Impact

Task 2.1.2-B adds only server-side acquisition and Service Policy capabilities above the frozen Task 2.1.2-A boundaries. Fetching and normalization remain database-independent. Persistence ownership, Run lifecycle ownership, explicit Recovery, and `finished_at` invariants remain unchanged.

## Security Impact

- GitHub Token remains runtime-only and server-side.
- Browser clients cannot construct arbitrary trusted Profile queries.
- Browser database write permissions are unchanged.
- Service Role access did not move into acquisition, worker, or policy code.
- Stable errors and statistics exclude raw query text, Authorization Headers, upstream response bodies, database raw errors, and credentials.
- Owner-scoped Persistence, Token Security, and Recovery contracts remain frozen.

## Legacy Compatibility Impact

None. Legacy AI Discovery storage and read behavior were not changed.

## Testing Result

Final verification at Freeze Target `bb502aca1736cfcd5d5a0bf9f07d878e5087f0dc`:

- B-6 focused tests: 33 passed.
- Full Test Suite: 28 test files, 351 tests passed.
- TypeScript (`tsc --noEmit`): passed.
- ESLint: passed.
- Production Build: passed.
- `git diff --check`: passed.
- Final implementation workspace before this report: clean.

No real Production GitHub ingestion or Production database write was executed.

## Known Limitations

- Profile attribution and Registry version are not persisted because the database schema is frozen; historical debugging depends on Commit, Tag, deployment version, and change records.
- GitHub Search page-number pagination can omit results that move while a run is in progress.
- Incomplete coverage is explicit but not an absolute snapshot completeness guarantee.
- Missing Metrics from a partial run must be interpreted by future Growth work as `unknown`, never as `0`.
- Future Ranking must not publish partial coverage as a complete ranking without explicit acceptance.
- B-5 permits a bounded concurrency setting of 2, but production defaults to 1 and shared request execution remains conservatively controlled.
- B-6 defines the terminal decision, safe statistics, and frozen Run input mapping; it does not schedule work or independently write database state.
- Recovery remains explicit and server-controlled; no Cron, Scheduler, Queue, Background Worker, or UI invokes it automatically.
- Ranking, Category, Growth, UI, Hugging Face, RSS, News, and other sources remain unimplemented and outside this Task.

These are accepted limitations within Task 2.1.2-B and are not release blockers for this Task freeze.

## Rollback Method

To roll back the entire Task while preserving history, revert the implementation commits in reverse order:

1. `git revert bb502aca1736cfcd5d5a0bf9f07d878e5087f0dc`
2. `git revert cb7c4caf6fad31fd366bf13fd059fb22afcd5df3`
3. `git revert 8afd9eda7cf47639732753c3a41d645a04b5cea6`
4. `git revert 889d7ff6e31ecfcc03f2bf79ac8e7384fa4d30e0`
5. `git revert a917cc99397ea9d109da38c56b1418f7f3f3757c`
6. `git revert c1392c346f6f6cd042125679b59dffd58c3648e1`

No database rollback or data repair is required because Task 2.1.2-B introduced no Migration or database mutation.

## Freeze Decision

Task 2.1.2-B and Sub Tasks B-1 through B-6 are accepted and frozen at `bb502aca1736cfcd5d5a0bf9f07d878e5087f0dc`.

- Remaining Task 2.1.2-B blockers: None recorded.
- New annotated Tag: Not authorized and not created.
- Next Task: Not authorized and not started.

Any later change to a frozen Task 2.1.2-B contract requires a separately authorized Task, an explicit impact analysis, an independent Commit, and an updated change record.
