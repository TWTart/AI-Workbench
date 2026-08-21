# Personal Intelligence Engine Phase 3 Architecture v1

Status: **Proposed / Planning Only / Not Authorized for Implementation**

Date: 2026-08-21

Governing Rules: `docs/PERSONAL_INTELLIGENCE_ENGINE_DEVELOPMENT_RULES.md`

## 1. Mission and planning boundary

Personal Intelligence Engine is the intelligence foundation of one personal AI Workbench. Its purpose is to help one user discover changes, compare opportunities, and make better-informed decisions across:

- AI Intelligence;
- Finance Intelligence;
- Creator Intelligence.

It is not an enterprise data platform, commercial SaaS, connector marketplace, compliance product, or distributed analytics system.

This document defines a logical architecture and recommended delivery order. It does not authorize code, Schema, Migration, Database Types, RPC, Persistence API, Scheduler, API, UI, source access, or production-data changes.

## 2. Architecture decision

### 2.1 Decision

Phase 3 uses:

> **one small shared engine + independent domain modules**

The shared engine owns only structural rules that are genuinely common. Each domain owns source legality, domain vocabulary, Metric meaning, eligibility, scoring policy, and presentation language.

```text
                         Personal Intelligence Engine
                                      |
          ---------------------------------------------------------
          |                         |                             |
  AI Intelligence          Finance Intelligence          Creator Intelligence
          |                         |                             |
   GitHub / future HF       Market / financial / news     Authorized platforms
```

### 2.2 Search-first decision

The repository already contains bounded source acquisition, deterministic normalization, historical Metrics, missing-data semantics, explainable Ranking, immutable Snapshot publication, Last Known Good reads, server-side scheduling boundaries, and a read-only Dashboard.

Phase 3 therefore uses **Extend + Compose + Small Build**:

- **Extend** accepted existing modules through their frozen public boundaries;
- **Compose** server-only TypeScript services with existing PostgreSQL/Supabase capabilities;
- **Build** only a small logical core and domain policies after a concrete use case proves the need;
- **Adopt no new platform or runtime dependency** in Architecture v1.

Reference patterns considered:

| Reference | Principle retained | Why the runtime is not adopted |
| --- | --- | --- |
| OpenTelemetry Semantic Conventions | Namespaced Metric keys, explicit type and unit | Only conventions are needed |
| Backstage | Stable Entity envelope and provider separation | Developer portal and catalog are far beyond personal scope |
| Meltano | Adapter isolation and bounded source state | A separate ELT platform duplicates the existing pipeline |
| Cube | Declared measures, dimensions, and time semantics | A semantic server and cache control plane are unnecessary |
| OpenBB | Provider-to-standard-model pattern for Finance | Python/AGPL stack and Finance-only scope do not fit the current foundation |
| TimescaleDB | Time-window and aggregation concepts | A database extension is premature at personal scale |

## 3. Architecture overview

```text
Source-specific Adapter
        ↓
Normalized Entity + Metric Observations
        ↓
Metric Validation / Derived Metric Calculation
        ↓
Versioned Domain Scoring Policy
        ↓
Shared Deterministic Ranking Executor
        ↓
Immutable Analysis Snapshot
        ↓
Historical Trend Calculation
        ↓
Owner-only Read Model / Dashboard
```

The pipeline is a reusable shape, not a universal framework. A domain may omit a step only when its approved user scenario proves that the step has no useful meaning.

### 3.1 Shared engine responsibilities

- stable logical identities and analysis context;
- normalized Metric envelope and missing-data rules;
- deterministic Score and Ranking execution primitives;
- Snapshot identity, digest, and coverage semantics;
- bounded time-window comparison and Trend status;
- safe server-only errors and read-model boundaries.

### 3.2 Domain module responsibilities

- approved source Adapters and source terms of use;
- Entity types and source identity mapping;
- Metric catalog, units, freshness, and quality rules;
- derived Metric calculations;
- Ranking objectives, weights, eligibility, and tie-break policies;
- domain-specific explanation and Dashboard vocabulary.

