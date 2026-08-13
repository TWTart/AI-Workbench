# Task 2.2.4 Dashboard API Design Report

Status: **Design Completed / Accepted / Implementation Not Authorized**

Date: 2026-08-13

Baseline Commit: `b1e87f1bae877e5f75e5b342235585d6a1c8610e`

Acceptance note: Design accepted on 2026-08-13. Task 2.2.5 now owns the Category Projection / Taxonomy design needed to resolve the category capability gap; no Dashboard API implementation authority is implied.

## 1. API Architecture

Task 2.2.4 defines a future Owner-only, read-only Dashboard API boundary. It does not authorize an API Route, UI, database change, Ranking recalculation, or any write operation.

The requested legacy read path is:

```text
Authenticated AI Discovery Dashboard Client
                ↓
Owner-only Dashboard API Route
                ↓
Request Validator
                ↓
Dashboard Query Service
                ↓
Read-only Snapshot Repository
                ↓
ai_discovery_snapshots
                ↓
Allowlisted DTO Mapper
                ↓
JSON Response
```

Boundary responsibilities:

| Boundary | Responsibility | Must not own |
| --- | --- | --- |
| API Route | Owner authorization, bounded input parsing, stable HTTP response | SQL, Supabase table access, Ranking logic |
| Dashboard Query Service | Select latest or historical Snapshot and coordinate mapping | Writes, classification, ranking recalculation |
| Read-only Snapshot Repository | Perform bounded reads against the authorized data source | Generic table access, writes, raw error exposure |
| DTO Mapper | Convert allowlisted records into the versioned public DTO | Raw database rows, raw JSONB passthrough, category inference |

The future API must never call the GitHub API, Scheduler, Source Adapter, Pipeline Execution, Ranking Engine, or any write-side Persistence boundary.

### Design blockers

The requested category Dashboard cannot currently be implemented through `ai_discovery_snapshots` without violating the frozen boundary:

1. `ai_discovery_snapshots` contains a global `rank` and `score`, but no category identity or per-category rank.
2. Filtering global Top10 rows after the fact would not produce a valid per-category Top10 and would constitute misleading ranking semantics.
3. Deriving categories in the read layer would duplicate or change the frozen Classifier/Ranking semantics.
4. The frozen `github-ai-taxonomy-v1` categories are `ai-art`, `video-generation`, `ai-coding`, `agent`, `automation`, and `skill-discovery`. The requested Dashboard list additionally requires distinct LLM, Audio AI, Developer Tools, and AI Framework semantics that do not exist in the frozen Taxonomy.
5. The Phase 2.2 architecture defines the new canonical Dashboard source as the frozen Last Known Good Published Snapshot and explicitly excludes the new pipeline from reading or writing `ai_discovery_snapshots`.

Implementation therefore requires a human decision between:

- Legacy compatibility mode: retain `ai_discovery_snapshots` and provide only the existing global ranking, without category Top10;
- Canonical intelligence mode: authorize a read-only adapter over the frozen H-4 Last Known Good Published Snapshot and use the frozen Taxonomy categories;
- A later separately governed Taxonomy/projection extension for the exact requested eight categories.

No option is selected by this design report.

## 2. Endpoint Design

The following endpoints are proposed contracts only.

### `GET /api/ai-discovery/dashboard/rankings`

Purpose: return a bounded Top10 ranking for one selected Snapshot and category.

Proposed query parameters:

| Parameter | Contract |
| --- | --- |
| `snapshot` | `latest` or an exact UTC date in `YYYY-MM-DD`; default `latest` |
| `category` | Required allowlisted category identifier; arbitrary values fail closed |

Rules:

- The server fixes the maximum result count at 10.
- Unknown categories, repeated parameters, malformed dates, and unsupported combinations return a stable invalid-request error.
- A historical date must select that exact published/legacy Snapshot date; it must never silently fall back to latest.
- Results are ordered by persisted `rank ASC`, followed by stable repository identity only as a defensive tie-break.
- The API never recalculates rank or score.

This endpoint is not implementation-ready while the category/data-source blockers remain unresolved.

### `GET /api/ai-discovery/dashboard/snapshots`

Purpose: list bounded historical Snapshot summaries for a date selector.

Proposed query parameters:

| Parameter | Contract |
| --- | --- |
| `limit` | Optional integer; server default 30, maximum 90 |
| `before` | Optional exclusive UTC date cursor in `YYYY-MM-DD` |

Rules:

- Sort by `snapshotDate DESC`.
- Return only metadata required for selection; do not embed Ranking payloads.
- Cursor pagination is deterministic and bounded.
- No database row identifiers, raw payloads, or internal failure text are exposed.

### Stable HTTP errors

| HTTP | Code | Meaning |
| --- | --- | --- |
| 400 | `AI_DISCOVERY_DASHBOARD_INVALID_REQUEST` | Invalid date, category, cursor, or parameter shape |
| 401/403 | Existing Owner authorization response | No valid Owner session or Owner mismatch |
| 404 | `AI_DISCOVERY_DASHBOARD_SNAPSHOT_NOT_FOUND` | Requested historical Snapshot does not exist |
| 503 | `AI_DISCOVERY_DASHBOARD_DATA_UNAVAILABLE` | Safe read failure or no authoritative data source |

Errors must not contain SQL, raw database errors, credentials, raw queries, Snapshot payloads, or upstream response bodies.

## 3. DTO Contract

