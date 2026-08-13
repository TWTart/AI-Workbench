# AI Intelligence Phase 2.2 Data Pipeline Architecture

Status: **Proposed / Not Authorized for Implementation**

Document Status Tracking:

- Architecture Review: Completed
- Task 2.2.1 GitHub Source Adapter: Completed / Accepted
- Task 2.2.2 Scheduler Design Audit: Completed / Accepted
- Task 2.2.2 Governance Resolution: Completed / Accepted
- Task 2.2.2-P1 Claim Schema Design: Completed / Accepted
- Task 2.2.2-P1 Migration Implementation: Completed / Accepted
- Task 2.2.2 Claim Control Plane Design: Completed / Accepted
- Task 2.2.2 Claim Control Plane Implementation: Completed / Accepted
  - Implementation Commit: `a613be232cf00d43707f5f3e228e986ba6d2b99a`
  - Change Record Commit: `ed7f86190845905cf78bf04460b88f40edd1e334`
  - Acceptance Commit: `d692520b0bf0fb5ee55a39a12cafc2a66f503ead`
- Task 2.2.2 Scheduler Runtime Implementation: Completed / Accepted
  - Implementation Commit: `5bb05f579646c9a2e02ffaa6ed83b4a20244fbe0`
  - Change Record Commit: `c409266ee24f3273735ca269645ca4661bec98e9`
- Task 2.2.2 Pipeline Execution: Completed / Accepted
  - Implementation Commit: `2c714b8abb6aa3799103a6a49fb8de4a37c29b1a`
  - Change Record Commit: `8ff62bc46bf0048c779bc92b2cf74ba0bfce59f1`
- Task 2.2.3 Source Artifact Persistence: Completed / Accepted
  - Implementation Commit: `9ed48759e2b4cdd4dce6d3714259384dcc47a52a`
  - Change Record Commit: `ef02f838551546337f4ffef79d3eb1cbd9737132`
- Task 2.2.4 Dashboard API Design / Implementation Planning: Completed / Accepted (Design Only)
  - Design Report: `docs/AI_INTELLIGENCE_TASK_2_2_4_DASHBOARD_API_DESIGN.md`
- Task 2.2.5 Category Projection / Taxonomy Design: Completed / Accepted (Design Only)
  - Design Report: `docs/AI_INTELLIGENCE_TASK_2_2_5_CATEGORY_PROJECTION_TAXONOMY_DESIGN.md`
- Task 2.2.6 Category Projection Implementation: Completed / Accepted
  - Implementation Commit: `8e09dc2d1233d2d7a0a5a42a9f14f1020c431f0f`
  - Original Change Record Commit: `01d91b5917e7ab8f84a4e8a8d2d855e86896db66`
  - Accepted contracts: Category Taxonomy v1, Category Classifier v1, Category Projection v1, and the fixed eight-category presentation taxonomy
- Task 2.2.7 Dashboard API Implementation: Completed / Accepted
  - Implementation Commit: `db7f465c2c5c551468bbb68c1673d5e20b01b505`
  - Original Change Record Commit: `79084e24969f0418794bc4d9d6613012b83e1108`
  - Accepted boundary: Owner-only, server-only, read-only Dashboard API
- Task 2.2.8 Dashboard UI Implementation: Completed / Accepted / Frozen
  - Implementation Commit: `edd96e95fdda407cc2137bf34ee44f040df61ba5`
  - Original Change Record Commit: `262ebe6abfeb236c8b105b3f5988cadea5480927`
  - Acceptance Governance Commit: this acceptance governance documentation commit; its immutable hash is recorded in the Dashboard UI Acceptance Governance Sync Report
  - Accepted boundary: protected, read-only Dashboard UI consuming only the two accepted Task 2.2.7 GET endpoints
- Phase 2.2 AI Discovery Dashboard v1.0: Completed / Accepted / Frozen
  - Release Tag: `ai-intelligence-dashboard-v1.0`
  - Release Target: the Release Freeze documentation commit; its immutable hash is recorded in the AI Intelligence Dashboard v1.0 Release Freeze Report
- Cron, Queue, Worker, Pipeline Coordinator, and all other Phase 2.2 Gates: Not Authorized

Date: 2026-08-13

Milestone: 2.2 — AI Intelligence Data Pipeline

Frozen Baseline Tag: `ai-intelligence-ingestion-v2.1.3`

Frozen Baseline Commit: `58048cb95706d8d62d05e33357680591f4eeb125`

## 1. Purpose

Phase 2.2 connects the frozen GitHub acquisition, Repository Intelligence, Snapshot, Manifest, and Persistence capabilities into a reliable daily server-side data pipeline.

The target flow is:

```text
Trusted Scheduler Trigger
↓
GitHub API Source Adapter
↓
Frozen B-1 through B-6 Acquisition Contracts
↓
Repository and Metrics Persistence
↓
Terminal Ingestion Run
↓
Frozen H-5 Intelligence Persistence Integration
↓
Immutable Ranking Snapshot and Publication Manifest
↓
Last Known Good Read Model
↓
Future Owner-only Dashboard Data Contract
```

Phase 2.2 is an orchestration and delivery milestone. It does not redesign discovery, Classification, Growth, Ranking, Snapshot, Manifest, or H lifecycle semantics.

This document is architecture planning only. It does not authorize code, Migration, RPC, API Route, Scheduler configuration, database operation, or deployment work.

