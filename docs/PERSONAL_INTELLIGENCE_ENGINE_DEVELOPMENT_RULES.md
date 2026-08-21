# Personal Intelligence Engine Rules

Status: Active

Effective Date: 2026-08-21

Scope: Future Intelligence development after the close of the Phase 2.3 enterprise-oriented extension route

## 1. Project Mission

The Intelligence system is a Personal Intelligence Engine for one personal AI Workbench. It is not an enterprise data-governance platform and must not be designed toward multi-tenant enterprise administration, generalized compliance, or distributed data-platform scale.

Its purpose is to improve one user's ability to discover, understand, compare, rank, and follow opportunities across AI, investing, and content creation.

## 2. Core Domains

### 2.1 AI Intelligence

Potential sources include GitHub, Hugging Face, and other AI project data.

Personal outcomes include:

- AI tool and project rankings;
- emerging project discovery;
- popularity and momentum trends;
- concise daily AI opportunity summaries.

### 2.2 Finance Intelligence

Potential sources include stock prices, financial statements, company disclosures, news, and market data.

Personal outcomes include:

- stock and company comparisons;
- sector heat analysis;
- company and market trend analysis;
- decision-support evidence for personal investing.

The engine provides analysis support, not guaranteed investment results. Source time, uncertainty, missing data, and material limitations must remain visible.

### 2.3 Creator Intelligence

Potential future sources include Bilibili, Xiaohongshu, Douyin, YouTube, and X, subject to source authorization, platform rules, and a separately approved Adapter.

Personal outcomes include:

- creator rankings;
- content and format trend analysis;
- breakout-content discovery;
- niche and competitive-landscape analysis;
- evidence for personal content planning.

## 3. Architecture Principle

Every data domain must follow the same small pipeline shape unless an approved use case proves that a step does not apply:

```text
Source Adapter
↓
Data Normalization
↓
Metric Calculation
↓
Score / Ranking Engine
↓
Snapshot Storage
↓
Trend Analysis
↓
Dashboard
```

The pipeline is a reusable boundary, not authorization to build a universal enterprise platform. Each domain keeps source-specific logic inside its Adapter and domain scoring policy.

## 4. Data Model Principle

New domains should reuse a small shared conceptual model where it provides real value:

- **Entity:** the item being analyzed, such as an AI repository, stock, company, creator, channel, or piece of content;
- **Metric:** an observed, timestamped measurement about an Entity;
- **Snapshot:** a deterministic view of input and computed results at one analysis time;
- **Score:** a versioned, explainable calculation for one domain objective;
- **Ranking:** a deterministic ordering produced from a declared Score and tie-break rule;
- **Trend:** change derived from comparable historical Metrics or Snapshots, with missing data represented as unknown rather than zero.

Prefer these common models over duplicate domain architectures. This is a conceptual reuse boundary, not authorization to create one universal database schema or speculative generic framework before real use demonstrates the need.

## 5. Retained Core Capabilities

The following existing capabilities remain valuable and should be reused rather than rebuilt:

- source-specific Adapter boundaries;
- deterministic normalization and validation;
- historical Snapshot and Metric semantics;
- explainable scoring and deterministic ranking;
- trend calculations that preserve missing-data uncertainty;
- read-only personal Dashboard presentation;
- server-side credentials, credential sanitization, and existing Owner protection.

Existing frozen Phase 2 capabilities remain historical foundations. Reuse must occur through their accepted public boundaries; future work must not reopen or expand them merely to satisfy generalized platform architecture.

## 6. Development Priority

Make tradeoffs in this order:

1. actual personal-use value;
2. data accuracy;
3. simplicity and reliability;
4. practical extensibility;
5. enterprise governance, only when explicitly authorized and demonstrably necessary.

Stability and usable outcomes take precedence over abstraction breadth.

## 7. Feature Approval Rule

Before planning any new feature, answer these questions:

1. Does it improve personal information-acquisition efficiency?
2. Does it provide useful evidence for an investment decision?
3. Does it provide useful evidence for content creation?
4. Does it improve opportunity or trend discovery?

At least one answer must be concretely `Yes`, with a testable user outcome. If all answers are `No`, the feature must not be developed.

