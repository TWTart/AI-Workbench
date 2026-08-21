# Task 2.3-B Development Change Record

Status: Completed / Accepted / Frozen

Date: 2026-08-21

## Task Name

Registry Attribution v2

## Objective

Establish the append-only, deterministic Registry Attribution v2 evidence contract that binds Registry v3 acquisition results to the frozen Semantic Bundle v2, exact Registry/Profile definition commitments, real Profile/Page/Item attribution, B-3 selected-hit provenance, and an immutable Source Artifact digest without changing any v1 contract or database boundary.

## Milestone

Phase 2.3 — Contract Extension

## Task ID

2.3-B

## Dependencies

- Task 2.3-A Semantic Bundle v2: Completed / Accepted / Frozen.
- Registry v3 identity and definition commitments: referenced without modifying or committing the existing Registry v3 draft files.
- B-3 deterministic repository identity and selected-hit rules: reused as evidence semantics and not modified.
- Source Artifact v1 digest: accepted as an immutable provenance input and not rewritten.

## Added Files

- `docs/AI_INTELLIGENCE_PHASE_2_3_REGISTRY_ATTRIBUTION_V2_CONTRACT.md`
- `src/features/ai-intelligence-center/intelligence/attribution/github-ai-registry-attribution-v2.ts`
- `src/features/ai-intelligence-center/intelligence/attribution/github-ai-registry-attribution-v2.test.ts`
- `docs/change-records/2.3/task-2.3-b.md`

## Changed Files

None.

## Removed Files

None.

## Affected Layers

- Frontend Layer: None.
- API Layer: None.
- Service Layer: Added a server-only pure Attribution v2 factory, exact validator, canonical serializer, and SHA-256 digest boundary.
- Database Layer: None.
- Infrastructure Layer: None.
- Governance/Architecture Documentation: Added the authoritative Task 2.3-B contract and this Change Record.

## Attribution Contract

The contract records:

- exact Attribution v2 and Semantic Bundle v2 identities and Bundle digest;
- exact Registry v3 identity and Registry definition digest;
- Source Adapter v1 and Source Artifact v1 provenance with Source Artifact digest;
- normalized analysis time, execution identity, coverage status, bounded Profile summaries, and stable stop reasons;
- Profile definition digest and frozen zero-based Registry order for each executed Profile;
- repositories keyed only by positive GitHub Repository ID;
- actual `selectedFrom`, `matchedProfileIds`, and all accepted Profile/Page/Item hits.

The implementation imports no Registry v3 draft and introduces no second Client, Fetcher, Pagination, Deduplication, Rate Limit, Retry, or persistence path.

## Determinism and Digest Impact

The implementation freezes these array orders:

- Profile summaries by Registry v3 declaration order;
- Repository evidence by GitHub Repository ID ascending;
- matched Profile IDs by Registry order;
- hits by `(profileOrder, page, itemOrder)` ascending.

Attribution digest input is the domain-separated UTF-8 canonical JSON envelope excluding the digest field itself:

```text
AIWB:github-registry-attribution:v2\n
+ canonical Attribution v2 JSON
```

The output is a 64-character lowercase SHA-256 digest. The Golden Digest is:

```text
340fd53cbadbe0d75c081d1ab3d7897d7d4467730dab46b2b979f7e01e2fb749
```

The Source Artifact digest is a one-way attribution input. Attribution v2 does not rewrite Source Artifact v1 and does not replace or recalculate Snapshot v1 or Manifest v1 digests.

## Database Impact

None.

- Database Schema: unchanged.
- Database Types: unchanged.
- Migration history: unchanged.
- RPC contracts: unchanged.
- Persistence API: unchanged.
- Preview data: unchanged.
- Production data: unchanged.

## API Impact

None. No API route, browser DTO, RPC, public export boundary, Dashboard contract, or write entry was added.

## Architecture Impact

Task 2.3-B adds one evidence contract between Registry v3 acquisition facts and later separately authorized Phase 2.3 semantic work. It preserves real acquisition attribution and definition commitments without treating Search Profiles as Categories and without implementing Classification, Snapshot, Manifest, Ranking, or Publication behavior.

All version dispatch is exact and fail closed. Registry v1 IDs, unknown v3 IDs, future Registry versions, unknown Bundle/domain versions, invalid commitments, missing/extra fields, and digest mismatches cannot be coerced into v2.

## Security Impact

The new implementation is `server-only`, pure, read/write-free, and credential-free. It rejects extra, hidden, accessor, symbol, prototype-defined, missing, unsupported, and malformed values.