## 2. Goals and Non-Goals

### 2.1 Goals

- Establish one server-only GitHub Source Adapter above the frozen ingestion components.
- Define an authenticated, idempotent daily scheduling boundary.
- Preserve one Analysis Context from acquisition through publication.
- Connect complete ingestion to canonical publication and partial ingestion to Shadow analysis.
- Preserve exact candidate-universe and Profile-attribution traceability across process failure.
- Reuse existing daily Metrics and immutable Snapshot/Manifest history for trends.
- Define a bounded, Owner-only Dashboard read contract.
- Keep last-known-good publication available when a newer run fails or remains incomplete.
- Make duplicate triggers, uncertain writes, and recovery states detectable and auditable.

### 2.2 Non-Goals

Phase 2.2 does not authorize:

- changes to Search Profile Registry semantics;
- changes to Pagination, Deduplication, Retry, Rate Limit, Concurrency, or B-6 Failure policy;
- Taxonomy, Classifier, Growth, Ranking, Snapshot, or Manifest algorithm changes;
- writes to `github_ai_rankings`;
- reads from or writes to `ai_discovery_snapshots` for the new pipeline;
- legacy backfill, dual write, or legacy/new synchronization;
- another external data source;
- LLM scoring, personalization, recommendation, or vector search;
- browser-triggered ingestion or publication;
- Radar UI implementation;
- Scheduler, API, Schema, RPC, or Migration implementation from this document alone.

## 3. Current Architecture Confirmation

### 3.1 Frozen acquisition capabilities

Task 2.1.2-A and B-1 through B-6 already provide:

- server-side GitHub authentication and credential-safe errors;
- versioned trusted Search Profiles;
- bounded multi-page and multi-profile acquisition;
- GitHub Repository ID deduplication with deterministic conflict resolution;
- in-run Profile attribution;
- coherent Rate Limit metadata;
- shared HTTP attempt, retry, and wait budgets;
- bounded worker concurrency, with production default `1` and maximum `2`;
- a frozen Failure Matrix, Coverage decision, and Run Statistics contract;
- Repository and daily Metrics persistence;
- Ingestion Run terminal status and explicit finalization recovery.

The frozen B acquisition result is sufficient to produce the canonical candidate universe during the live process. Profile attribution and Registry version are not persisted by the frozen Repository/Metrics schema.

### 3.2 Frozen intelligence capabilities

Task 2.1.3-A through H already provide:

- append-only Semantic, Taxonomy, Classifier, Ranking, Snapshot, and Manifest versions;
- deterministic Classification, Growth, and Ranking;
- `missing` and unavailable Growth as `unknown`, never numeric zero;
- immutable Ranking Snapshot construction and canonical Digests;
- Publication eligibility separated from actual lifecycle publication;
- atomic Snapshot insert-or-verify plus Manifest finalization;
- `published`, `shadow_complete`, and `failed` terminal invariants;
- deterministic Last Known Good selection;
- explicit Manifest recovery with safe IDs and `recoveryRequired`;
- an H-5 server-side Integration Service that consumes trusted candidates and calls the frozen layers without duplicating their logic.

### 3.3 Current gaps

The frozen implementation intentionally does not provide:

1. an infrastructure Scheduler or authenticated internal trigger;
2. a multi-profile daily coordinator joining B-1 through B-6 to Run persistence;
3. a durable claim that prevents overlapping scheduled executions;
4. a durable handoff containing the exact candidate universe and Profile attribution between terminal ingestion and H-5;
5. an Owner-scoped Metrics-history reader that prepares H-5 candidate history;
6. a bounded publication-history read model for Dashboard consumers;
7. an Owner-only Dashboard API contract.

These gaps must be filled above the frozen components. They must not be addressed by editing B-1 through B-6 or H-0 through H-5.

## 4. Architecture Overview

Phase 2.2 introduces four proposed boundaries:

| Boundary | Responsibility | Must not own |
| --- | --- | --- |
| GitHub Source Adapter | Configure and invoke frozen acquisition contracts; return a trusted source envelope | Database writes, Run lifecycle, Ranking |
| Daily Pipeline Coordinator | Sequence claims, ingestion, source handoff, persistence, H-5, readback, and recovery propagation | GitHub request policy, algorithms, SQL |
| Pipeline Persistence/Read Boundary | Durable execution claim, source artifact, Metrics history, and Dashboard projection queries | Classification, Ranking, UI formatting |
| Dashboard Query Service | Select Last Known Good and map safe read DTOs | Publication, writes, raw JSONB passthrough |

The Scheduler is an infrastructure trigger. It invokes the Daily Pipeline Coordinator but contains no business logic.

```text
Infrastructure Layer
  Daily Trigger + Internal Authentication
                    ↓
Service Layer
  Daily Pipeline Coordinator
      ↓                    ↓
  Source Adapter       Frozen H-5 Integration
      ↓                    ↓
  Frozen B-1~B-6       Frozen H-3/H-4 Persistence
      ↓                    ↓
Persistence Boundary
  Repository/Metrics   Snapshot/Manifest/LKG
      ↓                    ↓
Database Layer
  Existing owner-scoped tables + separately authorized Phase 2.2 control artifacts
                    ↓
Read Service / Future API
  Owner-only Dashboard DTO
```

## 5. GitHub API Source Adapter

### 5.1 Responsibility

