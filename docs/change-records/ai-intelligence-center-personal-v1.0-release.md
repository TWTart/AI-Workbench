# AI Intelligence Center Personal v1.0 Release Record

## Status

Completed / Accepted / Frozen

## Scope

- Owner-only GitHub AI category dashboard.
- Eight fixed categories: `agent`, `llm`, `coding_ai`, `image_ai`, `video_ai`, `audio_ai`, `framework`, `developer_tools`.
- Top 10 per category, or the actual result count when fewer than 10 real candidates exist.
- Stars, forks, language, repository updated time, ranking score, snapshot date, and basic ranking change.
- Daily Published Snapshot through the existing Vercel Cron and frozen Pipeline.
- Historical Snapshot query through the read-only Dashboard API.

Global Top 100, Phase 3 engine implementation, Finance Intelligence, Creator Intelligence, enterprise governance, new registry versions, and new contract versions are excluded.

## Production Migration

The existing Phase 2 migration chain from `202608100001` through `202608130003` was applied to Production in repository order inside one transaction. No migration file, schema design, database type, RPC contract, or persistence contract was changed.

Verification:

- Required Phase 2 tables exist.
- RLS enabled on all seven checked operational tables.
- Claim RPC execution is denied to `anon` and `authenticated`, and allowed only to `service_role`.
- Existing Hospital and legacy AI Discovery tables remain unchanged.

## Production Pipeline

- Deployment：`dpl_7dQwgYP1guRhpD5SAy2NdkQgxcZn`
- Production URL：`https://ai-workbench-sooty.vercel.app`
- Claim：`89b0e85f-bed9-4c41-b3e9-45e04754ba35` / succeeded
- Ingestion Run：`d2ba6b89-c827-4dbd-9613-849e1a84247d` / succeeded
- Manifest：`e9907fc1-374c-48cb-9554-23ea34d09a9f` / published / complete / eligible
- Snapshot：`affec673-34f5-462b-9706-d5b84bd210a5`
- Snapshot Digest：`4a1623f5902eaced0d2ddf0e2ce812e1894be3f926db1f9619f4bb0ed9a13c4d`
- Repository / Metrics：679 / 679
- Source Artifacts：1

## Dashboard Acceptance

- Agent：10
- LLM：9
- Coding AI：10
- Image AI：10
- Video AI：10
- Audio AI：3
- Framework：2
- Developer Tools：5

Both Rankings and Snapshots APIs returned HTTP 200. The Production Dashboard displayed real Published Snapshot data and preserved the Loading, Empty, Error, and ranking-change contracts already covered by the accepted UI/API tests.

## Validation

- Test files：62 passed
- Tests：724 passed
- TypeScript：PASS
- ESLint：PASS
- Production Build：PASS
- `git diff --check`：PASS

## Frozen Boundary

Unchanged:

- H-0～H-5
- B-1～B-6
- `github_ai_rankings`
- `ai_discovery_snapshots`
- Ranking Algorithm
- Snapshot Contract
- Manifest Contract
- Classifier and Category Projection contracts
- Owner Isolation
- Browser Write Boundary
- Legacy Compatibility Boundary

## Release

- Tag：`ai-intelligence-center-personal-v1.0`
- Type：Annotated Tag
- AI module development stops after this freeze.
- Hospital Center work requires separate human authorization.