Stable errors contain only a fixed code and message. GitHub Tokens, Authorization Headers, Service Role credentials, raw queries, raw GitHub bodies, database errors, credentials, and sensitive payloads cannot enter the exact contract or error serialization.

Owner Isolation, Service Role boundaries, and Browser Write boundaries remain unchanged because Task 2.3-B adds no database or browser integration.

## v1 Compatibility Impact

Historical v1 data remains unchanged and reproducible:

- no v1 payload, row, or byte sequence is rewritten;
- no existing v1 digest is recomputed;
- no missing historical attribution or definition commitment is invented;
- no Registry v3 Profile ID is disguised as a Registry v1 Profile ID;
- v1 Classifier, Snapshot, Manifest, Ranking, H, and B validators and behavior remain untouched.

## Testing Result

- Task 2.3-B focused tests: 1 file, 17 tests passed.
- Full Test Suite: 60 files, 705 tests passed.
- TypeScript (`tsc --noEmit`): passed.
- ESLint: passed.
- Production Build: passed; all existing application and API routes compiled successfully.
- `git diff --check`: passed for the Task files and staged implementation.
- Production/Preview database writes: not performed.

Focused coverage includes exact version/provenance binding, frozen Registry/Profile commitments, canonical ordering, order-independent digest output, Golden Digest, Source Artifact digest binding, v1/unknown Profile fail-closed behavior, real selected-hit validation, attribution/Profile set agreement, duplicate rejection, coverage consistency, tamper detection, credential-safe errors, and deep immutability.

## Existing Workspace Change Isolation

The following pre-existing Registry v3 and compatibility draft work was not modified for Task 2.3-B and was excluded from both Task commits:

- `src/features/ai-intelligence-center/ingestion/github-multi-profile-acquisition-service.test.ts`
- `src/features/ai-intelligence-center/ingestion/github-search-profile-registry.test.ts`
- `src/features/ai-intelligence-center/ingestion/github-search-profile-registry.ts`
- `src/features/ai-intelligence-center/ingestion/github-search-profile-classifier-compatibility.test.ts`
- `src/features/ai-intelligence-center/ingestion/github-search-profile-classifier-compatibility.ts`
- `src/features/ai-intelligence-center/ingestion/github-search-profile-registry-v3.ts`

No reset, stash, deletion, discard, or automatic merge was performed.

## Known Limitations

- Registry Attribution v2 is a pure in-memory contract and is not connected to persistence or publication.
- Registry Signal Mapping, Classifier v2, Snapshot v2, and Manifest v2 are not implemented.
- The contract supports only the exact Registry v3 and Semantic Bundle v2 commitments. A future definition or version requires a new append-only contract/Bundle authorization.
- Historical v1 facts without complete definition commitments remain historically incomplete and cannot be promoted to Attribution v2.
- Payload capacity is bounded in memory, but no new database capacity or Source Artifact persistence change is authorized by this Task.

## Frozen Boundary Impact

Unchanged:

- Semantic Bundle v1 and frozen Semantic Bundle v2;
- Classifier v1;
- Snapshot Contract v1;
- Manifest Contract v1;
- Ranking Algorithm v1;
- H-0 through H-5;
- B-1 through B-6;
- Database Schema, Database Types, Migration, RPC, and Persistence API;
- Owner Isolation, Service Role, Browser Write, and Legacy Compatibility boundaries;
- Preview/Production data, Production Supabase, and all Release Tags.

## Commit Hash

- Registry Attribution v2 implementation: `3daef132846de58af4708e543c76d6d036d5fc1f`.
- Original Change Record: `c4a0f9a49e510e81fe898515108395fc920aabfe`.
- Acceptance Governance Commit: the documentation commit that records this section; its immutable hash is reported in the Task 2.3-B Acceptance Governance Sync Report.

## Acceptance Status

- Implementation: Completed.
- Human acceptance: Completed on 2026-08-21.
- Freeze: Completed for the Registry Attribution v2 Contract, Registry Provenance Model, Version Binding Rules, Serialization Rules, Digest Rules, and v1 Compatibility.
- No next Gate is started or authorized by this record.

## Rollback Method

Revert the implementation Commit while preserving history:

```text
git revert 3daef132846de58af4708e543c76d6d036d5fc1f
```

The separate documentation Commit that introduces this Change Record can be reverted independently. No database rollback, Migration reversal, Type regeneration, RPC rollback, data repair, Release Tag change, or environment repair is required.
