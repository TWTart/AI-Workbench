# Task 2.2.7 Dashboard API Implementation Change Record

Status: Completed / Accepted

Date: 2026-08-13

## Task Name

Task 2.2.7 Dashboard API Implementation

## Objective

Provide an Owner-only, server-side, read-only Dashboard API over the frozen Published Snapshot and accepted Category Projection v1 contracts. Support category Top10 reads from the latest authoritative Snapshot or an exact UTC historical date, plus bounded historical Snapshot metadata queries, without recalculating Ranking or modifying any write-side boundary.

## Milestone

Phase 2.2 — AI Intelligence Data Pipeline

## Task ID

2.2.7

## Dependencies

- Task 2.2.4 Dashboard API Design: Completed / Accepted (Design Only).
- Task 2.2.5 Category Projection / Taxonomy Design: Completed / Accepted.
- Task 2.2.6 Category Projection Implementation: Completed / Accepted.
- H-4 Last Known Good Published Snapshot and H-3 Snapshot persistence contracts: frozen and reused without modification.

## Added Files

- `src/features/ai-intelligence-center/dashboard/ai-discovery-dashboard-contract.ts`
- `src/features/ai-intelligence-center/dashboard/ai-discovery-dashboard-service.ts`
- `src/features/ai-intelligence-center/dashboard/ai-discovery-dashboard-service.test.ts`
- `src/features/ai-intelligence-center/repositories/github-dashboard-read-repository.ts`
- `src/features/ai-intelligence-center/repositories/github-dashboard-read-repository.test.ts`
- `src/app/api/ai-discovery/dashboard/rankings/route.ts`
- `src/app/api/ai-discovery/dashboard/rankings/route.test.ts`
- `src/app/api/ai-discovery/dashboard/snapshots/route.ts`
- `src/app/api/ai-discovery/dashboard/snapshots/route.test.ts`
- `docs/change-records/2.2/task-2.2.7.md`

## Changed Files

None.

## Removed Files

None.

## Affected Layers

- Frontend Layer: None; no page, component, Widget, or UI change.
- API Layer: Added two Owner-only GET Routes and stable DTO/error contracts.
- Service Layer: Added strict query parsing, authoritative Snapshot selection, frozen Projection coordination, and allowlisted DTO mapping.
- Database Layer: Added a dedicated read-only query module over existing tables only; no Schema, Types, Migration, RPC, grant, RLS, or write change.
- Infrastructure Layer: None; no Cron, Queue, Worker, Scheduler, or Pipeline Coordinator.
- Documentation Layer: Added this Change Record.

## API Architecture

```text
Authenticated Owner Browser Request
↓ existing authorizeOwnerApi
Dashboard GET Route
↓ strict allowlisted query validation
Dashboard Query Service
↓
Owner-scoped Dashboard Read Repository
↓
Published + Complete + Eligible Snapshot
+ allowlisted normalized Repository evidence
+ Source Artifact scalar Digest metadata
↓
Frozen Category Projection v1
↓ allowlisted DTO mapper
private, no-store JSON response
```

Routes do not import Supabase, the Admin Client, Ranking logic, Projection rules, or write repositories. The dedicated read Repository contains SELECT operations only and fails closed when Owner, Snapshot, Manifest, Repository evidence, or Source Artifact scalar evidence is inconsistent.

## Endpoint Contract

### `GET /api/ai-discovery/dashboard/rankings`

Query:

- `category`: required and restricted to the accepted eight Category IDs.
- `snapshot`: optional; `latest` by default or an exact valid UTC date in `YYYY-MM-DD`.

Behavior:

- `latest` reuses the frozen H-4 Last Known Good Published Snapshot read.
- A historical date selects only that exact `published + complete + eligible` Snapshot and never falls back to latest.
- The accepted Category Projection v1 produces at most ten entries for the selected Category.
- DTO rank and score are copied from the Projection's persisted Snapshot ranking basis; the API does not calculate score or reorder results.

### `GET /api/ai-discovery/dashboard/snapshots`

Query:

- `limit`: optional integer, default 30, maximum 90.
- `before`: optional exclusive UTC date cursor in `YYYY-MM-DD`.

Behavior:

- Returns only bounded Snapshot date metadata and supported Category availability.
- Sort order is the frozen publication order: analysis time, publication time, then ID descending.
- `nextBefore` is emitted only when another bounded page exists.
- Manifest/Snapshot database IDs and JSON payloads are not exposed.

## DTO and Error Contract

- Contract version: `ai-discovery-dashboard-v1`.
- Ranking DTO fields: rank, Repository name/URL/description, Stars, Forks, language, Category, persisted score, and Snapshot date.
- History DTO fields: Snapshot date, Category availability, and bounded cursor.
- Stable error codes:
  - `AI_DISCOVERY_DASHBOARD_INVALID_REQUEST` (400);
  - `AI_DISCOVERY_DASHBOARD_SNAPSHOT_NOT_FOUND` (404);
  - `AI_DISCOVERY_DASHBOARD_DATA_UNAVAILABLE` (503).
