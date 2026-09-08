# Creator Center v1 — Governance repair and partial preflight

Date: 2026-09-08

Status: Governance repair complete; Creator implementation stopped at source-access / critical-design gate. No production deployment.

## Change record

- Milestone: Creator Center v1, first phase (Discovery → Planning → Creation Assist).
- Task: C1 preflight. Subtask C1-A: clarify the two user-confirmed governance conflicts. C1-B: read-only local reuse audit and initial critical review/source research.
- Objective: establish reliable governance and source feasibility before business implementation.
- Implementation commit: `4a4887551e9b7d18a49ecd1177e920fbeb60ebee` (C1-A).
- Changed files: `ARCHITECTURE.md`, `PROJECT_STATUS.md`, `ROADMAP.md`.
- Added files: this record, `docs/change-records/creator-v1/preflight.md` (C1-B).
- Removed files: None.
- Affected layers: documentation only; frontend, API, service, database and infrastructure code/configuration unchanged.
- Database / API / security impact: None.
- Architecture impact: description synchronized; Owner Dashboard/legacy reads distinguished from Internal Cron refresh. Historical Widget/single-endpoint description retained as Historical / Superseded.
- Verification: final release record and `git show ai-intelligence-center-personal-v1.0:vercel.json` confirm the recorded daily cron; current route implementation and config agree. AGENTS and ordered governance documents were read; the two reported conflicts no longer block Creator work. `git diff --check` PASS. No tests/build rerun for this documentation-only task; no runtime code changed. Online operation was not reverified.
- Rollback: revert C1-B documentation commit, then `4a4887551e9b7d18a49ecd1177e920fbeb60ebee` if the clarification is withdrawn. No data or migration rollback required; do not move historical tags.
- Known limitations: full external discovery, source validation, final architecture, implementation, regression and build remain pending. This is not a Creator completion or freeze report.

## Search-First Report — partial, not an adoption decision

Installed `grill-me` and `search-first` skills were found by name and purpose and read. Search-first's researcher-agent workflow was used for an independent read-only local audit. External pages were inspected in a visible Microsoft Edge window. No software was installed and no credentials were inspected or transmitted.

Channels covered: repository code, installed skill catalog, installed package manifest, GitHub repository search and candidate README pages, official Weibo API documentation. npm/PyPI registry discovery, the other capability searches requested in the task, complete candidate security/license reviews and alternative-platform validation remain pending because of the stop condition. No claim that all mature solutions have been exhausted.