Proposed contract version: `ai-discovery-dashboard-v1`.

```text
DashboardRankingResponse
  contractVersion = ai-discovery-dashboard-v1
  snapshot
    date
    selection = latest | historical
  category
    id
    label
  rankings[]                   // maximum 10
    rank
    repositoryName
    repositoryUrl
    description
    stars
    forks
    language
    category
    score
    snapshotDate
```

```text
DashboardSnapshotHistoryResponse
  contractVersion = ai-discovery-dashboard-v1
  snapshots[]
    snapshotDate
    categoryAvailability[]
  nextBefore
```

DTO rules:

- `rank`, `stars`, and `forks` are non-negative safe integers; `rank` must be between 1 and 10.
- `score` is a finite persisted value and is never recomputed by the API.
- `repositoryUrl` must be an allowlisted HTTPS GitHub repository URL.
- `description` and `language` remain nullable.
- `category` must come from authoritative persisted/frozen Snapshot data; the mapper must not infer it.
- `snapshotDate` is the UTC analysis/snapshot date that produced the persisted ranking.
- Unknown or malformed source rows fail the whole response safely; partial unvalidated DTOs are not returned.

### Requested category capability matrix

| Requested label | Frozen category with compatible semantics | Current `ai_discovery_snapshots` support |
| --- | --- | --- |
| AI Agent | `agent` | No category column |
| LLM | None | No category column |
| Coding AI | `ai-coding` | No category column |
| Image AI | `ai-art` | No category column |
| Video AI | `video-generation` | No category column |
| Audio AI | None | No category column |
| Developer Tools | None as a distinct frozen category | No category column |
| AI Framework | None as a distinct frozen category | No category column |

Display aliases may be defined only where semantics are equivalent; they must not merge or invent categories.

## 4. Data Flow

### Latest Snapshot

```text
GET rankings?snapshot=latest&category=<allowlisted>
  → authorize Owner
  → validate parameters
  → read latest eligible Snapshot identifier from the selected authoritative source
  → read persisted category ranking with rank <= 10
  → validate rows
  → map allowlisted DTO fields
  → return private, no-store response
```

### Historical Snapshot

```text
GET rankings?snapshot=YYYY-MM-DD&category=<allowlisted>
  → authorize Owner
  → validate exact UTC date and category
  → read that exact Snapshot
  → return 404 if absent
  → read persisted ranking with rank <= 10
  → map DTO without recalculation or fallback
```

### Snapshot history

```text
GET snapshots?limit=<bounded>&before=<optional-date>
  → authorize Owner
  → validate bounded cursor request
  → read date metadata only
  → deterministic descending order
  → return next cursor
```

For legacy compatibility mode, `ai_discovery_snapshots` can support latest/historical global rows by `snapshot_date`, but cannot perform the category steps above. For canonical intelligence mode, the already frozen H-4 Last Known Good Published Snapshot supplies category rankings without recalculation, but its use requires explicit implementation authorization because it differs from the requested legacy path.

## 5. Security Boundary

- The future API is read-only and Owner-only.
- Every request must use the existing Owner API authorization boundary before any data read.
- Browser code receives only DTOs and never receives database credentials, Service Role credentials, raw rows, raw Snapshot JSONB, Manifest payloads, or internal error text.
- The API route must not use the Admin client directly. A server-only read repository owns any approved database access.
- If the legacy table remains the selected source, its existing shared-data semantics are not changed; the API still enforces Owner authentication at the application boundary.
- Category/date inputs use strict allowlists and exact parsing; they are never interpolated into SQL or forwarded as generic query expressions.
- Responses use `Cache-Control: private, no-store` until a separately reviewed Owner-safe caching policy exists.
- No logging of DTO payloads, raw errors, SQL, tokens, Authorization headers, or repository descriptions is permitted.

## 6. Frozen Boundary Check

This design makes no change to:

- H-0 through H-5;
- B-1 through B-6;
- `github_ai_rankings`;
- `ai_discovery_snapshots`;
- Snapshot Contract;
- Manifest Contract;
- Taxonomy, Classifier, Growth, or Ranking Algorithm;
- Owner Isolation;
- Schema, Database Types, Migration, RPC, or Persistence API;
- Source Artifact Persistence;
- Scheduler, Cron, Queue, Worker, or Pipeline Coordinator.

Implementation remains blocked until the authoritative Dashboard source and category contract are explicitly resolved. The resolution must not be smuggled into DTO mapping or UI code.

## 7. Future UI Integration Plan

After a separate Dashboard API implementation audit and authorization:

1. The AI Discovery page calls only the versioned Dashboard API; it never imports database or Ranking modules.
2. Category tabs are rendered from the API contract's approved category allowlist, not hard-coded independently in multiple components.
3. The latest/historical selector uses the bounded Snapshot history endpoint.
4. Loading, unavailable, empty, unauthorized, and historical-not-found states remain distinct.
5. UI sorting is disabled for canonical rank; the server-provided order is authoritative.
6. The UI may format counts and scores for display but must not recalculate or reinterpret them.
7. UI implementation, page changes, caching, and visual design require separate authorization.

## 8. Git Status

At design start:

- Branch: `feature/ai-intelligence-ingestion-v2.1.2`
- HEAD: `b1e87f1bae877e5f75e5b342235585d6a1c8610e`
- Workspace: clean
- Source, tests, Schema, Database Types, Migration, RPC, Persistence API, and UI: unchanged
