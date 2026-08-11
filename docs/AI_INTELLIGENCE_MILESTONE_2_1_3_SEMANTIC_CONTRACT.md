# AI Intelligence Milestone 2.1.3 Semantic Contract

Status: Frozen for Milestone 2.1.3 implementation

Contract Version: `github-ai-intelligence-semantics-v1`

Task: 2.1.3-A — Intelligence Semantic Contract Freeze

Date: 2026-08-11

## 1. Purpose

This document freezes the semantics that later Milestone 2.1.3 Sub Tasks must implement for the Repository Intelligence Layer.

It defines meaning, invariants, formulas, versioning, publication eligibility, and fixture expectations. It does not implement a Taxonomy Registry, classifier, Growth calculator, Ranking engine, database object, RPC, Persistence API, Snapshot publisher, Scheduler, API, or UI.

The following frozen baselines remain unchanged:

- Foundation Tag: `ai-intelligence-foundation-v2.1.1`
- Ingestion Engine Tag: `ai-intelligence-ingestion-engine-v2.1.2`
- Task 2.1.2-B Freeze Target: `bb502aca1736cfcd5d5a0bf9f07d878e5087f0dc`

Later implementation may consume the frozen B-1 through B-6 contracts but must not edit them.

## 2. Version Domains

Milestone 2.1.3 uses separate append-only version domains:

| Domain | Initial reserved version | Meaning |
| --- | --- | --- |
| Semantic Contract | `github-ai-intelligence-semantics-v1` | Cross-layer meaning and invariants in this document |
| Search Profile Registry | `github-ai-search-profiles-v1` | How GitHub repositories are discovered; frozen by Task 2.1.2-B |
| Taxonomy | `github-ai-taxonomy-v1` | How repositories are classified |
| Ranking Algorithm | `github-ai-ranking-v1` | How Growth, normalization, weights, scores, and ranks are calculated |
| Score Breakdown Schema | `github-ai-score-breakdown-v1` | Shape and meaning of explainability data |

Rules:

1. Published versions are immutable and append-only.
2. A version identifier cannot be reused for different semantics.
3. Any change that can alter output for the same canonical input requires a new version in the affected domain.
4. Code refactoring that provably preserves canonical output does not require a semantic version change.
5. A Manifest and Snapshot must record every version needed to reproduce their output.
6. Search Profile and Taxonomy versions remain independent. A discovery Profile is not a Category.

The reserved Taxonomy and Ranking version identifiers do not create their registries or implementations in Task 2.1.3-A.

## 3. Canonical Analysis Input

### 3.1 Source eligibility

A canonical publishable analysis input must originate from one frozen Ingestion Run that is:

- terminal with `status = succeeded`;
- finalized with a valid `finished_at`;
- classified by the frozen B-6 policy as complete coverage;
- associated with a known Search Profile Registry version;
- represented by the exact deterministic Repository ID merge result for that run.

A `partial` source may be analyzed only in Shadow mode. A `failed` or non-terminal source is not analyzable.

### 3.2 Candidate universe

The candidate universe is the exact unique GitHub Repository ID set accepted by the complete source run after B-3 deterministic merge. It is not:

- every historical repository currently present in the database;
- a new GitHub query performed by the intelligence layer;
- a browser-provided list;
- a list reconstructed from `owner/name`.

Each candidate carries:

- normalized Repository metadata;
- current Metrics from the source run;
- GitHub Repository ID;
- matched Profile attribution from the source run;
- Search Profile Registry version;
- deterministic source position metadata already defined by B-3.

If an asynchronous database-only input cannot reconstruct required Profile attribution or the exact candidate universe, it is not canonical under this contract and may run only as a labeled Shadow analysis until a separately authorized input boundary solves the gap.

### 3.3 Analysis time

- `analysisAt` is the normalized UTC `scheduled_for` timestamp of the source Ingestion Run.
- `analysisDate` is the UTC calendar date derived from `analysisAt` in `YYYY-MM-DD` format.
- Ranking and activity calculations must not use the process wall clock.
- All results in one Snapshot use the same `analysisAt` and `analysisDate`.

## 4. Analysis Manifest Semantics

The Analysis Manifest is a future Repository Intelligence lifecycle record. It is distinct from and does not modify the frozen Ingestion Run.

### 4.1 Modes and statuses

Manifest mode:

- `publish`: requests a canonical Snapshot and is permitted only for complete source coverage.
- `shadow`: calculates auditable results without changing canonical published data.

Manifest status:

- `running`
- `shadow_complete`
- `published`
- `failed`

### 4.2 Lifecycle invariants

| Status | Terminal | `finishedAt` | `publishedAt` | Canonical visibility |
| --- | --- | --- | --- | --- |
| `running` | No | null | null | Never |
| `shadow_complete` | Yes | Required | null | Never |
| `published` | Yes | Required | Required | Yes |
| `failed` | Yes | Required | null | Never |