### 3.3 Explicit non-goals

Phase 3 Architecture v1 does not create:

- one universal physical database Schema;
- a dynamic connector marketplace;
- an arbitrary formula language or executable JSON configuration;
- a generalized lineage graph, schema registry, audit platform, or data catalog;
- multi-tenant accounts, enterprise RBAC, or organization administration;
- an event bus, data lake, distributed queue, cluster, service mesh, or big-data engine;
- a second ingestion, Ranking, Snapshot, or Dashboard engine.

## 4. Core data model

These are logical contracts. Physical tables and migrations require a later, evidence-based persistence gap analysis and explicit authorization.

### 4.1 Entity

An Entity is the stable item being observed: an AI project, repository, model, company, security, creator account, channel, or piece of content.

| Field | Meaning |
| --- | --- |
| `entityId` | Engine-stable identity; never derived from display name alone |
| `domain` | `ai`, `finance`, or `creator` |
| `entityType` | Domain-controlled type such as `repository`, `model`, `security`, `company`, `creator`, `channel`, or `content` |
| `sourceIdentifier` | Adapter/source identity |
| `externalId` | Stable source ID; owner/name, ticker label, or username is not sufficient when a stronger source ID exists |
| `canonicalName` | Current display name |
| `canonicalUrl` | Allowlisted source URL when applicable |
| `status` | `active`, `inactive`, or `unknown`; domain rules define transitions |
| `firstSeenAt` | First valid observation time |
| `lastSeenAt` | Latest valid observation time |
| `metadata` | Bounded domain-specific display metadata, never credentials or unbounded raw payloads |

Identity rule:

```text
domain + entityType + sourceIdentifier + externalId
```

must resolve deterministically to one Entity. Cross-source entity reconciliation is not automatic; it requires a separately reviewed domain mapping because false merges are worse than duplicates.

### 4.2 Metric

A Metric is one timestamped observation or derived measurement about an Entity.

| Field | Meaning |
| --- | --- |
| `entityId` | Referenced Entity |
| `metricKey` | Namespaced stable key, for example `github.stars`, `market.close_price`, `youtube.view_count` |
| `value` | Finite numeric value when available |
| `unit` | Explicit unit such as `count`, `percent`, `currency:CNY`, or `ratio` |
| `observedAt` | Source observation time in normalized UTC |
| `effectiveDate` | Domain reporting/trading/calendar date when relevant |
| `status` | `observed`, `derived`, or `unknown` |
| `sourceRef` | Adapter/source evidence reference |
| `calculationVersion` | Required only for derived Metrics whose formula affects reproducibility |
| `qualityFlags` | Bounded flags for stale, partial, adjusted, restated, or conflicting data |

Rules:

- missing is `unknown`, never `0`;
- the Metric key, unit, and time basis must be declared together;
- counters, prices, rates, and ratios are not interchangeable;
- domain modules own their Metric catalog; the shared engine owns envelope validation.

### 4.3 Snapshot

A Snapshot is an immutable, deterministic view of one analysis run.

| Field | Meaning |
| --- | --- |
| `snapshotId` | Stored identity when persistence exists |
| `snapshotVersion` | Snapshot contract identity |
| `domain` | Domain being analyzed |
| `analysisAt` / `analysisDate` | One shared UTC context for the full run |
| `coverageStatus` | `complete` or `partial`; incomplete input cannot be represented as complete |
| `inputDigest` | Digest of canonical inputs and relevant policy identities |
| `snapshotDigest` | Digest of the immutable Snapshot result |
| `sourceRefs` | Bounded references to actual source evidence |
| `policyVersions` | Versions required to reproduce derived Metrics, Scores, and Ranking |
| `entityCount` | Count of included Entities |
| `results` | Bounded immutable Score/Ranking output or references |

One run uses one Analysis Context. Process wall-clock time, network completion order, and random values must not affect canonical results.