The proposed `GithubIntelligenceSourceAdapter` is a server-only composition boundary. It must:

- resolve one immutable Search Profile Registry version;
- use the frozen GitHub Client and Token Security boundary;
- invoke the frozen bounded multi-profile acquisition service;
- use the frozen Repository-ID merge rule;
- preserve Registry order, Page order, Item order, and Profile attribution;
- collect B-6-compatible Coverage reasons and request statistics;
- return a safe, immutable source envelope;
- never access Supabase or manage an Ingestion Run.

It must not reimplement or wrap additional retry around the B-4 Run Request Controller. Every GitHub HTTP attempt, including retries, remains counted once by the frozen controller.

### 5.2 Proposed source envelope

The logical contract is:

```text
GithubIntelligenceSourceEnvelope
  contractVersion
  registryVersion
  scheduledFor
  observationAt
  profilesAttempted
  profilesCompleted
  coverageStatus
  coverageIncompleteReasons
  requestStatistics
  coherentRateLimitSnapshot
  candidates[]
    repository
    currentMetrics
    matchedProfileIds[]
    deterministicSourcePosition
  sourceArtifactDigest
```

Rules:

- `contractVersion` is append-only; the proposed initial identifier is `github-ai-source-envelope-v1`.
- `scheduledFor` is selected by the trusted Scheduler policy, never by browser input.
- `observationAt` is captured once for the execution and injected into the frozen Fetch Service so every page uses one observation timestamp.
- The UTC date of `observationAt` must equal the UTC `analysisDate` derived from `scheduledFor`; otherwise the attempt stops instead of silently writing Metrics for the wrong day.
- `matchedProfileIds` is deduplicated and ordered by Registry order.
- `sourceArtifactDigest` uses canonical serialization and includes the Registry version, candidate identities, selected normalized Repository data, current Metrics, attribution, Coverage, and deterministic positions.
- Raw Search Query, Token, Authorization Header, upstream body, and raw failure objects are excluded.

### 5.3 Source outcome mapping

| Frozen B-6 outcome | Source Adapter result | Downstream Intelligence action |
| --- | --- | --- |
| `succeeded` + complete | Complete trusted envelope | Canonical Publish path may be attempted |
| `partial` + incomplete | Partial trusted envelope, if usable candidates exist | Shadow path only |
| `failed` | Safe failure with bounded statistics | No H-5 analysis |
| Recovery Required | Safe Run ID and `recoveryRequired = true` | Stop and invoke explicit Run recovery later |

The adapter does not convert Partial to Complete and does not promise an absolute GitHub Search snapshot.

## 6. Ingestion Scheduler

### 6.1 Trigger model

The proposed production trigger is an internal server-only scheduled endpoint invoked by the deployment Scheduler. Its exact provider is an Infrastructure decision and must not change domain semantics.

The trigger must:

- authenticate with a server-only Scheduler secret;
- use timing-safe credential comparison;
- reject anonymous, browser-session, and non-Owner substitution;
- accept no Search Query, Profile ID, version, publication mode, Owner ID, or database-write option from the request;
- derive one canonical UTC `scheduledFor` slot on the server;
- call one Daily Pipeline Coordinator method;
- return only a bounded operational result.

The browser must have no path to start ingestion, Ranking, publication, or recovery.

### 6.2 At-least-once assumption

The design assumes a Scheduler may deliver the same trigger more than once or overlap a retry. Correctness must not depend on provider-level exactly-once delivery.

The existing unique `(owner_id, scheduled_for)` Ingestion Run prevents duplicate Run rows, but it does not prove which process owns a live execution. The frozen Run creation API also does not expose a durable fencing token. Therefore, robust production scheduling requires a separately authorized execution-claim boundary.

### 6.3 Proposed execution claim

A future additive `github_ai_daily_pipeline_claims` store is recommended to provide:

- Owner-scoped unique identity for one scheduled slot;
- a safe execution ID;
- explicit running, terminal, and recovery-required state;
- bounded attempt metadata;
- references to the Ingestion Run and Analysis Manifest when known;
- idempotent readback for duplicate Scheduler delivery;
- explicit recovery rather than silent permanent ownership.

This is a proposed new Phase 2.2 table and Repository contract. It is not authorized by this document and must not be implemented by modifying `github_ai_ingestion_runs` or any H table.

If the claim boundary is not separately authorized, automated production scheduling must remain blocked. A process-local mutex or Scheduler-provider promise is not an equivalent distributed correctness guarantee.

### 6.4 Scheduling policy

- Default cadence: once per UTC day.
- Default profile concurrency remains `1`.
- The Scheduler must not increase the frozen maximum concurrency of `2`.
- Scheduler-level job retries do not reset or bypass the B-4 HTTP attempt budget.
- A Rate Limit stop does not cause immediate blind whole-job retry.
- A later same-day recovery run must use a new trusted `scheduledFor` and a new Ingestion Run; it does not mutate a terminal Run.
- A later complete run may publish only under the frozen same-day Digest and publication rules.

## 7. Durable Source Handoff

### 7.1 Why a durable handoff is required

H-5 requires the exact candidate universe, Profile attribution, Registry version, Repository metadata, and Metrics history. Repository and Metrics tables alone cannot reconstruct the exact B-3 merge result or Profile attribution.

