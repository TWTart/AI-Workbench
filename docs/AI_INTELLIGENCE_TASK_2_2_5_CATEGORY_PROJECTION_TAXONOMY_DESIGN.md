# Task 2.2.5 Category Projection / Taxonomy Design Report

Status: **Design Completed / Implementation Not Authorized**

Date: 2026-08-13

Baseline Commit: `24c1c350e94963c73095089bbe70528e13d765be`

## 1. Taxonomy Architecture

Task 2.2.5 defines a versioned Dashboard presentation taxonomy and a deterministic, read-only Category Projection. It does not modify the frozen `github-ai-taxonomy-v1`, frozen Classifier, Ranking Algorithm, Ranking Snapshot, Publication Manifest, or any database table.

The new taxonomy is a separate semantic boundary:

```text
Intelligence Taxonomy
  Purpose: canonical analysis and Ranking
  Version: github-ai-taxonomy-v1
  Status: frozen and unchanged

Dashboard Projection Taxonomy
  Purpose: organize already-ranked Published Snapshot entries for presentation
  Proposed Version: ai-discovery-category-projection-taxonomy-v1
  Status: design only; append-only if implemented
```

The word “Category” in the Projection layer must never be interpreted as a replacement for canonical Intelligence Classification. A Projection category is display metadata derived from immutable evidence. It cannot authorize publication, alter Last Known Good, or feed back into Ranking.

### Versioning contract

- The registry version is immutable and append-only.
- Category IDs cannot be reused with different semantics.
- Changing a category description, matching term, weight, threshold, normalization rule, precedence rule, or evidence source requires a new taxonomy version.
- The Projection algorithm has its own version, proposed as `ai-discovery-category-projection-v1`.
- The deterministic classifier has its own version, proposed as `ai-discovery-category-classifier-v1`.
- Every Projection result carries taxonomy, classifier, projection, source Snapshot, and source artifact versions/digests.
- Historical Projection must use the exact version recorded by that result; it must not silently use the latest registry.

### Registry shape

```text
DashboardCategoryProjectionTaxonomy
  taxonomyVersion
  normalizationVersion
  classifierVersion
  projectionVersion
  categories[]
    id
    name
    description
    registryOrder
    rules[]
      ruleId
      signal
      matcher
      terms
      weight
```

Normalization is deterministic: Unicode NFKC, lowercase, separator-to-space normalization, whitespace collapse, exact Topic normalization, and no locale-dependent behavior.

## 2. Category Definition

The proposed v1 registry has exactly eight display categories.

| Category ID | Name | Description | Representative high-signal rules |
| --- | --- | --- | --- |
| `agent` | AI Agent | Autonomous agents, multi-agent systems, agent runtimes, and agent-oriented applications | `ai agent`, `autonomous agent`, `multi-agent`, `agent runtime`, `agentic workflow` |
| `llm` | LLM | Large language models, foundation language models, LLM inference, serving, fine-tuning, and evaluation | `large language model`, `llm`, `transformer language model`, `llm inference`, `llm serving`, `fine-tuning` |
| `coding_ai` | Coding AI | Code generation, coding agents, IDE assistants, code review, and programming copilots | `code generation`, `coding agent`, `code assistant`, `ai coding`, `copilot`, `programming assistant` |
| `image_ai` | Image AI | Image generation, diffusion, image editing, visual generation workflows, and related models | `image generation`, `text-to-image`, `stable diffusion`, `image diffusion`, `comfyui`, `lora` |
| `video_ai` | Video AI | Video generation, text-to-video, video diffusion, AI editing, and video production models | `video generation`, `text-to-video`, `video diffusion`, `generative video`, `ai video` |
| `audio_ai` | Audio AI | Speech recognition, speech synthesis, voice, music/audio generation, and audio models | `speech recognition`, `automatic speech recognition`, `text-to-speech`, `voice synthesis`, `audio generation`, `music generation` |
| `framework` | AI Framework | General AI/ML application, training, inference, orchestration, and model-serving frameworks | `ai framework`, `machine learning framework`, `inference framework`, `model serving framework`, `training framework` |
| `developer_tools` | Developer Tools | SDKs, CLIs, observability, evaluation, prompt tooling, testing, deployment, and infrastructure for AI developers | `ai sdk`, `developer toolkit`, `prompt management`, `llm observability`, `model evaluation`, `ai cli` |

Rules are not authorized implementation data. Before implementation, the exact bounded term lists, weights, thresholds, and collision test fixtures must be frozen in an append-only registry contract.

### Matching policy

- Multi-label membership is allowed because a Repository can legitimately be both `agent` and `framework`, or `coding_ai` and `developer_tools`.
- A category match requires confidence at or above the frozen membership threshold. Proposed v1 threshold: `0.55`.
- Repository language is corroborating evidence only and cannot independently qualify a category.
- Generic terms such as `AI`, `model`, `tool`, `framework`, or a programming-language name cannot independently qualify a category.
- One rule contributes at most once even when multiple terms in that rule match.
- Confidence is the capped sum of distinct matched rule weights, with maximum `1.0`.
- Categories are emitted in registry order; rule evidence is emitted by stable `ruleId` order.
- No primary category is required for Dashboard Projection. Each category list is independent.
- No match produces an empty category set; it does not create an `other` category.