### 4.4 Score

A Score is an explainable calculation for one Entity and one objective.

| Field | Meaning |
| --- | --- |
| `scoreId` | Stable result identity within a Snapshot |
| `snapshotId` / `snapshotDigest` | Owning immutable analysis |
| `entityId` | Scored Entity |
| `objective` | Namespaced purpose such as `ai.momentum`, `finance.quality_value`, or `creator.breakout` |
| `value` | Deterministic bounded score |
| `components` | Metric inputs, transformations, normalized values, weights, and contributions |
| `confidence` | Evidence availability and quality, not model bravado |
| `status` | `available`, `insufficient_data`, or `excluded` |
| `policyVersion` | Immutable scoring-policy identity |

### 4.5 Ranking

A Ranking is a deterministic ordering of eligible Scores for one objective and optional segment.

| Field | Meaning |
| --- | --- |
| `rankingId` | Identity within the Snapshot |
| `snapshotId` / `snapshotDigest` | Owning immutable analysis |
| `objective` | Ranking purpose |
| `segment` | Optional category, sector, market, platform, or niche |
| `entityId` | Ranked Entity |
| `scoreValue` | Value taken from the referenced Score, not recalculated by the read layer |
| `rank` | One-based deterministic position |
| `tieBreakValues` | Declared values used when Scores are equal |
| `policyVersion` | Ranking-policy identity |

### 4.6 Trend

A Trend compares comparable observations over an explicit window.

| Field | Meaning |
| --- | --- |
| `entityId` | Entity being compared |
| `metricKey` or `objective` | Metric, Score, or Ranking dimension |
| `window` | Declared comparison such as `day_over_day`, `week_over_week`, or a bounded long-term window |
| `currentAt` / `baselineAt` | Actual comparable observation times |
| `currentValue` / `baselineValue` | Comparable values when available |
| `delta` / `rate` | Deterministic change; null when unavailable |
| `direction` | `up`, `flat`, `down`, or `unknown` |
| `status` | `available`, `missing_current`, `missing_baseline`, `not_comparable`, `partial_coverage`, or `counter_reset` |
| `calculationVersion` | Required when derivation semantics can change |

### 4.7 Relationships

```text
Entity 1 ─── N Metric Observations
Entity N ─── N Snapshots through the candidate/result set
Snapshot 1 ─ N Scores
Snapshot 1 ─ N Rankings
Score 1 ─── 0..1 Ranking position per objective/segment
Metric/Snapshot history ─── derives ─── Trend
Source Adapter result ─── proves ─── Entity and Metric provenance
```

### 4.8 Cross-domain reuse boundary

Shared across domains:

- identity envelope;
- Analysis Context and normalized UTC time;
- Metric envelope, units, availability, and quality flags;
- missing/partial semantics;
- deterministic ordering, canonical input, and digest principles;
- Score explanation shape;
- Ranking/tie-break invariants;
- Snapshot and Trend structural semantics;
- server-only credentials and Owner-only reads.

Domain-specific:

- source IDs and usage rules;
- Entity metadata;
- Metric catalog and freshness expectations;
- eligibility and comparison cohorts;
- calculations, weights, and tie-break choices;
- Dashboard terminology and decision disclaimers.

## 5. Data Adapter layer

### 5.1 Adapter boundary

Business modules must not call a source SDK or HTTP API directly.

```text
Source API / authorized feed
        ↓
Source Adapter
  - authentication
  - source rate limits
  - paging/checkpoints
  - source validation
  - coverage and freshness
        ↓
Normalized Acquisition Batch
  - source identity/version
  - analysis context
  - Entity candidates
  - Metric observations
  - provenance references
  - coverage / safe statistics
```

Each Adapter must declare:

- source and adapter identity;
- supported Entity types;
- authentication boundary;
- maximum request/result/wait budgets;
- freshness and time-zone semantics;
- partial, missing, rate-limit, and error behavior;
- normalized outputs and bounded provenance;
- source licensing/terms and retention constraints.