Without a durable source artifact, a process crash after terminal Ingestion Run finalization but before H-5 Manifest creation would force a new live GitHub search. Live page-number search can move between requests, so reacquisition is not guaranteed to reproduce the original canonical input.

This would make the daily pipeline detectable but not deterministically recoverable.

### 7.2 Proposed source artifact

A future additive `github_ai_ingestion_source_artifacts` store is recommended.

Its logical invariants are:

- immutable and Owner-scoped;
- exactly one canonical artifact per Ingestion Run;
- Owner-consistent foreign key to the source Ingestion Run;
- unique `(owner_id, ingestion_run_id)` and `(owner_id, source_artifact_digest)` boundaries;
- exact frozen Registry version, observation timestamp, Coverage evidence, statistics, candidate universe, and Profile attribution;
- bounded JSON payload with a measured capacity gate;
- insert-or-verify idempotency;
- conflicting content for the same Run is rejected, never overwritten;
- no generic update/delete API;
- no Token, raw query, credentials, upstream body, or raw database error.

The artifact is a trusted ingestion handoff, not a Ranking Snapshot and not a second publication record.

### 7.3 Recommended ordering

```text
Acquire and merge in memory
↓
Validate and persist immutable Source Artifact
↓
Persist Repository and current-day Metrics from that artifact
↓
Finalize Ingestion Run with frozen B-6 mapping
↓
Reload/verify Source Artifact when resuming
↓
Load bounded Metrics history
↓
Invoke frozen H-5
```

If Repository/Metrics persistence or Run finalization fails, the Source Artifact remains audit-only and cannot authorize publication. A failed or non-terminal Ingestion Run is still rejected by H-5.

This proposed artifact requires a separate Schema, Migration, Database Types, RLS, capacity, Repository, and rollback authorization. Until that Gate is approved, Phase 2.2 may be tested only as an in-process flow and must not be described as crash-recoverable production automation.

## 8. Daily Snapshot Pipeline

### 8.1 Single Analysis Context

The Daily Pipeline Coordinator constructs one immutable context:

```text
scheduledFor
analysisAt = source Ingestion Run scheduled_for
analysisDate = UTC date of analysisAt
observationAt
semanticContractVersion
searchProfileRegistryVersion
taxonomyVersion
classifierVersion
growthVersion
rankingVersion
algorithmVersion
snapshotVersion
manifestVersion
```

No downstream stage independently reads the wall clock to determine `analysisAt`, `analysisDate`, or a semantic version.

Lifecycle `startedAt`, `finishedAt`, and `publishedAt` remain audit timestamps and do not participate in canonical Snapshot Digests.

### 8.2 Coordinator sequence

The proposed `GithubAiDailyPipelineCoordinator` performs orchestration only:

1. Validate the trusted scheduled slot and acquire the execution claim.
2. Create or read the idempotent Owner-scoped Ingestion Run.
3. Invoke the GitHub Source Adapter.
4. Validate or reload the immutable Source Artifact.
5. Persist normalized Repository and current-day Metrics through the frozen acquisition Persistence Service.
6. Evaluate B-6 outcome and finalize the Ingestion Run through the frozen Run Repository.
7. Stop on a failed or unresolved source Run.
8. Load each candidate's bounded Metrics history and persisted `first_seen_at` through a new read-only Persistence adapter.
9. Map the trusted envelope to the frozen H-5 request.
10. Invoke H-5 once; H-5 remains the only owner of Classification, Growth, Ranking, Snapshot, Manifest, and H lifecycle orchestration.
11. Perform authoritative readback through H-4/H-5 results.
12. Read Last Known Good through the frozen H-4 query.
13. Finalize the execution claim with a bounded result.

The Coordinator must not contain `.from()`, `.rpc()`, SQL, GitHub retry logic, classification rules, Growth formulas, Ranking weights, Digest logic, Snapshot validation, Manifest validation, lifecycle transitions, or Last Known Good selection.

### 8.3 Coverage and publication

| Source state | H-5 input | Allowed terminal result |
| --- | --- | --- |
| `succeeded` + complete | `sourceCoverage = complete` | `published` when eligible; otherwise frozen blocked behavior |
| `partial` + incomplete | `sourceCoverage = partial` | `shadow_complete` or `failed` |
| `failed` | None | Pipeline failed; Last Known Good unchanged |
| Run finalization uncertain | None | `recoveryRequired`; no success claim |
| Manifest finalization uncertain | Existing H-5/H-4 recovery contract | `recoveryRequired`; no success claim |

Partial or incomplete acquisition can never produce canonical Published output. Missing Metrics remains `unknown` and is never converted to zero.

### 8.4 Failure boundaries

- Source failure: finalize or recover the Ingestion Run; do not create an Analysis Manifest.
- Source artifact failure: do not finalize the Run as successful and do not invoke H-5.
- Repository/Metrics persistence failure: use B-6 Persistence failure semantics; do not invoke H-5.
- Metrics-history read failure: do not invoke H-5; return a stable pipeline error.
- H-5 failure before Manifest creation: no Published result exists.
- H-5 uncertain terminal result: propagate safe `manifestId` and `recoveryRequired`.
- Database sustained outage: never report Published, Shadow complete, or failed unless authoritative readback confirms it.
- Any new failure leaves the previous Last Known Good unchanged.

## 9. Ranking Intelligence Layer

Phase 2.2 does not add a second Ranking Engine.

The Ranking Intelligence boundary is the frozen H-5 Integration Service, which already sequences:

