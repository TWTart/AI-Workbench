# Task 2.2.1 Development Change Record

Status: Completed / Accepted

Date: 2026-08-12

## Task Name

GitHub Source Adapter Implementation

## Objective

Add one server-only composition boundary that accepts only allowlisted GitHub Search Profile IDs and delegates acquisition to the frozen B-1 through B-6 contracts. The Adapter returns a stable, deterministic, credential-safe source result for later Intelligence Pipeline integration without implementing persistence, scheduling, API, or UI behavior.

## Milestone

Phase 2.2 — AI Intelligence Data Pipeline

## Task ID

2.2.1

## Dependencies

- Phase 2.1.3-H frozen Tag: `ai-intelligence-ingestion-v2.1.3`
- Phase 2.2 Governance Sync: `9dcfae276e34be79b345e2c26ba5ad60d859b315`
- Frozen B-1 Search Profile Registry
- Frozen B-2 Pagination / Multi-profile Acquisition
- Frozen B-3 Repository Deduplication / Merge
- Frozen B-4 Rate Limit / Retry / Attempt Budget
- Frozen B-5 Bounded Concurrency
- Frozen B-6 Failure Policy / Run Statistics

## Changed Files

None.

## Added Files

- `src/features/ai-intelligence-center/sources/github-source-adapter.ts`
- `src/features/ai-intelligence-center/sources/github-source-adapter.test.ts`
- `docs/change-records/2.2/task-2.2.1.md`

## Removed Files

None.

## Affected Layers

- Frontend Layer: None.
- API Layer: None; no Route Handler or browser-callable interface was added.
- Service Layer: Added the server-only GitHub Source Adapter composition boundary.
- Database Layer: None.
- Infrastructure Layer: None; no Scheduler, Cron, Queue, Worker, or deployment behavior was added.
- Governance Documentation: Added this Change Record.

## Architecture and Data Flow

```text
Trusted server-side caller
+ allowlisted Profile IDs
+ explicit Analysis Context
+ bounded execution metadata
↓
GitHub Source Adapter
↓
Frozen B-1 Profile resolution
↓
Frozen B-2/B-4/B-5 bounded acquisition session
↓
Frozen B-3 deterministic Repository merge
↓
Frozen B-6 coverage and statistics policy
↓
Stable Source Adapter Result
```

The Adapter does not implement a second GitHub Client, Normalizer, Profile registry, Pagination loop, Deduplication rule, Retry policy, Rate Limit controller, or Concurrency mechanism. A fresh frozen acquisition session is created for every Adapter execution so the run-level attempt, retry, wait, and rate-limit budgets are not shared across runs.

The returned result includes:

- source identifier and Adapter version;
- Search Profile Registry version;
- explicit Analysis Context and bounded execution identity;
- acquisition and coverage summaries;
- Profile attribution;
- deterministic Repository candidates;
- one coherent Rate Limit snapshot;
- the frozen B-6 safe statistics contract.

## Profile Boundary

- Runtime input accepts Profile IDs only.
- Unknown Profile IDs and Registry versions fail closed before creating an acquisition session.
- Strict runtime shape validation rejects arbitrary Query-shaped fields.
- B-1 registry order is authoritative and preserved in acquisition output.
- The append-only B-1 registry and all Profile acquisition semantics remain unchanged.

## Error and Partial Coverage Result

- Configuration, Authentication, Rate Limit, temporary Network, Acquisition, and Merge failures map to stable Adapter error codes.
- Errors serialize only bounded stop reason, coherent Rate Limit metadata, and safe request statistics.
- Frozen acquisition results that contain valid candidates with incomplete coverage return those candidates as `partial`, retaining coverage reasons and Profile attribution.
- The Adapter does not add a new Retry or partial-failure policy; it delegates those decisions to B-4 and B-6.

## API Impact

New internal server-only contract:

- `GithubSourceAdapter.acquire(...)`
- `acquireGithubIntelligenceSource(...)`

No HTTP API, browser DTO, RPC, persistence method, Scheduler entry point, or UI contract was added.

## Database Impact

None.

- No Schema change.
- No Database Types change.
- No RPC change.
- No Migration.
- No Persistence API change.
- No Production, Preview, or local database write was performed.

## Architecture Impact

The only architecture change is a Source-layer composition boundary above the frozen GitHub acquisition engine. It produces a stable source envelope for a future separately authorized pipeline coordinator. It does not invoke or modify H-5 and does not persist Source artifacts.

## Security Impact

- The Adapter is marked `server-only`.
- It never reads or stores the GitHub Token; authentication stays inside the frozen GitHub Client boundary.
- It accepts no raw Search Query, Authorization Header, database credential, Service Role credential, or generic persistence patch.
- Errors do not retain or serialize raw upstream errors, response bodies, credentials, or sensitive request content.
- No Supabase client, table access, RPC call, browser write path, or public execution surface was added.

## Testing Result

- Task 2.2.1 focused tests: 1 file, 11 tests passed.
- B-1 through B-6 plus Adapter regression: 7 files, 105 tests passed.
- Full Test Suite: 40 files, 526 tests passed.
- TypeScript (`tsc --noEmit`): passed.
- ESLint: passed.
- Production Build: passed.
- `git diff --check`: passed.

Focused coverage includes server-only enforcement, valid and unknown Profiles, rejection of arbitrary Query input, multi-profile aggregation, deterministic attribution and output ordering, coherent Rate Limit propagation, safe B-6 statistics, Partial coverage with retained candidates, Authentication and Rate Limit classification, and credential-leakage prevention.

## Known Limitations

- Task 2.2.1 exposes an internal server-side Adapter contract only; it has no Scheduler, Cron, Queue, Worker, API Route, or UI caller.
- The Adapter returns candidates and attribution in memory; Source Artifact Persistence is not implemented.
- H-5 invocation is intentionally not included. A future separately authorized composition task must map the Adapter result to the frozen H-5 input contract without modifying either boundary.
- Real GitHub API and production database writes were not performed in tests.
- GitHub Search coverage limitations and per-profile failure semantics remain exactly those of the frozen B-1 through B-6 engine.

## Frozen Boundary Impact

Preserved without modification:

- Database Schema, Database Types, RPC, Migration, and Persistence API;
- `github_ai_rankings` and `ai_discovery_snapshots`;
- H-0 through H-5;
- B-1 through B-6;
- Snapshot and Manifest Contracts;
- Classifier, Growth, and Ranking Algorithms;
- Owner Isolation, Service Role server-only boundary, Browser Write Boundary, Token Security Boundary, and Legacy Compatibility Boundary.

No Tag was created.

## Commit Hash

- Task 2.2.1 implementation: `96258452a1b83afb14fdeb56b9de366f0c273a75`
- Original Task 2.2.1 Change Record: `bab1baeec56e89f11add9317f27c8350545ffaa2`

## Acceptance Status

- Human acceptance: Completed on 2026-08-13.
- Task 2.2.1 status: Completed / Accepted.
- Next authorized Task: Task 2.2.2 Scheduler.
- Task 2.2.2 implementation has not started.

## Rollback Method

Revert the implementation Commit while preserving history:

```text
git revert 96258452a1b83afb14fdeb56b9de366f0c273a75
```

This removes only the GitHub Source Adapter and its tests. The frozen B-1 through B-6 acquisition engine, H-0 through H-5 Persistence boundary, database state, and all frozen Tags remain unchanged. The Change Record Commit can be reverted independently if Task 2.2.1 is withdrawn.