No Adapter may return credentials, authorization headers, raw sensitive error bodies, or unbounded source payloads.

### 5.2 Domain adapters

| Domain | Initial/reusable source | Later candidates | Planning rule |
| --- | --- | --- | --- |
| AI | Existing GitHub Source Adapter | Hugging Face | Reuse frozen GitHub boundaries; Hugging Face requires its own source review |
| Finance | Existing exchange-rate provider is a small reference only | prices, financial statements, disclosures, news | Select one lawful provider and one decision use case before building |
| Creator | None | Bilibili, Xiaohongshu, Douyin, YouTube, X | Start with one authorized platform; do not design five speculative connectors |

Adapters normalize structure, not business meaning. For example, a GitHub Star, market price, and video Like are all Metrics but retain different keys, units, freshness, and interpretation.

## 6. Common Ranking Engine

### 6.1 Boundary

The shared Ranking Engine executes an allowlisted, versioned, typed policy. It does not understand GitHub, stocks, or videos directly.

A policy contains:

| Field | Purpose |
| --- | --- |
| `rankingPolicyId` / `policyVersion` | Immutable objective identity |
| `domain` / `objective` | Intended decision use |
| `eligibilityRules` | Minimum valid evidence and exclusions |
| `signals` | Namespaced Metric or Trend inputs |
| `transformId` | Allowlisted server-side transform, never arbitrary code |
| `normalization` | Declared cohort/window normalization |
| `weight` | Fixed, validated weight |
| `missingPolicy` | Exclude, renormalize, or mark insufficient; never silently use zero |
| `tieBreak` | Stable ordered rules |
| `segmentBy` | Optional category/sector/platform/niche |
| `topK` | Bounded result size |

The configuration is reviewed code/data with tests. It is not a browser-editable formula, runtime expression language, `eval`, SQL fragment, or generic rules engine.

### 6.2 Domain policies

- **AI:** Stars growth, Fork growth, activity freshness, community evidence, and classification confidence.
- **Finance:** price/relative momentum, valuation, business quality, liquidity/flow, sector context, and freshness. Every output is decision support, not financial advice.
- **Creator:** view growth, engagement rate, follower growth, publishing consistency, and niche momentum, subject to platform data quality.

Each policy uses only comparable inputs in its declared cohort. Different domains do not share weights merely because the executor is shared.

### 6.3 Determinism and publication

- identical canonical input and policy versions produce identical Scores and Ranking;
- all candidates use one Analysis Context;
- tie-breaks never depend on network or Promise completion order;
- partial evidence lowers confidence or blocks canonical publication according to the domain policy;
- the Dashboard reads published Scores and Ranking; it never recalculates them.

## 7. Snapshot and Trend system

### 7.1 History strategy

Architecture v1 starts with append-only observations and immutable published Snapshots using normal PostgreSQL indexes and bounded reads. It does not require TimescaleDB, streaming, continuous aggregation, or a data warehouse.

```text
Metric observations over time
        +
Immutable published Snapshots
        ↓
Bounded Trend calculation
        ↓
Daily / weekly / long-term read model
```

### 7.2 Comparison rules

- **Yesterday vs today:** latest valid observations on two comparable UTC/domain dates.
- **This week vs last week:** explicitly declared calendar or trading-week aggregation; no mixed definitions.
- **Long-term:** bounded windows such as 30/90/365 days with the actual baseline date exposed.
- missing dates stay missing; an earlier valid baseline may be used only when the window contract permits it;
- split-adjusted Finance data, deleted Creator content, or reset counters require domain-specific quality/status flags;
- partial source coverage cannot be published as a complete market/ecosystem view.

### 7.3 Personal outputs

Trend results should answer concrete questions:

- which AI projects accelerated or lost momentum;
- which companies/sectors changed enough to deserve review;
- which creators, formats, or niches are breaking out;
- why an item moved in Ranking and whether the evidence is complete.

## 8. Existing capability inheritance