```text
Classification
↓
Growth
↓
Ranking
↓
Ranking Snapshot
↓
Publication Manifest
↓
Atomic H-4 finalization
```

Phase 2.2 may only prepare trusted H-5 input:

- exact candidates from the Source Artifact;
- deterministic `matchedProfileIds`;
- persisted `repositoryFirstSeenAt`;
- bounded Metrics history through `analysisDate`;
- frozen Analysis Context;
- source Coverage from the terminal Ingestion decision.

Rules:

- The Coordinator calls H-5 rather than calling Classifier, Growth, Ranking, Snapshot, or Manifest modules separately.
- `ranked_repositories_count` in the frozen Ingestion Run statistics remains `0`; Phase 2.2 must not reinterpret that B-6 field.
- `github_ai_rankings` remains untouched and is not the canonical Ranking source.
- The canonical Ranking source is the immutable Snapshot referenced by a valid Published Manifest.
- Algorithm or Weight changes require a new append-only version and a separately authorized Intelligence milestone.

## 10. Historical Trend Storage

### 10.1 Existing authoritative history

Phase 2.2 should initially reuse three existing histories:

| History | Existing source | Semantics |
| --- | --- | --- |
| Repository counter trend | `github_ai_repository_metrics` | Latest persisted Stars/Forks/Open Issues observation per Repository and UTC date |
| Canonical Ranking history | `github_ai_ranking_snapshots` | Immutable versioned Ranking artifacts |
| Publication/health history | `github_ai_analysis_manifests` and `github_ai_ingestion_runs` | Published, Shadow, failed, running, Coverage, and operational state |

No new Ranking or trend table is required for the first read model.

### 10.2 Trend semantics

- Repository Metrics trend is ordered by `observation_date`, then `observed_at`.
- Growth is not recomputed in the browser.
- Canonical historical scores and ranks are read from immutable Published Snapshot payloads, not recalculated from current Repository or Metrics rows.
- A Shadow Snapshot may support internal diagnostics but is excluded from canonical Dashboard history.
- Running, failed, blocked, and eligible-but-not-published records are excluded from canonical Ranking history.
- Last Known Good uses the frozen H-4 selection order.
- Missing dates remain missing/unknown; the read layer must not insert zero-valued points.

### 10.3 Daily Metrics limitation

The frozen Metrics table stores one row per Repository per UTC day and permits idempotent same-day upsert. It is therefore a daily latest-observation series, not immutable intraday event history.

If a same-day Metrics row changes after a Snapshot is published:

- the Snapshot payload remains the authoritative reproduction source for that published Ranking;
- the Metrics table represents the latest daily counter observation;
- the Dashboard DTO must label the provenance of each series;
- the system must not claim that current Metrics rows reconstruct every older Snapshot input.

This is an accepted frozen-schema limitation.

### 10.4 Read adapters

Proposed read-only server boundaries:

- `GithubMetricsHistoryReader`: loads Owner-scoped Repository identity, `first_seen_at`, and bounded Metrics history by GitHub Repository ID.
- `GithubPublicationHistoryReader`: loads bounded scalar Published Manifest summaries before loading selected Snapshot payloads.
- `GithubDashboardReadRepository`: composes only approved Owner-scoped reads and returns allowlisted records.

These are new read contracts. They must not modify the frozen H-3/H-4 APIs or expose generic table access.

### 10.5 Future projection threshold

A normalized trend projection table is not recommended until measurements prove that bounded Snapshot reads are inadequate. If a later projection is required, it must be:

- rebuildable from immutable Published Snapshots;
- explicitly non-authoritative;
- Owner-scoped;
- versioned by projection contract;
- written only after publication confirmation;
- unable to replace or mutate Snapshot/Manifest history.

Such a projection would require a separate Schema and Migration authorization and is outside this Proposed architecture's implementation authority.

## 11. Dashboard Data Contract

### 11.1 Read principles

The future Dashboard reads a server-generated DTO. It does not read database tables directly and does not receive raw Snapshot JSONB.

Canonical Dashboard content must start from:

```text
getLatestPublishedGithubAiSnapshot()
↓
validate Published + complete + eligible
↓
map immutable Snapshot to bounded DTO
```

The latest Ingestion Run and latest Analysis Manifest are health signals only. They do not replace Last Known Good content.

### 11.2 Proposed versioned DTO

The proposed initial contract identifier is `github-ai-dashboard-v1`.

```text
GithubAiDashboardData
  contractVersion
  servedAt
  canonicalPublication
    manifestId
    snapshotId
    snapshotDigest
    inputDigest
    analysisAt
    analysisDate
    publishedAt
    coverageStatus = complete
    publicationStatus = eligible
    semanticContractVersion
    registryVersion
    taxonomyVersion
    classifierVersion
    algorithmVersion
    rankingVersion
    snapshotVersion
    manifestVersion
  freshness
    status: fresh | stale | unavailable
    ageSeconds
    lastSuccessfulAnalysisAt
  sourceHealth
    latestIngestionRunStatus
    latestIngestionFinishedAt
    latestAnalysisLifecycleStatus
    recoveryRequired
    safeFailureCode
  categories[]
    category
    repositories[]
      repositoryId
      githubRepositoryId
      fullName
      htmlUrl
      description
      language
      topics
      stars
      forks
      openIssues
      githubPushedAt
      rank
      score
      rankingConfidence
      growthStatus
      starsPerDayDelta
      matchedSignals
  diagnostics
    candidateCount
    unclassifiedCount
    excludedCount
```

