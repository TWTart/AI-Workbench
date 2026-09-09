# Creator Center v1 — Governance repair and partial preflight

Date: 2026-09-08

Status: Governance repair complete. Historical source gates and collector proposals below are retained, and are Superseded for the current implementation by the user's explicit Human-triggered / User-provided Observation direction. Bilibili automatic collection remains excluded. Current architecture, completed reuse decisions and remaining real-data acceptance are in [Creator Center](../../creator-center/README.md). No production deployment.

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

Historical / Superseded by the Bilibili direction below:

User must choose an authorized source-validation route. Preferred next step: verify current official Weibo product availability and advanced-search entitlement without assuming payment or asking for secrets in chat; credentials, if later approved, are configured server-only. If unavailable, separately evaluate one alternative platform before changing the source. Complete remaining external discovery and review before formal implementation. No deployment, migration, source fetch, account login, publishing or business code has been performed.

## Historical addendum — Bilibili unsigned search feasibility (2026-09-08)

### Authorization and scope (Historical / Superseded by human input)

User selected Bilibili public webpage search, zero API cost, fixed keywords/sorts/windows/sample limits; no unofficial internal API or paid/proxy/cookie service. A minimal Mac local collector is explicitly authorized in principle, with independent persistent profile and user-operated login only if unsigned access proves insufficient. Vercel must not control the Mac browser. This supersedes the previous browser-automation exclusion only for the bounded Bilibili collector. Discovery / Planning / Creation Assist scope and existing module freezes remain unchanged.

### Actual browser verification

Microsoft Edge's existing normal Bilibili session was already logged in, so those results were not counted as unsigned evidence. A separate Edge InPrivate window was opened in the existing browser instance; its search page visibly displayed “登录” and the InPrivate indicator. No logout, password entry, login, cookie extraction, security bypass, internal API request or video detail-page crawl was performed.

- Public searches for `ACG` and `鸣潮` returned results without login or CAPTCHA in this short session.
- Latest-publication sorting was clicked and the visible URL changed to `order=pubdate`; the resulting page contained recent video cards in minute-scale publication order.
- More filters exposed 最近一天、最近一周、最近半年 and custom start/end date controls. 最近一天 was clicked; the URL included explicit `pubtime_begin_s` and `pubtime_end_s` bounds. These bounds must be decoded/validated before treating the UI preset as a rolling 24h window.
- Most-played was clicked and URL changed to `order=click` while preserving date bounds. The resulting list was not fully audited before the terms stop.
- Most-favorited was visibly available but not exercised. One-week selection, pagination, repeated independent runs, durability and automated DOM extraction remain unverified. A single session is not evidence of long-term stability.
- Actual latest-publication card example: video `BV1bBYJ69E4z`, title `【鸣潮】静静欣赏全气动角色待机动作！谁是你最爱？（截至3.6版本）`, uploader `蒙德守村人`, uploader ID `3546608903916477`, visible counts `33` and `0`, publication label `11分钟前`. These are one-time page observations, not a production snapshot or a trend conclusion. Metric-icon semantics still require parser-level validation.

### Field and metric implications

| Field / desired metric | Evidence and boundary |
| --- | --- |
| BV ID, video URL, title | Complete links/title text visible in unsigned result cards. |
| Creator name / stable ID | Name and `space.bilibili.com/<id>` links visible. Name alone must not be used as identity. |
| Publication time | Labels include 刚刚、分钟/小时前、昨天、MM-DD and YYYY-MM-DD. Preserve raw label and uncertainty; no invented exact second. |
| Views / danmaku | Numeric and abbreviated displays present; exact totals unavailable when rounded to 万. Retain raw text and numeric precision; confirm icon mapping before ingestion. |
| Likes / favorites | Not consistently available on cards. A favorites sort does not supply favorite counts. Mark unavailable rather than zero. |
| Keyword / position / sampledAt | Collector can record configured query, actual organic-video order and observation timestamp; exclude live/user/game/promotional cards and duplicate links. No production collector yet. |
| 24h / 3d / 7d content growth | Not established by a single capped search. Latest `鸣潮` first page spanned roughly 20 minutes; counting it as daily total would be wrong. Need comparable historical sampling and explicit truncation/coverage. |
| Creator growth | Stable visible uploader IDs make within-sample breadth measurable after sufficient history. ACG results were heavily concentrated in one uploader, demonstrating why per-author limits are required. |
| View distribution / high-performance count | Potentially possible within the observed sample, with rounded-value uncertainty and content-age bias. No claim of platform-wide totals or growth. |
| Character discovery | IP-level query titles contain candidate character names without a predefined character query. Title occurrence alone does not verify identity or promotion. |

### New stop condition: platform terms

Primary source: [Bilibili user agreement](https://www.bilibili.com/protocal/licence.html), selected version 2025.04.30, effective 2025-05-07. Section 5.6(3) restricts obtaining platform service/content/data through automated programs or scripts without prior explicit written permission. This is directly relevant to the intended recurring local browser collector, not merely a hypothetical API concern. Section 1.5 includes unregistered users. The page supplies no exemption establishing that an unsigned, low-frequency, local or personally operated collector is authorized.

Per task §75.9 (obvious platform compliance risk), further automated sampling and implementation stopped when this provision was read. This report does not determine legal enforceability or claim that ordinary human browsing is prohibited. User approval of engineering work does not itself establish Bilibili's written permission. Manual login would not resolve this terms gate, and has not been requested.

Possible next direction requiring user choice: resolve platform permission for the intended collector, or revise the MVP to analyze user-supplied observations obtained through a permitted process. Manual input is a product-scope alternative requiring confirmation, not a claim that it is automatically exempt from all platform/data-use terms. Do not spend money or contact the platform without explicit authorization.

### Browser input incident

During InPrivate navigation, native `typeText` first omitted URL punctuation; a later native `paste` unexpectedly inserted existing clipboard task-brief text instead of the requested URL and attempted a Baidu search. The browser reported a network error, so transmission completion is unknown. The user was informed immediately after identification. Address-bar `setValue` with inspection successfully navigated to Bilibili; native paste was not used again. No credentials were intentionally read or submitted. Do not retain the accidental search URL or copied full brief in this record.

### C1-C change tracking

- Objective / Task: record the superseding source direction, actual unsigned search feasibility and new terms gate.
- Changed file: this preflight record only. Added / removed files: None.
- Layers: documentation only. Frontend / API / service / database / security / infrastructure implementation impact: None.
- No collector, persistent profile, migration, production observation upload, dependency installation or deployment created. No changes to frozen AI, Hospital, Finance or Auth.
- Validation: visible unsigned-page checks above; `git diff --check` required before commit. Unit tests / regression / build not run because there is no runtime change. Full source feasibility and original task acceptance remain incomplete.
- Commit identity: the scoped documentation commit containing this C1-C addendum; resolve with `git log --format='%H %s' -- docs/change-records/creator-v1/preflight.md` (no self-referential hash).
- Rollback: revert only the C1-C documentation commit; no database or runtime rollback. Previous governance repair and historical records remain.