### 8.1 Retained foundations

Task 2.3-A Semantic Bundle v2 remains frozen and may be reused for persisted, reproducible analysis bundles where multiple version identities truly affect the result.

Retained value:

- explicit version identity at a publication boundary;
- canonical field ordering and serialization;
- deterministic SHA-256 digest;
- fail-closed validation for unknown persisted contract versions;
- historical v1 bytes and digests remain unchanged.

Task 2.3-B Registry Attribution v2 remains frozen and may be reused for real source provenance where discovery attribution materially supports reproduction or debugging.

Retained value:

- source Registry and profile provenance;
- deterministic Attribution ordering and digest binding;
- real recorded evidence rather than reconstructed history;
- v1 compatibility without invented Attribution.

These capabilities are foundations, not mandatory ceremony for every helper. New domains use versioning or detailed provenance only where persisted history, decision accuracy, or reproducibility requires it.

### 8.2 Reuse of frozen AI capabilities

The AI domain should reuse the accepted GitHub Source Adapter, normalization, Metrics, Growth, Ranking, Snapshot/Manifest, persistence, Last Known Good, read API, and Dashboard boundaries. Phase 3 must not copy them into a second generic implementation.

Generalization rule:

1. define the logical shared contract;
2. adapt the existing AI implementation without changing its frozen behavior;
3. prove the same need in a second real domain;
4. only then consider shared physical persistence.

### 8.3 Permanently excluded direction

Unless the project mission changes through explicit human authorization, the following do not enter Personal Intelligence Engine:

- enterprise data lineage/catalog products;
- generalized audit/compliance subsystems;
- multi-tenant product architecture and enterprise permission trees;
- schema-registry or compatibility machinery for internal helpers;
- arbitrary dynamic workflow/rules builders;
- data lake, warehouse, service mesh, cluster, or distributed compute platform;
- speculative adapters for sources without an approved personal workflow;
- rebuilding frozen modules solely to make the architecture look uniform.

## 9. AI Workbench module boundaries

```text
AI Workbench
└── Personal Intelligence Engine
    ├── Shared Logical Core
    │   ├── Analysis Context
    │   ├── Entity / Metric contracts
    │   ├── Ranking execution primitives
    │   ├── Snapshot / Trend semantics
    │   └── safe read-model boundary
    ├── AI Center
    │   ├── GitHub Adapter and frozen AI pipeline
    │   └── AI project discovery, momentum, Ranking, Dashboard
    ├── Finance Center
    │   ├── approved market/financial/news Adapters
    │   └── investment evidence, comparison, sector/company trends
    └── Creator Center
        ├── approved platform Adapters
        └── creator/content/niche trends and opportunity views
```

Shared capabilities:

- server-only Adapter shape;
- Analysis Context;
- Entity/Metric/Snapshot/Score/Ranking/Trend logical contracts;
- deterministic calculation primitives;
- history and missing-data rules;
- Owner-only read boundary and credential sanitization.

Independent capabilities:

- source authentication and usage terms;
- domain Entity types and Metric catalog;
- freshness calendars and comparison cohorts;
- domain policies and explanations;
- Center-specific API DTOs and UI workflows.

Centers depend on the Engine contract. The Engine must not import Center UI components or source-specific SDKs.

## 10. Recommended Phase 3 delivery order

Every Phase must end with a usable personal outcome, proportional tests, a focused audit, and a Freeze before adjacent expansion.

### Phase 3-A — Minimum shared engine

Goal: prove the smallest shared logical core against the existing AI vertical.

Planning breakdown:

1. freeze logical Entity, Metric, Analysis Context, Score, Ranking, Snapshot, and Trend contracts;
2. define a typed Adapter result and Metric catalog boundary;
3. extract only the reusable Ranking execution primitives required by a real AI policy, without changing Ranking v1;
4. implement bounded day/week/long-term Trend semantics using existing AI Metrics/Snapshots;
5. expose one read-only daily personal brief showing what changed and why.