Additional rules:

1. A Manifest starts as `running`.
2. A terminal Manifest never returns to `running`.
3. `published` is immutable. A later Snapshot uses another Manifest.
4. A Partial source forces `mode = shadow` and can terminate only as `shadow_complete` or `failed`.
5. A failed analysis never changes the last-known-good published Snapshot.
6. Published supersession is derived by selecting a later valid published Manifest; an old published Manifest is not mutated to a `superseded` status.
7. Failure code and summary must be stable, bounded, and credential-safe.
8. If terminal state cannot be confirmed during persistent database failure, the error must expose a safe Manifest ID and `recoveryRequired = true` without claiming success.
9. Future explicit Manifest Recovery may convert an unresolved `running` Manifest to `failed`; it must not change `shadow_complete` or `published`.

### 4.3 Idempotency and same-date reruns

- The idempotency identity is derived from Owner, source Ingestion Run, Semantic Contract version, Taxonomy version, and Algorithm version.
- The same canonical input and versions must produce the same `inputDigest` and `snapshotDigest`.
- Repeating an already published identical Snapshot is an idempotent success and must not create conflicting Ranking content.
- A different digest for an already published `analysisDate` must not automatically overwrite that published Snapshot.
- Correcting an already published same-date Snapshot requires a separately authorized supersession operation with an explicit predecessor Manifest reference and audit reason.
- A prior Shadow or failed attempt does not block a later complete canonical publication for the same date.

Task 2.1.3-A defines these semantics only; it does not create a Manifest Schema or service.

## 5. Taxonomy Semantics

### 5.1 Fixed Category set

The initial Taxonomy uses the six Category slugs already supported by the frozen database:

- `ai-art`
- `video-generation`
- `ai-coding`
- `agent`
- `automation`
- `skill-discovery`

Task 2.1.3 must not add or rename a Category without a separately authorized Schema, Types, and RPC impact review.

### 5.2 Classification output

For one Repository, a valid deterministic classification result is either:

- exactly one Primary Category and zero or more distinct Secondary Categories; or
- an empty Category set representing `unclassified`.

`unclassified` is not a seventh persisted Category value.

Each persisted Category result must carry:

- Category slug;
- `isPrimary`;
- deterministic Confidence in the inclusive range 0–1;
- bounded structured matched signals;
- Taxonomy version;
- classification time derived from the analysis lifecycle, not an untracked browser time.

### 5.3 Rule and signal meaning

- Rule IDs are immutable within a Taxonomy version and cannot be reused for different meaning.
- Matched signals store stable Rule IDs, signal types, and bounded evidence identifiers.
- Matched signals must not store raw GitHub queries, full README content, Authorization Headers, credentials, or unbounded Repository text.
- Search Profile attribution is one discovery signal; it does not directly assign a Category.
- Repository name, description, topics, and language may be deterministic signals.
- No LLM, embedding, semantic model, or personalized recommendation is allowed in the initial Taxonomy.

The actual rules, weights, Confidence calculation, and Registry implementation belong to later Sub Tasks.

## 6. Growth Semantics

### 6.1 Growth statuses

One Repository Growth result has one of these statuses:

- `available`
- `first_observation`
- `missing_current`
- `missing_baseline`
- `counter_decrease`
- `partial_coverage`

Only `available` supplies a Ranking Growth signal.

### 6.2 Current and baseline observations

- Current Metrics are the Repository Metrics associated with `analysisDate`.
- The baseline is the latest valid Metrics observation with an observation date strictly before `analysisDate`.
- Calendar distance is the positive integer number of UTC dates between baseline date and `analysisDate`.
- A multi-day gap is allowed and is normalized by calendar distance.
- No baseline means `first_observation`, not zero Growth.
- A missing current observation is `missing_current` and makes the Repository ineligible for a canonical Ranking Snapshot.
- A known omission caused by Partial source coverage is `partial_coverage`.

### 6.3 Growth calculation

For Stars and Forks independently:

```text
delta = currentValue - baselineValue
perDayDelta = delta / intervalDays
```

Rules:

- A zero delta is valid `available` Growth with `perDayDelta = 0`.
- A negative Stars or Forks delta is `counter_decrease` for that analysis and is unavailable to Ranking.
- Counter decrease is preserved as an anomaly; it is not clamped to zero or treated as positive Growth.
- Stars per-day delta is the Ranking Growth signal in `github-ai-ranking-v1`.
- Forks Growth is calculated and explainable but has no separate Growth weight in the initial Ranking formula.
- Open Issues are retained as Metrics context and do not contribute to the initial Ranking score.
- Unknown or unavailable Growth is never serialized or interpreted as numeric zero.