`servedAt` may use response time for freshness display. It must not be fed back into Ranking, Snapshot Digest, or publication state.

### 11.3 Trend DTO

A separate bounded Repository trend contract is preferred over embedding unlimited history in the Dashboard overview:

```text
GithubAiRepositoryTrendData
  contractVersion
  repositoryId
  window
  metricBasis = daily_latest_observation
  points[]
    observationDate
    observedAt
    stars
    forks
    openIssues
  publishedRankingHistory[]
    analysisDate
    category
    rank
    score
    snapshotDigest
```

Rules:

- Window and maximum points are server bounded.
- Missing dates are omitted or explicitly marked unknown, never synthesized as zero.
- Published Ranking history comes only from canonical Published Snapshots.
- Profile attribution is returned only from a persisted Source Artifact or immutable Snapshot that actually contains it.

### 11.4 Future API boundary

Potential Owner-only read routes are:

```text
GET /api/ai-intelligence/dashboard
GET /api/ai-intelligence/repositories/[repositoryId]/trend
GET /api/ai-intelligence/publications
GET /api/ai-intelligence/status
```

These routes are design placeholders, not authorized implementation.

Every route must:

- require authenticated Owner access;
- return `401` for anonymous and `403` for authenticated non-Owner access;
- be read-only;
- use server-side query services;
- apply bounded pagination/window limits;
- sanitize failure fields;
- never expose Owner ID, Service Role credentials, raw SQL errors, raw source payloads, or Scheduler secrets.

The existing AI Discovery routes and UI remain unchanged until a later separately authorized migration or UI milestone.

## 12. Idempotency, Recovery, and Observability

### 12.1 Idempotency identities

| Boundary | Identity |
| --- | --- |
| Daily trigger | Owner + canonical `scheduledFor` slot |
| Ingestion Run | Frozen Owner + `scheduled_for` |
| Source Artifact | Owner + Ingestion Run; verified by source artifact Digest |
| Repository | Frozen Owner + GitHub Repository ID |
| Metrics | Frozen Owner + Repository + observation date |
| Analysis Manifest | Frozen H identity derived from source Run and versions |
| Snapshot | Frozen Owner + input/snapshot Digest |

No boundary uses last-write-wins for conflicting immutable content.

### 12.2 Recovery matrix

| Failure point | Authoritative recovery source | Result |
| --- | --- | --- |
| Before claim | None | Safe retry |
| After claim, before Run | Claim readback | Resume or explicit claim recovery |
| During acquisition | B request statistics + Run state | Frozen Run failure/recovery semantics |
| After Source Artifact | Immutable artifact | Resume persistence without reacquisition |
| After Repository/Metrics persistence | Artifact + idempotent upsert | Resume Run finalization |
| After terminal Run, before H-5 | Artifact + terminal Run | Rebuild exact H-5 request |
| During H-4 transaction | Manifest authoritative readback | Existing H recovery contract |
| After Published result | Published Manifest + Snapshot | Idempotent success and Last Known Good |

No automatic Recovery worker is introduced by this architecture. Recovery invocation requires a separately authorized trusted server path.

### 12.3 Safe operational result

The Scheduler-facing result may include only:

- execution ID;
- safe Ingestion Run ID;
- safe Manifest ID when created;
- stable pipeline outcome;
- Coverage status;
- bounded counts;
- coherent Rate Limit metadata;
- stable error code;
- `recoveryRequired`.

It must not contain raw queries, tokens, credentials, upstream bodies, source artifact payloads, Snapshot payloads, or raw database errors.

## 13. Security Architecture

- All Source, Pipeline, Intelligence, Persistence, and Scheduler execution is server-only.
- GitHub Token remains runtime-only inside the frozen Client request path.
- Scheduler secret and Service Role credential never enter application DTOs, logs, artifacts, or errors.
- Owner ID is resolved inside trusted server/Persistence boundaries and is not accepted from browser or Scheduler request parameters.
- New table references must use Owner-consistent composite foreign keys where applicable.
- New tables must enable RLS; browser roles receive no write grants.
- Any new write RPC must revoke execution from `public`, `anon`, and `authenticated`, fix `search_path`, validate Owner scope, and grant only the minimum server role.
- The Daily Coordinator never directly constructs a Supabase client.
- Dashboard routes are read-only and Owner-only.
- GitHub metadata is untrusted and remains bounded before artifacts, errors, or DTOs.
- Stable IDs are safe recovery identifiers, not authorization credentials.

## 14. Frozen Boundary Compatibility

### 14.1 Boundaries that remain unchanged

Phase 2.2 must not modify:

- `github_ai_rankings`;
- `ai_discovery_snapshots`;
- Foundation and frozen Tags;
- GitHub Client Token Security contract;
- B-1 Search Profile Registry;
- B-2 Pagination contract;
- B-3 Repository Deduplication rule;
- B-4 Retry, Backoff, Rate Limit, and attempt-budget contract;
- B-5 Worker Pool contract;
- B-6 Failure, Coverage, and Run Statistics policy;
- Repository and Metrics write semantics;
- Ingestion Run lifecycle and Recovery contract;
- Taxonomy Registry;
- Classifier;
- Growth Calculator;
- Ranking Algorithm and Weight version;
- Snapshot Contract and Digest rules;
- Manifest Contract and publication eligibility;
- H-3 Base Repository contract;
- H-4 lifecycle, atomic transaction, Last Known Good, Recovery, and capacity limits;
- H-5 Integration contract;
- Owner Isolation, Browser Write Boundary, and Legacy Compatibility Boundary.