### Proposed evidence weights

| Signal | Matcher | Proposed weight boundary |
| --- | --- | --- |
| Repository name | normalized phrase | up to `0.45` |
| GitHub Topic | normalized exact match | up to `0.40` |
| Description | normalized phrase | up to `0.30` |
| README metadata | normalized exact/phrase over allowlisted metadata only | up to `0.25` |
| Language | normalized exact match, corroborating only | up to `0.10` |

Weights are design defaults, not authorization to implement them.

## 3. Projection Flow

```text
Owner-scoped Published Manifest
        ↓
Published + Complete + Eligible validation
        ↓
Immutable Ranking Snapshot
        ↓
Resolve Owner + analysisAt Daily Claim
        ↓
Resolve immutable Source Artifact for that Claim
        ↓
Validate versions, dates, Owner, coverage, and artifact digest
        ↓
Build unique set of Snapshot entries that already have persisted scores
        ↓
Join exact Repository evidence by GitHub Repository ID
        ↓
Dashboard Projection Classifier
        ↓
Per-category deterministic ordering and Top10 truncation
        ↓
Versioned Category Ranking View
        ↓
Future Dashboard API DTO
```

### Authoritative inputs

- Publication authority comes only from an H-4 Published Manifest with complete Coverage and eligible publication status.
- Rank and score authority comes only from the immutable Published Snapshot.
- Repository name, description, language, Topics, and current counters come from the immutable Source Artifact associated with the same Owner and UTC analysis slot.
- `github_ai_repositories` may be used only as a validated fallback for current display fields in a separately authorized contract. It cannot reproduce historical Projection because mutable Repository metadata may drift.
- `ai_discovery_snapshots` is not a Projection source and remains unchanged.

The Source Artifact linkage is resolved through the frozen unique identities:

```text
Snapshot owner + analysisAt
  = Ingestion Run owner + scheduledFor
  = Daily Claim owner + scheduledFor
  → Source Artifact owner + executionClaimId
```

Readback must fail closed if any link, date, Owner, version, candidate identity, or digest validation is ambiguous.

### Projection invariants

- The original Snapshot and Manifest are never mutated.
- Projection is rebuildable and non-authoritative.
- The same Snapshot, Source Artifact, taxonomy version, and Projection version produce byte-equivalent canonical output.
- Current time, network order, random values, mutable README content, and request completion order are not inputs.
- Partial, Shadow, blocked, running, failed, or eligible-but-not-published artifacts cannot produce a canonical Dashboard Projection.
- Projection failure does not affect Last Known Good.

## 4. Classification Contract

### Input

```text
DashboardCategoryClassificationInput
  taxonomyVersion
  classifierVersion
  snapshotDigest
  sourceArtifactDigest
  githubRepositoryId
  repositoryName
  description
  language
  topics[]
  readmeMetadata?             // future, versioned and allowlisted only
```

README rules:

- README is not available in the current trusted Source Artifact and is excluded from v1 runtime input.
- A future README signal requires a separately authorized, immutable, bounded metadata artifact.
- Raw README text, live network reads, rendered HTML, scripts, links, badges, and embedded credentials cannot enter the Projection result.
- Introducing README metadata changes the classifier/evidence contract and requires a new version.

### Output

```text
DashboardCategoryClassificationResult
  taxonomyVersion
  classifierVersion
  githubRepositoryId
  evidenceDigest
  categories[]
    categoryId
    confidence
    confidenceBand = qualified | strong
    classificationReason
      reasonCode
      matchedRuleIds[]
      matchedSignals[]
        signalType
        evidenceIdentifier
  unclassified
```

Output rules:

- `classificationReason` is structured, bounded, and safe; it does not contain raw Repository text or raw README content.
- `evidenceIdentifier` identifies an allowlisted Topic, normalized matched term identifier, language identifier, or future metadata key—not the source text.
- Maximum matched signals per category is bounded; proposed limit: 16.
- Confidence is deterministic and rounded by one frozen rule.
- Unknown input fields and malformed evidence fail closed.
- The output must state that it is a Dashboard Projection classification, not canonical Intelligence Classification.

## 5. Ranking Projection Strategy

The Projection does not execute or modify the Ranking Algorithm. It derives a display rank from already persisted Snapshot scores.

### Candidate universe

Only unique Repositories present in `PublishedSnapshot.categories[].repositories` are eligible. Snapshot exclusions and Source Artifact candidates without a persisted Snapshot score are not ranked.

This rule is essential: a Repository excluded by the frozen Ranking Engine cannot be assigned a synthetic score or interpreted as score `0`.

### Canonical source score selection

A Repository may occur in more than one frozen Snapshot category. The Projection selects one existing immutable score record using:

1. persisted score descending;
2. source rank ascending;
3. frozen source-category registry order;
4. GitHub Repository ID ascending.