Complete source coverage can still contain `first_observation` repositories. Unknown Growth alone does not make the whole Snapshot Partial.

## 7. Ranking Semantics

### 7.1 Eligibility

A Repository is eligible inside a Category when all are true:

- it belongs to the canonical candidate universe;
- it has that deterministic Category result;
- it is not Archived;
- it is not a Fork;
- it has valid current Metrics for `analysisDate`;
- its required identity and activity timestamps pass validation.

An `unclassified` Repository is not ranked. A Category may validly contain zero eligible repositories.

### 7.2 Fixed weights

| Signal | Base weight |
| --- | ---: |
| Stars logarithmic normalization | 0.35 |
| Stars per-day Growth | 0.30 |
| Recent code activity | 0.20 |
| Forks logarithmic normalization | 0.10 |
| Category Confidence | 0.05 |

The weights sum to 1.00 when every signal is available.

### 7.3 Stars, Forks, and Growth normalization

Within each Category:

```text
starsTransformed = ln(1 + stars)
forksTransformed = ln(1 + forks)
growthTransformed = ln(1 + starsPerDayDelta)
```

For each transformed signal among its available population:

```text
normalized = (value - minimum) / (maximum - minimum)
```

If `maximum = minimum`, every available value receives the neutral normalized value `0.5`. This includes a Category with one eligible Repository.

Unavailable Growth values are excluded from Growth minimum and maximum calculation.

### 7.4 Activity signal

Activity timestamp selection:

```text
activityAt = githubPushedAt ?? githubUpdatedAt
```

Age is the non-negative elapsed time in days between `activityAt` and fixed `analysisAt`. A future timestamp is clamped to age zero and must remain visible in the Score Breakdown as a validation flag.

The initial activity score uses a deterministic 30-day half-life:

```text
activityNormalized = 2 ^ (-ageDays / 30)
```

The result is clamped to the inclusive range 0–1.

### 7.5 Missing Growth and effective weights

Unknown Growth must not contribute zero. The score uses availability-aware weight normalization:

```text
availableWeight = sum(baseWeight for available signals)
score = 100 * sum(baseWeight * normalizedSignal) / availableWeight
```

For an eligible Repository, Stars, Forks, Activity, and Category Confidence are required. Growth may be unavailable. When Growth is unavailable, its 0.30 weight is excluded from both numerator and denominator. The Score Breakdown must expose base weights, availability, available weight, and effective contribution.

### 7.6 Score precision and stable order

- Intermediate calculations use IEEE-754 double precision under one implementation runtime and are verified by Golden Fixtures.
- The persisted final score is clamped to 0–100 and rounded half-up to four decimal places.
- Rank is assigned using the persisted four-decimal score descending.
- If persisted scores are equal, tie-break order is:
  1. Growth available before Growth unavailable.
  2. Higher Stars per-day Growth; unavailable sorts after available values.
  3. Higher current Stars.
  4. Lower GitHub Repository ID.
- Network completion order, database row order, local insertion order, and process wall clock must never affect Rank.

### 7.7 Score Breakdown semantics

The future `github-ai-score-breakdown-v1` object must contain bounded, JSON-safe fields for:

- schema and Algorithm versions;
- analysis date and activity reference time;
- raw Stars and Forks;
- Growth status, dates, interval, deltas, and availability;
- raw and normalized signal values;
- base weights and available weight;
- per-signal contributions;
- unrounded calculation value and persisted rounded score;
- tie-break values;
- validation flags.

It must not contain raw queries, unbounded Repository text, credentials, database errors, or upstream response bodies.

## 8. Snapshot Semantics

### 8.1 Snapshot completeness

A valid canonical Ranking Snapshot contains exactly one explicit section for each fixed Category, including an empty array for an empty Category.

Validation requires:

- one Semantic Contract version;
- one Search Profile Registry version;
- one Taxonomy version;
- one Algorithm version;
- one `analysisAt` and `analysisDate`;
- every candidate processed exactly once by Classification;
- every eligible Category member scored exactly once;
- ranks contiguous from 1 in each non-empty Category;
- no repeated Repository within one Category;
- score and Breakdown consistency;
- no failed Repository-level computation hidden as `unclassified`;
- complete source coverage for Publish mode.

### 8.2 Canonical digests

- `inputDigest` is SHA-256 over the canonical analysis input and all semantic versions.
- `snapshotDigest` is SHA-256 over the canonical validated output and its input digest.
- Object keys are sorted lexicographically.
- Repository arrays are ordered by GitHub Repository ID unless the field is explicitly a Ranking list.
- Category sections use the fixed Category slug order defined by the future Taxonomy version.
- Ranking arrays are ordered by Rank and then GitHub Repository ID.
- Timestamps use normalized UTC ISO 8601 strings.
- Numbers use the contract-defined normalized or rounded representation; locale formatting is forbidden.
- Set-like arrays are deduplicated and sorted by their stable identifiers.