### 14.2 Reuse without thaw

Subject to an approved implementation Task, the following frozen public contracts may be called without changing them:

- GitHub Client and Fetch Service;
- Bounded Profile Acquisition, Merge, Request Controller, Worker Pool, and B-6 policy;
- Repository/Metrics Persistence Service;
- Ingestion Run Repository and Recovery Service;
- H-5 Intelligence Persistence Integration Service;
- H-4 Manifest Recovery and Last Known Good query.

### 14.3 Proposed additive extensions requiring separate authorization

| Proposed extension | Boundary impact | Implementation status |
| --- | --- | --- |
| Daily execution claim | New Schema, Migration, Types, Repository/RPC, RLS | P1 Schema/Migration/Types, Claim Control Plane, Scheduler Runtime, and Pipeline Execution Completed / Accepted |
| Durable Source Artifact | New Schema, Migration, Types, Persistence API, capacity validation, RLS | Completed / Accepted (`9ed48759e2b4cdd4dce6d3714259384dcc47a52a`) |
| Metrics/Publication history readers | New read-only Persistence interfaces; existing Schema reuse | Not authorized |
| Internal Scheduler route/config | API and Infrastructure boundary | Not authorized |
| Dashboard query routes | Owner-only read API boundary | Not authorized |

No proposed extension may be implemented by editing an old Migration or weakening an existing constraint. Each requires its own impact analysis, tests, Change Record, and rollback plan.

If Schema authorization is denied, production Scheduler and crash-recoverable handoff remain blocked. The permitted fallback is a bounded in-process integration experiment only; it must not be represented as production-ready automation.

## 15. Proposed Implementation Gates

The following breakdown is a planning recommendation, not authorization:

### Gate 2.2-A — Pipeline and Source Contract Freeze

- Freeze Source Envelope, execution outcome, Analysis Context mapping, and safe error semantics.
- No database or infrastructure changes.

### Gate 2.2-B — GitHub Source Adapter

- Compose frozen B-1 through B-6 contracts.
- No persistence, Scheduler, Ranking, API, or UI.

### Gate 2.2-C — Durable Scheduling and Source Handoff Design

- Capacity-test and authorize execution claim and Source Artifact persistence.
- Requires separate Schema/Migration/Types/RLS approval before implementation.
- Task 2.2.2 Scheduler Design Audit and Governance Resolution are Completed / Accepted.
- Task 2.2.2-P1 Claim Schema Design is Completed / Accepted.
- Task 2.2.2-P1 Migration Implementation is Completed / Accepted for `github_ai_daily_pipeline_claims` only.
- Task 2.2.2 Claim Control Plane Design is Completed / Accepted.
- Task 2.2.2 Claim Control Plane Implementation is Completed / Accepted. Its fixed Claim RPCs, Claim Repository, server-only execution boundary, `SECURITY DEFINER` enforcement, Fencing validation, Recovery transitions, and PostgreSQL concurrency/security tests remain the authorized Claim boundary.
- Scheduler Runtime Implementation, Pipeline Execution, Task 2.2.3 Source Artifact Persistence, Task 2.2.6 Category Projection, Task 2.2.7 Dashboard API, and Task 2.2.8 Dashboard UI are Completed / Accepted. Task 2.2.8 and Phase 2.2 AI Discovery Dashboard v1.0 are frozen under `ai-intelligence-dashboard-v1.0`. Cron, Worker, Queue, Pipeline Coordinator, automatic scheduling, and all other Gates remain unauthorized.

### Gate 2.2-D — Daily Pipeline Coordinator

- Connect claim, source artifact, existing Repository/Metrics persistence, terminal Run, Metrics history, and frozen H-5.
- Must not change frozen domain or lifecycle modules.

### Gate 2.2-E — Historical Read Model

- Add bounded Owner-scoped Metrics and publication-history readers.
- Reuse existing history; no trend projection table initially.

### Gate 2.2-F — Dashboard Data Contract and Read API

- Freeze DTOs before implementing Owner-only read routes.
- No UI and no browser write path.

### Gate 2.2-G — Scheduler and Production Validation

- Add internal authenticated trigger only after correctness, idempotency, recovery, and capacity Gates pass.
- Validate duplicate delivery, overlap, Rate Limits, database outage, Last Known Good, and rollback in non-production environments first.

Each Gate requires an independent Implementation Plan, Commit, Change Record, audit, and human acceptance.

## 16. Risks and Required Decisions

### 16.1 Release-blocking design risks

1. **No distributed execution claim:** duplicate scheduled processes can consume separate GitHub request budgets and race on live results.
2. **No durable source handoff:** a crash between terminal ingestion and H-5 cannot reconstruct exact Profile attribution from existing tables.
3. **Observation-date drift:** a job crossing a UTC date can produce missing-current Growth unless one observation timestamp and slot-date guard are enforced.
4. **Nested retry amplification:** Scheduler retries must not reset or bypass frozen HTTP attempt and wait budgets.
5. **History provenance confusion:** daily Metrics latest values and immutable Published Snapshot inputs are related but not interchangeable histories.

