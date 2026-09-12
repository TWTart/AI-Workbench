# Creator source-neutral cleanup — 2026-09-11

后续状态（2026-09-12）：本记录中的小红书后续计划已 abandoned / discontinued，不再 pending；基线 Tag 保持不变，见 [停用记录](xiaohongshu-discontinued.md)。

## Scope / result

User authorized governance sync first, removal of active Bilibili-specific implementation second, platform-neutral cleanup and regression only. No Xiaohongshu adapter, collector, extension, local helper, deployment, Git push/merge/tag, or Production operation.

Governance sync completed before code cleanup: ARCHITECTURE / PROJECT_STATUS / ROADMAP now distinguish Preview READY, verified Owner page and empty-history reads, database RPC verification, and still-unverified real external data POST. Historical stages remain labeled Historical / Superseded. Evidence: [existing Preview app record](preview-app-preparation.md). Infrastructure acceptance is not product completion.

## Audit and reuse matrix

| Area | Bilibili-specific: removed/replaced | Generic: retained |
| --- | --- | --- |
| input.ts / types | human-bilibili literal, BV regex, bvid, numeric-only author ID, danmaku, inferred video URL | Zod, byte/time limits, independent raw metrics, opaque IDs, source metadata, nullable date/link |
| normalization | hard-coded platform prefix and URL construction | explicit platform namespaces for content/author, source URL from verified input |
| trend.ts / entities.ts | platform and video-only presentation language | all numeric formulas, Character/IP/Alias/Candidate, Heat/Velocity/Potential/Confidence/Draw/lifecycle, Ranking/Planning/Brief |
| creator-center.tsx | BV extraction, UP labels, danmaku form, Bilibili scope, platform-specific sort dropdown | Creator UI, manual and JSON entry, preview/save, historical results, insufficient-history state, design tokens |
| creator.test.ts | BV generator and platform-specific fixtures | all prior behavioral scenarios converted to neutral synthetic local fixtures; platform isolation/security tests added |
| repository.ts / repository.test.ts | none; unknown input versions now fail closed | Owner read, SELECT + RPC-only append, CAS and bounded retries; no direct INSERT |
| API / Auth | no platform-specific API existed | existing Owner / origin / content-type / byte-limit protections unchanged |
| DB / migrations / DB types | no platform columns or constraints found | generic JSON artifact table, 3 indexes, append RPC, RLS, grants; original migrations unchanged |
| collectors / parsers / configuration / dependencies | no installed Bilibili collector, internal API, platform env var or configuration found | existing Next/React/Zod/Supabase/Vitest, no dependency changes |
| active docs / template | retired first-batch instructions and source-specific contract | neutral README, blank template, next-step boundary |
| historical evidence | not executable input and not current instructions | prior audit/SQL/acceptance facts retained; old input docs archived in [retired record](retired-bilibili-input.md) |

Search-First: searched existing repository, installed skill catalog and existing dependencies; bounded read-only research review confirmed Extend. No new external capability/library implemented. Existing Zod/native URL/crypto/Vitest are sufficient; no new package registry or GitHub search/install claimed this cleanup round. Prior library evaluation remains historical evidence.

## Data / compatibility

Read-only official Supabase query explicitly targeted independent Preview `xaqzeytphjbtzbrdvqbr`: SELECT count(*) FROM public.creator_observation_artifacts returned **0**. No keys or table contents printed. No Preview data writes or schema changes. No historical batch needed conversion.

Input version is creator-observation-v2. Normalization namespaces platform/content and platform/author as tuples. History comparison keys include platform. Unknown or retired stored versions stop reads and appends with UNSUPPORTED_HISTORY, without rewriting/deleting records. The old input format is no longer accepted.

Output version trend-v2 records changed identity/provenance structure; numeric rules and thresholds are unchanged. Views remain views; likes/favorites/comments/shares are separate recorded metrics and do not substitute for views. Confirmed 24h window requirement retained; uncertain-window handling is a future Adapter design gate, not implemented or mislabeled as 24h.

Source URLs may be null; only HTTPS without credentials/query/fragment is accepted. The importer neither visits links nor guesses stripped URLs. Unknown source platform in a blank template must be filled explicitly. Future browser-assisted provenance is not yet accepted as if implemented.

## Validation

- Full tests: 799 passed, 7 opt-in PostgreSQL tests skipped in ordinary run; the 7 database tests passed separately.
- Isolated local PostgreSQL: 7 passed. Covers RLS/grants, runtime read/RPC append, UPDATE/DELETE and other direct writes denied, idempotency/transaction behavior. Initial sandbox shared-memory denial resolved by approved isolated rerun; no remote DB writes.
- Numeric equivalence: loaded baseline HEAD input/entities/trend directly from Git in memory and compared new numeric outputs in 7 synthetic scenarios (normal, low sample, history gap, author flooding, missing views, viral outlier, unknown dates), each across 24h/3d/7d. All metrics/scores/rankings/stages identical. No legacy adapter files left in executable source and no fixture persisted remotely.
- Build: passed with approved font-download network access after sandbox fetch failure. No deployment.
- Typecheck and lint: PASS. Git diff --check: PASS.

Existing Preview deployment was not replaced. Therefore prior live acceptance remains historical evidence; this record does not claim the new local v2 code was exercised live on Preview. Generic code/RPC regression passed locally, Preview data remained untouched, Production fully untouched.

## Next step

Await user confirmation. Ready for Xiaohongshu Source Adapter **design/feasibility** work, not ready for live keyword collection: safe local trigger, logged-in Edge access, platform restrictions, fields, provenance and non-strict time windows still require verification. No new local component or Edge extension installed.

## Historical / Superseded — pre-checkpoint Git handoff

Branch: feature/creator-center-v1. HEAD: c274d304f434d0b15b413358902a91cd9362509b. Changes remain uncommitted for review. Pre-existing FIRST_BATCH.md edits and untracked Preview record were preserved (old first-batch content is archived). No commit, push, merge, tag or history rewrite.

## Accepted foundation checkpoint — 2026-09-11

User accepted cleanup and explicitly authorized commit, annotated tag and push of the current feature branch only. Checkpoint name: `creator-platform-neutral-foundation-v1.0`. The annotated tag resolves to the checkpoint commit; it marks platform-neutral foundation / Bilibili cleanup complete, not Creator product completion or live external-data acceptance.

Scope rechecked: only governance synchronization, retired source removal, platform-neutral Creator input, tests and documentation. No Xiaohongshu Adapter, local component, extension, migration, dependency/configuration change or frozen Center change.

Checkpoint validation: lint PASS; typecheck PASS; full tests 799 PASS (7 opt-in tests skipped); separate isolated PostgreSQL 7 PASS; build PASS; diff whitespace check PASS. No remote database writes. No main merge, Production changes or deployment command. The new branch/tag publication is authorized; its actual remote status must be verified after push, not inferred from this record.