Canonicalization and digest code belong to Task 2.1.3-F, not this Task.

### 8.3 Last-known-good

- Only a fully validated, atomically published Snapshot is canonical.
- A computation, validation, persistence, or finalization failure leaves the previous published Snapshot unchanged.
- Future Radar reads the latest valid published Manifest first, then its corresponding Snapshot.
- Database row recency alone does not prove publication.

## 9. Partial Coverage Publication Contract

| Source/analysis condition | Shadow analysis | Canonical publication |
| --- | --- | --- |
| `succeeded` + complete coverage | Allowed | Allowed after full validation |
| `partial` source | Allowed and labeled Partial | Prohibited |
| `failed` source | Prohibited | Prohibited |
| non-terminal source | Prohibited | Prohibited |
| complete source + first observation Growth | Allowed | Allowed; Growth remains unknown |
| missing current Metrics for an eligible candidate | Allowed with diagnostic | Prohibited |
| unclassified Repository | Allowed | Allowed; Repository is not ranked |
| empty Category after complete processing | Allowed | Allowed as explicit empty section |
| Repository classification or scoring exception | Failed analysis | Prohibited |
| version mismatch or invalid digest | Failed analysis | Prohibited |

Additional rules:

1. Partial Coverage missing Metrics means `unknown`, never zero.
2. A Partial Snapshot cannot replace last-known-good.
3. There is no manual Partial-to-complete override in Milestone 2.1.3.
4. A future override would require its own authorization, policy version, operator identity, reason, and audit record.
5. A later complete rerun may publish after full validation when no conflicting published same-date digest exists.

## 10. Golden Fixture Contract

Later pure-domain Sub Tasks must add version-controlled fixtures following this logical structure:

```text
fixtureId
semanticContractVersion
searchProfileRegistryVersion
taxonomyVersion
algorithmVersion
analysisAt
analysisDate
sourceCoverage
repositories
metricsHistory
profileAttributions
preclassifiedCategories (Ranking-only fixtures)
expectedClassification
expectedGrowth
expectedScores
expectedRanks
expectedInputDigest
expectedSnapshotDigest
```

Fixture rules:

- IDs and timestamps are stable and synthetic.
- Fixtures contain no Token, Authorization Header, database credential, private Owner ID, or production data.
- Expected numeric results include exact persisted four-decimal scores.
- Fixtures explicitly cover empty, single-item, constant-value, unknown Growth, multi-day Growth, counter decrease, multi-category, unclassified, tie-break, Partial, and invalid Snapshot cases.
- Classifier fixtures are introduced only after the Taxonomy Registry and rules are separately authorized.
- A semantic version cannot be published until its Golden Fixtures pass deterministically.

Task 2.1.3-A freezes the fixture format and required cases but does not implement fixture data or test code.

## 11. Security Contract

- All Repository Intelligence processing is server-side.
- Browser input cannot choose Taxonomy, Algorithm, Search Profile, publication mode, or database write behavior.
- GitHub Token, Service Role key, Authorization Header, raw upstream body, raw database error, and credentials never enter a Manifest, Category signal, Score Breakdown, fixture, error, log, or API DTO.
- GitHub metadata is untrusted input and must be bounded before persistence or error serialization.
- Owner Isolation remains mandatory for every future query and write.
- Service Role access remains confined to an explicitly authorized server-only Repository/Persistence boundary.
- Stable IDs exposed for recovery must be safe record identifiers, never credentials.

## 12. Frozen Boundary Impact

Task 2.1.3-A is documentation-only and changes no frozen boundary.

It does not modify:

- B-1 through B-6;
- Database Schema;
- Database Types;
- RPC contracts;
- Migration history;
- Persistence APIs;
- Owner Isolation;
- Service Role Boundary;
- Token Security Boundary;
- Ingestion Lifecycle;
- Ingestion Recovery Contract;
- legacy AI Discovery compatibility.

This document does not authorize later Schema, Types, RPC, Migration, or Persistence changes. Tasks 2.1.3-G, 2.1.3-J, 2.1.3-K, and 2.1.3-M remain behind their separately defined Frozen Boundary authorization gates.

## 13. Implementation Conformance

Later implementation conforms to this frozen contract only when:

- all applicable semantic versions are explicit;
- Golden Fixtures prove deterministic behavior;
- Partial data is never published as complete;
- unknown values remain distinct from zero;
- Ranking order is stable;
- Snapshot publication preserves last-known-good;
- security-safe bounded data crosses persistence and API boundaries;
- no lower-level Task silently changes a semantic rule in this document.

If implementation discovers that a frozen semantic rule is infeasible or unsafe, the Task must stop and produce a Semantic Contract Conflict Report. It must not silently alter this document while implementing another Sub Task.