The selected record retains `sourceCategory`, `sourceRank`, `persistedScore`, `rankingConfidence`, and score-breakdown version for traceability. No score component is recalculated.

### Per-category ordering

For each Projection category:

1. retain Repositories whose Projection classification confidence meets the category threshold;
2. order by selected persisted score descending;
3. for equal scores, reuse the frozen Ranking tie-break evidence already present in the selected Snapshot entry: growth available first, stars-per-day growth descending with unknown last, current stars descending, GitHub Repository ID ascending;
4. assign `projectionRank` sequentially from 1;
5. return at most 10.

Network order, current popularity, Projection confidence, and mutable database timestamps cannot change order. Projection confidence determines membership only; it does not alter score.

### Projection result

```text
DashboardCategoryRankingProjection
  projectionVersion
  taxonomyVersion
  classifierVersion
  snapshotDigest
  sourceArtifactDigest
  analysisDate
  rankingBasis = persisted_snapshot_score
  categories[]
    categoryId
    categoryName
    repositories[]           // maximum 10
      projectionRank
      githubRepositoryId
      sourceCategory
      sourceRank
      persistedScore
      classificationConfidence
      classificationReason
      repository metadata
```

`projectionRank` is a non-authoritative Dashboard view rank. It must not be persisted into `github_ai_rankings`, written back to the Snapshot, described as a canonical Ranking Engine output, or fed into Growth/Ranking/Publication.

### Accepted coverage limitation

The frozen Snapshot may omit candidates that its canonical Taxonomy classified as unclassified or otherwise excluded. Some valid `llm`, `audio_ai`, `framework`, or `developer_tools` repositories may therefore be absent from v1 Projection even when the Source Artifact contains them. Fixing this requires a separately authorized canonical Taxonomy/Ranking/Snapshot evolution; the Projection must not fabricate missing scores.

## 6. Security Boundary

- Projection is server-only and Owner-scoped.
- It reads only an Owner-authorized Published Manifest, Snapshot, Claim, and Source Artifact evidence chain.
- Browser clients receive bounded Dashboard DTOs, never raw Snapshot JSONB, Source Artifact payloads, rule registries, raw README, SQL errors, or credentials.
- Projection category IDs are registry allowlisted; clients cannot submit rules, regular expressions, weights, or arbitrary Taxonomy definitions.
- Matching uses deterministic exact/phrase operations, not unbounded user-provided regular expressions.
- Candidate count, text length, Topic count, matched reasons, categories, and Top-N are bounded.
- Error output is stable and sanitized and cannot include GitHub Token, Authorization header, Service Role credential, raw query, raw upstream body, raw Repository evidence, or database error.
- Projection has no write authority and cannot invoke Scheduler, Source Adapter, Pipeline Execution, Publication, Recovery, or Ranking.

## 7. Frozen Boundary Check

This design changes no technical boundary. The following remain unchanged:

- H-0 through H-5;
- B-1 through B-6;
- `github_ai_rankings`;
- `ai_discovery_snapshots`;
- frozen `github-ai-taxonomy-v1` and Classifier;
- Growth and Ranking Algorithms;
- Snapshot and Manifest Contracts;
- Owner Isolation and Browser write boundary;
- Schema, Database Types, Migration, RPC, and Persistence API;
- Scheduler Runtime and Pipeline Execution;
- Source Artifact Persistence.

The proposed Dashboard Projection Taxonomy is additive and read-only. Any future persistence table, materialized view, Migration, RPC, canonical Taxonomy change, or Snapshot change requires a separate Frozen Boundary authorization.

## 8. Future Dashboard API Integration

The Task 2.2.4 Dashboard design can consume the Projection through a future server-only Query Service:

```text
GET /api/ai-discovery/dashboard/rankings
  → Owner authorization
  → select latest or exact historical Published Snapshot
  → build/obtain versioned Category Projection
  → select allowlisted category
  → map maximum Top10 to ai-discovery-dashboard-v1 DTO
```

Recommended implementation Gates:

1. Freeze the exact Projection Taxonomy v1 registry, classifier rules, thresholds, and collision fixtures.
2. Implement and test a pure deterministic classifier and Projection builder without database access.
3. Design and authorize read-only provenance readers for Published Snapshot → Claim → Source Artifact.
4. Implement the server-only Projection Query Service.
5. Re-audit Task 2.2.4 Dashboard API DTO against the Projection result.
6. Only then authorize Dashboard API implementation.

UI, API Route, Projection persistence/cache, materialized view, Scheduler, and canonical Taxonomy/Ranking changes remain outside Task 2.2.5.

Future categories such as `robotics_ai`, `3d_ai`, `medical_ai`, and `research_ai` must be introduced in a new append-only taxonomy version. Historical v1 results remain interpreted by v1; category IDs cannot be repurposed.

## 9. Git Status

At design start:

- Branch: `feature/ai-intelligence-ingestion-v2.1.2`
- HEAD: `24c1c350e94963c73095089bbe70528e13d765be`
- Workspace: clean
- Source, tests, Schema, Database Types, Migration, RPC, Persistence API, API Route, and UI: unchanged