Automated production scheduling should not be authorized until risks 1 and 2 have approved durable boundaries or an equivalent audited solution.

### 16.2 Capacity and performance risks

- Daily immutable Snapshot payloads can accumulate substantial storage over time; retention cannot delete Published audit history without a separate policy.
- Reading full Snapshot JSONB for every historical date is unsuitable for unbounded Dashboard queries.
- Source Artifact payload size requires measured Top-N and maximum-profile capacity validation.
- Dashboard endpoints need bounded window, category, repository, and point limits.
- A future projection may be required, but premature dual-write would create a second source of truth.

### 16.3 Operational risks

- GitHub page-number search remains vulnerable to live result movement.
- A Primary or Secondary Rate Limit can yield Partial or Failed runs under the frozen policy.
- Same-day different-Digest canonical publication remains rejected; no hidden supersession is permitted.
- Explicit Recovery remains a trusted manual/server operation until a separate Recovery automation milestone is authorized.
- Last Known Good can legitimately be empty before the first successful canonical publication.

## 17. Architecture Decision Summary

1. The GitHub Source Adapter composes frozen B contracts and never accesses the database.
2. The Daily Pipeline Coordinator orchestrates but never duplicates algorithms, SQL, lifecycle, or LKG logic.
3. Complete acquisition may enter H-5 Publish flow; Partial acquisition is Shadow-only; Failed acquisition stops.
4. H-5 remains the only Intelligence-to-Snapshot/Manifest integration boundary.
5. `github_ai_ranking_snapshots` plus Published Manifests are canonical Ranking history.
6. `github_ai_repository_metrics` is the initial daily Repository trend source, with explicit latest-per-day semantics.
7. `github_ai_rankings` and `ai_discovery_snapshots` remain untouched.
8. Dashboard content is selected from Last Known Good and mapped to a bounded Owner-only DTO.
9. Durable execution claims and exact Source Artifacts are required before production Scheduler authorization.
10. Any Schema, Migration, RPC, Persistence, API, Scheduler, or UI work requires a later explicit Task authorization.

## 18. Authorization State

This document has status:

```text
Proposed / Not Authorized for Implementation
```

It creates no implementation authority.

Architecture Review is complete. Task 2.2.1 GitHub Source Adapter, Task 2.2.2 Scheduler Design Audit, Governance Resolution, Task 2.2.2-P1 Claim Schema Design and Migration Implementation, Task 2.2.2 Claim Control Plane, and Task 2.2.2 Scheduler Runtime are Completed / Accepted.

Task 2.2.2 Claim Control Plane Implementation is Completed / Accepted at implementation Commit `a613be232cf00d43707f5f3e228e986ba6d2b99a`, Change Record Commit `ed7f86190845905cf78bf04460b88f40edd1e334`, and Acceptance Commit `d692520b0bf0fb5ee55a39a12cafc2a66f503ead`. It retains `github_ai_daily_pipeline_claims` as the sole Claim source and does not grant unrestricted table writes.

Scheduler Runtime Implementation is Completed / Accepted at implementation Commit `5bb05f579646c9a2e02ffaa6ed83b4a20244fbe0` and Change Record Commit `c409266ee24f3273735ca269645ca4661bec98e9`.

Pipeline Execution is Completed / Accepted at implementation Commit `2c714b8abb6aa3799103a6a49fb8de4a37c29b1a` and Change Record Commit `8ff62bc46bf0048c779bc92b2cf74ba0bfce59f1`.

Task 2.2.3 Source Artifact Persistence is Completed / Accepted at implementation Commit `9ed48759e2b4cdd4dce6d3714259384dcc47a52a` and original Change Record Commit `ef02f838551546337f4ffef79d3eb1cbd9737132`.

Task 2.2.4 Dashboard API Design / Implementation Planning is Completed / Accepted as a design-only Gate. Task 2.2.7 Dashboard API Implementation has since completed and been accepted.

The completed design is recorded in `docs/AI_INTELLIGENCE_TASK_2_2_4_DASHBOARD_API_DESIGN.md`. Task 2.2.8 Dashboard UI Implementation completed and was accepted at implementation Commit `edd96e95fdda407cc2137bf34ee44f040df61ba5` and original Change Record Commit `262ebe6abfeb236c8b105b3f5988cadea5480927`. Task 2.2.8 and Phase 2.2 AI Discovery Dashboard v1.0 are formally frozen under `ai-intelligence-dashboard-v1.0`. No next Gate is authorized. Cron, Queue, Worker, Pipeline Coordinator, automatic scheduling, and modification of any frozen H-0 through H-5 or B-1 through B-6 contract remain unauthorized.

Task 2.2.5 Category Projection / Taxonomy Design is complete at design level and recorded in `docs/AI_INTELLIGENCE_TASK_2_2_5_CATEGORY_PROJECTION_TAXONOMY_DESIGN.md`. It defines an append-only presentation taxonomy and a deterministic, non-authoritative Projection over persisted Published Snapshot scores and immutable Source Artifact evidence. It does not authorize implementation or any change to the frozen canonical Taxonomy, Classifier, Ranking, Snapshot, Manifest, Schema, RPC, or Persistence boundary.

All other Phase 2.2 Gates remain unauthorized until their scope, Frozen Boundary impact, database/API/security impact, tests, and rollback method are separately approved.