| Candidate | Observed evidence | Preliminary decision |
| --- | --- | --- |
| [MediaCrawler](https://github.com/NanmiCoder/MediaCrawler) | GitHub search displayed 64,628 stars and updated 25 days ago; repository displayed about 12.5k forks, 161 issues, 807 commits. README describes Python/Node/Playwright, persisted browser login and browser-context signature acquisition; declares learning/research-only use and prohibits commercial use. Exact last commit, release/contributor history and full license review not completed. | Do not adopt for v1: browser automation excluded by scope; README usage restrictions do not establish suitability for a long-term creator operations product. This rejection is not a legal conclusion about every possible use. |
| [ZJU-REAL/Easel](https://github.com/ZJU-REAL/Easel) | Search displayed 449 stars, updated yesterday; repo displayed 56 forks, 1 issue, 78 commits, latest visible short hash `69c5928`, 1 release, 4 contributors, Apache-2.0 label. Python 3.10+, FastAPI/React, Node, FFmpeg, Playwright and model keys; trend aggregation plus account/profile/publishing/review workflows. | Reference-only candidate, not whole-project adoption: substantial excluded functionality, separate runtime and no verified character-level longitudinal sampling guarantee. Deeper partial reuse review pending. |

Recommended existing foundation: current Workbench auth, Supabase clients, shell/design tokens and test infrastructure. External GitHub recommendation: none approved yet. Provisional direction is Compose existing infrastructure with a small isolated Creator domain, conditional on a validated source; no final Build decision before the remaining ecosystem/GitHub review.

## Reuse Matrix — local audit

Paths are repository-relative. A = direct reuse; B = possible safe shared extraction; C = external direct reuse; D = external reference only; E = Creator-specific implementation. GitHub-specific local implementations remain frozen and are pattern references, not copied/renamed engines.

| Capability | Class / disposition | Evidence / reason |
| --- | --- | --- |
| Owner auth and Cron authorization | A | `src/lib/auth/{owner,api,cron}.ts`, protected layout; reuse unchanged. |
| Supabase clients | A | `src/lib/supabase/{admin,server,client}.ts`; additive Creator database types only if implementation proceeds. |
| Navigation / layout / design | A | `src/modules/{registry,types}.ts`, `src/components/layout/workbench-shell.tsx`, `src/components/ui/crest.tsx`, `src/app/globals.css`. |
| Test runner | A | Vitest, colocated tests, `src/test/setup.ts`; existing regression suites preserved. |
| Credential redaction | B, optional | `src/features/ai-intelligence-center/security/credential-sanitizer.ts` has tests; compatibility-preserving extraction only if benefit warrants it. Fixed safe error codes still preferable publicly. |
| Bounded worker pool | B, defer | `ingestion/github-bounded-worker-pool.ts` is small but GitHub-specific limits/errors; one sequential adapter does not justify extraction. |
| Ranking / growth | E; existing GitHub-specific | `intelligence/ranking/github-ai-ranking-engine.ts`, `intelligence/growth/github-ai-growth-calculator.ts`; star/fork counters and taxonomy are not social activity. Reuse deterministic/versioned/missing-data principles only. |
| Acquisition / Search profiles / Pagination | E; existing GitHub-specific | `sources/github-source-adapter.ts`, `ingestion/github-search-profile-contract.ts`, `github-bounded-profile-acquisition-service.ts`; repository query rules and rate limits are domain-specific. |
| Dedup | E; existing GitHub-specific | `ingestion/github-repository-merge-service.ts`; repository identity cannot represent social posts, reposts or alias ambiguity. |
| Persistence / Snapshot | E; existing GitHub-specific | `repositories/github-ranking-snapshot-repository.ts`, `intelligence/snapshot/github-ai-ranking-snapshot.ts`; do not overload GitHub tables/digests. |
| Run state / Idempotency / Scheduled refresh | E; reference local pattern | `services/github-daily-pipeline-scheduler-runtime.ts`, `repositories/github-daily-pipeline-claim-repository.ts`; frozen GitHub daily RPCs cannot directly serve variable-frequency social sampling. |
| Pipeline / Manifest / Publication | E; reference local pattern | `services/github-personal-daily-refresh-service.ts`, `github-pipeline-execution-service.ts`, manifest lifecycle repository. Preserve last successful publication; avoid cloning full machinery. |
| Cache | No generic reuse found | Existing Dashboard/fetch paths use no-store; historical persistence is not a generic cache service. |
| Table / Filters / Detail panel | E presentation using A design | AI Dashboard ranking/category/snapshot components bind GitHub contracts; no generic table/detail library found. Do not refactor stable UI merely for a few shared fragments. |
| Loading / empty / error / observability | Reference local pattern | `ai-discovery-dashboard.tsx`, structured refresh errors; keep cancellation, safe diagnostics and explicit missing/error states. |
| Curation / Character / IP / Alias / Keyword | E | Existing taxonomy/classifier classifies GitHub projects, not fictional characters. |
| Social Platform Adapter / Character Discovery | E | No existing implementation; actual source approval is a prerequisite. |
| Trend Engine / Planning / Creative Brief | E | No compatible social trend engine or LLM service exists locally. Numeric recommendations must remain deterministic and evidence-backed. |
| External direct dependencies | C: none approved | Current runtime only Next, React, Supabase; no installed NLP/crawler/LLM/chart package. |
| MediaCrawler / Easel | D, preliminary | See candidate table; neither imported. |

## Critical Design Review — source gate requires user direction

Official page read: [Weibo search/topics](https://open.weibo.com/wiki/2/search/topics). It states OAuth access_token is required, access is advanced/authorized and rate-limited, query covers hashtag topics only, page size at most 50, and only the newest 200 results are returned. The page itself says last updated 2012-11-16. It is evidence of documented constraints, not proof of present runtime availability, account permission, pricing, completeness or the absence of newer products. No real API call was made. No adequate credential/permission has been established for this task.

**Stop condition:** the currently evaluated official route requires authorization/credentials (task §75.7), and its capped topic sample does not establish the required long-term character trend coverage (§75.5/10 feasibility/design gate). Do not assume an ordinary OAuth token includes advanced search entitlement. No claim that all Weibo access is impossible. Do not replace it with undocumented scraping or add browser automation to get around this gate.

### Twelve challenges and proposed decisions

1. **Meaning of becoming hot:** define an increase in comparable observed activity under a fixed sampling protocol, not proof of all-platform popularity. A one-platform sample cannot substantiate “全网”. Proposed label: “微博固定样本内角色趋势”, with profile, limits and truncation disclosed. Requires source/product-boundary confirmation if this changes intended acceptance.
2. **Heat versus velocity:** heat describes current sampled scale; velocity compares non-overlapping equal-length activity windows. Never use a difference in normalized rank score as a growth percentage.
3. **One viral post:** log/cap engagement influence, per-author contribution limits, unique-author breadth and outlier-concentration diagnostics. Broad adoption cannot be inferred from a single account's volume.
4. **Low samples:** insufficient baseline produces unknown, not infinite percent growth. Exclude unsupported velocity/potential claims, show confidence and actual fewer-than-ten results.
5. **Weibo fit:** public visibility is not an authorized, stable machine-readable feed. Current documented route needs advanced authorization; latest-200 cap may lose most activity between daily runs. Need actual permission and bounded sample validation before committing to it.
6. **Simpler MVP:** one fixed sampling profile family and one source, text evidence, rule-based scores/briefs and explicit warm-up. Do not implement image generation, account analytics or publishing.
7. **Sampling bias:** query coverage and query completion are separate from platform representativeness. Track sampling profile/version, pages, truncation and acquisition status; expanding queries creates a cohort break and cannot silently produce “growth”. Candidate discovery should use broad IP/ACG queries separate from tracked-character queries.
8. **Candidate false positives:** hashtag/person-like text alone is insufficient. Require contextual character/IP evidence, distinct authors, repeated runs and ambiguity checks; reject uncertain auto-promotion. Observation count must not count overlapping queries twice.
9. **Alias collision:** resolve within an IP context; retain ambiguous alternatives when IP is absent. Do not globally unique-index alias text or assume a nickname/CP is a character.
10. **Draw Top10:** versioned deterministic scoring from supported numeric evidence; an LLM may summarize reasons but cannot generate numeric inputs/scores. “Saturation” is an observed content-crowding proxy, not a claim about commercial market saturation.
11. **Reuse versus DRY:** direct reuse auth/client/shell/test boundaries, preserve GitHub domain isolation. No wholesale Ranking/Pipeline extraction; potential small helpers need behavior-locking tests first.
12. **Phase size:** feasible only if source is viable and warm-up is accepted. A 7-day window against the preceding 7-day window needs 14 days of comparable observation unless legitimate history is available. No immediate fabricated 7-day result. Brief theme percentages require an explicit classified-sample denominator; image-only pose/clothing claims cannot be inferred from text alone. Suggestions must be labeled separately from observed facts.

## Conditional minimal architecture sketch — not implemented or finalized

Protected Creator page → Owner-only read API → persisted last successful analysis. Server-only single adapter → bounded normalized post/author observations → contextual entity/candidate resolution → append-only observations and source runs → reproducible versioned window calculation → four deterministic rankings → evidence-linked planning/brief. Unique platform/content IDs, scheduled run keys and run/entity/window/algorithm identities provide separate dedup/idempotency boundaries. Store publication time and observation time separately. Preserve missing versus zero versus failed samples. Only additive Creator tables after source approval. No generic enterprise engine, no modifications to frozen AI internals.

## Next gate

User must choose an authorized source-validation route. Preferred next step: verify current official Weibo product availability and advanced-search entitlement without assuming payment or asking for secrets in chat; credentials, if later approved, are configured server-only. If unavailable, separately evaluate one alternative platform before changing the source. Complete remaining external discovery and review before formal implementation. No deployment, migration, source fetch, account login, publishing or business code has been performed.