Every proposed module must state its user value, concrete usage scenario, and whether it supports AI discovery, investment analysis, or content creation. The plan must also identify the simplest reliable implementation that achieves the outcome. A technically impressive abstraction is not sufficient justification.

## 8. Forbidden Over Engineering

Prefer, in order:

1. reuse of an accepted existing module;
2. a small source/domain-specific extension;
3. composition of mature maintained tools;
4. a new shared abstraction only after repeated real use proves it necessary.

Do not build or expand:

- enterprise data-governance products;
- generalized data-lineage platforms;
- large audit and compliance subsystems;
- multi-tenant architecture or enterprise permission hierarchies;
- complex Registry governance for internal implementation details;
- excessive compatibility layers with no active personal use case;
- distributed queues, clusters, service meshes, or big-data architecture without measured personal-scale need;
- duplicate ingestion, normalization, scoring, ranking, or Snapshot engines;
- speculative frameworks for domains that have no approved source and user workflow.

Version only facts whose reproducibility, persisted history, or external contract requires an immutable identity. Internal helpers do not require governance versions by default.

## 9. Data and Security Rules

- Credentials remain server-side and must not enter browser bundles, logs, errors, Snapshots, or stored source evidence.
- Existing Owner Isolation remains a security boundary, but it must not be expanded into a multi-tenant product model.
- Browser-facing intelligence interfaces are read-only unless a specific personal action requires a separately reviewed write path.
- Every source must have a lawful, stable, bounded Adapter and explicit rate-limit/error behavior.
- Raw source evidence should be retained only when it materially improves reproducibility or debugging, with a bounded capacity and clear retention purpose.
- Missing, delayed, partial, or contradictory data must remain visible; it must not be silently converted to zero, success, or certainty.
- Finance and creator-source implementations must document source licensing, usage rules, data freshness, and decision limitations.

## 10. Development and Change Tracking

Future development continues to use Milestone → Task → Sub Task → Commit traceability and the existing `docs/DEVELOPMENT_CHANGE_TRACKING_RULES.md`, but the process must remain proportional to personal-tool risk.

Each implementation plan must include:

- the personal user outcome;
- the domain and source;
- the existing capability being reused;
- the smallest added boundary;
- data freshness and missing-data semantics;
- security and source-usage impact;
- tests and rollback;
- explicit features not being built.

Documentation exists to make changes understandable and reversible. It must not become a substitute for delivering useful personal intelligence.

## 11. Release Principle

Stable, useful versions take priority over continuously expanding scope.

When one approved version meets its acceptance criteria:

1. complete proportional testing and a focused audit;
2. record limitations and rollback;
3. freeze the usable version;
4. stop adding adjacent features until a new user-valued Task is explicitly authorized.

Do not keep a release permanently open for speculative extensions.

## 12. Phase Transition

Retained and frozen:

- Task 2.3-A Semantic Bundle v2;
- Task 2.3-B Registry Attribution v2;
- all previously frozen Foundation, Ingestion, Intelligence, Persistence, Dashboard, Owner Isolation, and release boundaries.

Stopped before implementation:

- Task 2.3-C Registry Signal Mapping v1;
- the remaining enterprise-oriented Phase 2.3 contract-extension sequence;
- Classifier Contract v2, Snapshot Contract v2, and Manifest Contract v2 under that sequence.

No stopped Gate may be resumed by implication. Any useful capability must be reconsidered as a small Personal Intelligence Engine Phase 3 use case and receive fresh authorization.

## 13. Phase 3 Status

Personal Intelligence Engine Phase 3 is `Planning Pending / Not Authorized for Implementation`.

Phase 3 planning must start from concrete daily questions:

- What changed in AI that matters today?
- What changed in markets or companies that may affect a personal decision?
- What changed in content niches that may create a personal opportunity?

No Phase 3 source, Schema, Migration, Scheduler, scoring model, API, or UI implementation is authorized by this document alone.

## 14. Governance Relationship

For future Intelligence development, governing priority is:

```text
Global Workspace Rules
>
Personal Intelligence Engine Development Rules
>
Approved Domain Architecture / Milestone Plan
>
Task Instructions
```

Frozen historical contracts remain authoritative for their existing versions. The historical Phase 2 rules remain evidence of how those frozen versions were developed, but they do not authorize continued enterprise-oriented expansion.