- Authentication continues to use the existing 401/403 Owner API contract.
- Raw database errors, SQL, credentials, raw payloads, and upstream response bodies are never returned.

## Data Flow and Ranking Semantics

- Latest selection uses only the authoritative H-4 Last Known Good result.
- Historical selection reads the exact Owner-scoped published Manifest and its attached immutable Snapshot.
- Repository IDs come only from the persisted Snapshot candidate/ranking universe.
- Stars and Forks come from the frozen Snapshot Ranking evidence; display metadata comes from the existing normalized Owner-scoped Repository table.
- Source Artifact lookup selects only Digest, collection time, coverage, and candidate-count scalars. It does not select raw Artifact payload or acquisition metadata.
- Category membership and Top10 ordering are delegated unchanged to Category Projection v1.
- No Ranking, Taxonomy, Classifier, Projection, Snapshot, or Manifest logic is copied into the API.

## Database Impact

None.

- No Schema change.
- No Migration.
- No Database Types change.
- No RPC change.
- No RLS/grant change.
- No existing Persistence API change.
- No write operation.
- No Production or Preview database operation was performed.

## Security Impact

- Both Routes authorize the cookie-backed Owner session before parsing business parameters or reading data.
- Authorization and Service Role headers supplied by a browser do not grant access or trigger writes.
- The Dashboard Repository verifies the authenticated Owner against the server-only configured Owner and applies `owner_id` to every table query.
- Responses use `Cache-Control: private, no-store`.
- Source Artifact raw JSON, Manifest payload, Snapshot payload, database row IDs, SQL, credentials, tokens, and Authorization Headers are not exposed.
- All Dashboard domain/query modules remain `server-only`.

## Frozen Boundary Impact

Preserved without modification:

- H-0 through H-5;
- B-1 through B-6;
- `github_ai_rankings`;
- `ai_discovery_snapshots`;
- Ranking Algorithm;
- Snapshot Contract;
- Manifest Contract;
- Category Taxonomy v1;
- Category Classifier v1;
- Category Projection v1;
- Owner Isolation;
- Scheduler Runtime;
- Pipeline Execution;
- Source Artifact Persistence;
- Schema, Database Types, Migration, RPC, and existing Persistence APIs;
- Legacy Compatibility Boundary.

## Testing Result

- Task 2.2.7 focused tests: 4 files, 20 tests passed.
- Full Test Suite: 55 files, 639 tests passed.
- TypeScript (`tsc --noEmit`): passed.
- ESLint: passed.
- Production Build: passed; both Dashboard Routes were included.
- `git diff --check`: passed.
- Coverage includes Owner authorization ordering, private/no-store responses, strict Category/date/limit/cursor validation, repeated/unknown parameter rejection, exact historical selection without fallback, latest selection, persisted score/rank DTO mapping, bounded history pagination, safe 400/404/503 errors, credential sanitization, SELECT-only Repository enforcement, legacy-table non-use, and Source Artifact raw-payload non-use.

## Known Limitations

- UI is not implemented.
- Historical Repository display metadata and Category matching use the current normalized Repository record because the frozen Ranking Snapshot intentionally does not embed names, descriptions, topics, or URLs. Historical score, rank, Stars, and Forks remain Snapshot evidence and are not recalculated.
- A Snapshot is unavailable to this API if its matching Source Artifact scalar evidence is missing or ambiguous; the API fails closed with `AI_DISCOVERY_DASHBOARD_DATA_UNAVAILABLE`.
- Category Projection remains non-persisted. Historical requests deterministically rebuild the accepted read projection while retaining the persisted Snapshot score and tie-break evidence.
- No public cache or cross-Owner cache exists.

## Commit Hash

- Task 2.2.7 implementation: `db7f465c2c5c551468bbb68c1673d5e20b01b505`.
- Original Change Record: `79084e24969f0418794bc4d9d6613012b83e1108`.

## Acceptance Status

- Implementation: Completed.
- Human acceptance: Completed on 2026-08-13.
- Acceptance Governance Commit: the documentation commit that records this section; its immutable hash is reported in the Acceptance Governance Sync Report.
- Next authorized Gate: Task 2.2.8 Dashboard UI Implementation (Authorized / Not Started).
- Category Taxonomy v1, Classifier v1, Projection v1, frozen Ranking/Snapshot/Manifest contracts, and the Owner-only read boundary are unchanged by acceptance.
- Cron, Queue, Worker, Pipeline Coordinator, and all other Gates remain unauthorized.

## Rollback Method

Application rollback:

```text
git revert db7f465c2c5c551468bbb68c1673d5e20b01b505
```

The Change Record commit can be reverted independently. No database rollback is required because this Task adds no Schema, Migration, Types, RPC, grants, persisted data, or write operation.