User value: a concise, reproducible AI change/opportunity view.

Schema rule: start contract-first. Any persistence change requires a separate gap analysis and authorization; no universal Schema is implied.

### Phase 3-B — AI Intelligence completion

Goal: make the AI domain genuinely useful before adding breadth.

Planning candidates:

- connect the shared logical contracts to the frozen GitHub path through adapters;
- add AI momentum and change explanations;
- improve daily/weekly historical views and opportunity summaries;
- consider one Hugging Face Adapter only after source/rate-limit/licensing review;
- preserve the existing AI Dashboard until the new read path reaches functional parity.

User value: daily understanding of what changed in AI and which projects deserve attention.

### Phase 3-C — Finance, then Creator

Goal: prove cross-domain reuse through real personal decisions, one source and workflow at a time.

Recommended order:

1. **Phase 3-C1 Finance pilot:** one lawful market/financial provider, one watchlist, and one explainable comparison or trend workflow;
2. **Phase 3-C2 Creator pilot:** one authorized platform and one niche/creator breakout workflow;
3. generalize persistence or read models only after both pilots expose the same repeated need.

User value: evidence for a personal investment review and a personal content-planning decision.

Finance and Creator should not be implemented in parallel. Data licensing, calendars, missing data, and source reliability differ materially.

## 11. Risks and controls

| Risk | Control |
| --- | --- |
| Premature universal Schema erases domain meaning | Share TypeScript/logical contracts first; authorize persistence only after two real domains prove reuse |
| Configurable Ranking becomes a programming language | Allowlisted transforms, typed policies, immutable policy identity, no runtime expressions |
| Cross-domain Metric ambiguity | Namespaced keys, explicit units, windows, source, and quality status |
| Snapshot inconsistency | One Analysis Context and canonical input per run; deterministic ordering and digests |
| Partial data presented as certainty | Preserve `partial`/`unknown`; block complete publication when policy requires completeness |
| Time-series overengineering | Native bounded PostgreSQL reads first; measure before adding projections/extensions |
| Finance decisions overstate certainty | Expose source time, adjustments, missing data, confidence, and non-advice limitation |
| Creator source access violates platform rules | Separate Adapter approval with terms, rate limits, and retention review |
| Frozen AI behavior drifts during generalization | Adapter/wrapper integration only; parity and regression tests before any cutover |
| Governance grows faster than user value | Version only persisted/reproducible facts; Freeze small usable releases |

## 12. Frozen boundary and authorization status

The following remain unchanged:

- all Foundation, Ingestion, H-0 through H-5, B-1 through B-6, Scheduler, Pipeline, Source Artifact, Dashboard, and release boundaries already frozen;
- Task 2.3-A Semantic Bundle v2;
- Task 2.3-B Registry Attribution v2;
- existing Classifier v1, Growth, Ranking Algorithm v1, Snapshot Contract v1, and Manifest Contract v1;
- `github_ai_rankings`, `ai_discovery_snapshots`, current Schema, Database Types, Migration, RPC, and Persistence APIs;
- Owner Isolation, Service Role, Browser Write, and Legacy Compatibility boundaries;
- existing release Tags and Production Supabase.

Phase 3-A, Phase 3-B, and Phase 3-C are proposed planning units only. No implementation Gate, source integration, database change, Scheduler, API, UI, or production operation is authorized.

## 13. Architecture acceptance questions

Human review should confirm:

1. Is the shared core intentionally logical and small rather than a universal physical model?
2. Does Phase 3-A deliver a useful AI trend brief before Finance or Creator expansion?
3. Is Finance approved before Creator as the first cross-domain proof?
4. Are Ranking policies constrained enough to remain deterministic and testable?
5. Are 2.3-A/B retained as optional, high-value foundations rather than mandatory enterprise governance?
6. Are enterprise platform, multi-tenant, distributed, and speculative source directions explicitly excluded?

Until these questions receive human acceptance, status remains:

> **Planning Only / Not Authorized for Implementation**
