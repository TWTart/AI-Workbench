# AI Intelligence Phase 2.3 Contract Extension Governance Ledger

Status: Closed / Historical

Date: 2026-08-21

## Gate Ledger

| Gate | Status | Authorization boundary |
| --- | --- | --- |
| Phase 2.3 Contract Extension Design | Completed | Design and governance preparation only |
| Task 2.3-A Semantic Bundle v2 | Completed / Accepted / Frozen | Semantic Bundle identity, field matrix, ordering, serialization, digest, v1 compatibility, fail-closed rules |
| Task 2.3-B Registry Attribution v2 | Completed / Accepted / Frozen | Attribution contract, Registry v3 attribution mapping and provenance, validation, deterministic serialization/digest integration, compatibility tests, Change Record |
| Task 2.3-C Registry Signal Mapping v1 | Stopped Before Implementation | Enterprise-oriented extension route closed; no implementation Commit |
| Classifier Contract v2 | Cancelled in Phase 2.3 | Not implemented; must not be resumed by implication |
| Snapshot Contract v2 | Cancelled in Phase 2.3 | Not implemented; must not be resumed by implication |
| Manifest Contract v2 | Cancelled in Phase 2.3 | Not implemented; must not be resumed by implication |

## Task 2.3-A Traceability

- Contract: `docs/AI_INTELLIGENCE_PHASE_2_3_SEMANTIC_BUNDLE_V2_CONTRACT.md`
- Implementation Commit: `d0e9973d485e2b1a9db229e2fa66980800c71bd6`
- Original Change Record Commit: `ba572290b75760957f630c57496722a9d6258725`
- Change Record: `docs/change-records/2.3/task-2.3-a.md`
- Golden Bundle Digest: `4331f32c6b57ba1138204c96045545f023d034a7bba1b24e729bcaa6242fd10e`

The Implementation Commit above is the value verified from Git history. Historical Commit objects are not rewritten by this acceptance sync.

## Frozen Task 2.3-A Semantics

- `bundleVersion = github-ai-semantic-bundle-v2`
- Canonical Field Matrix is exact, all-required, and append-only.
- Canonical keys use the frozen lexicographic ordering.
- Canonical serialization is `github-ai-canonical-json-v1`.
- Digest is lowercase hexadecimal SHA-256 over the UTF-8 canonical JSON bytes.
- Historical v1 facts are not rewritten, re-digested, or supplied with invented Attribution.
- Unknown or unsupported Bundle/domain versions fail closed without fallback or aliasing.

## Task 2.3-B Traceability

- Contract: `docs/AI_INTELLIGENCE_PHASE_2_3_REGISTRY_ATTRIBUTION_V2_CONTRACT.md`
- Implementation Commit: `3daef132846de58af4708e543c76d6d036d5fc1f`
- Original Change Record Commit: `c4a0f9a49e510e81fe898515108395fc920aabfe`
- Change Record: `docs/change-records/2.3/task-2.3-b.md`
- Golden Attribution Digest: `340fd53cbadbe0d75c081d1ab3d7897d7d4467730dab46b2b979f7e01e2fb749`

The Commit values above were verified from Git history. Historical Commit objects are not rewritten by this acceptance sync.

## Frozen Task 2.3-B Semantics

- Registry Attribution v2 Contract and exact contract identity;
- Registry v3 provenance and Registry/Profile definition commitments;
- exact Registry v3 Profile allowlist and frozen declaration order;
- source Registry, Source Adapter, Source Artifact and execution provenance bindings;
- Profile/Page/Item attribution, `selectedFrom`, `matchedProfileIds`, and GitHub Repository ID identity rules;
- deterministic array ordering and canonical serialization;
- domain-separated lowercase hexadecimal SHA-256 digest and Golden Digest;
- v1 historical compatibility and unknown/unsupported-version fail-closed behavior.

These rules are append-only and cannot be modified in place. Any semantic change requires a separately authorized new contract version.

## Next Gate

There is no next Phase 2.3 Gate. Task 2.3-C and the remaining enterprise-oriented contract-extension route were stopped before implementation.

Personal Intelligence Engine Phase 3 planning is pending and is not authorized for implementation. Any useful future capability must be re-evaluated under `docs/PERSONAL_INTELLIGENCE_ENGINE_DEVELOPMENT_RULES.md` and the Personal Value Gate.

Not authorized:

- changes to Classifier v1, Snapshot v1, Manifest v1, or Ranking Algorithm v1;
- Classifier v2, Snapshot v2, or Manifest v2 implementation;
- Schema, Migration, Database Types, RPC, or Persistence API changes;
- Preview or Production data changes.

## Frozen Boundary

Unchanged:

- H-0 through H-5;
- B-1 through B-6;
- historical Semantic Bundle/v1 contract family;
- Classifier v1;
- Snapshot Contract v1;
- Manifest Contract v1;
- Ranking Algorithm v1;
- Owner Isolation;
- Browser Write Boundary;
- Release Tags;
- Production Supabase.

## Workspace Isolation

The Registry v3 and classifier-compatibility draft changes that predate Task 2.3-A remain outside this governance update. They were not staged, modified, reset, stashed, discarded, or merged. The uncommitted Task 2.3-C implementation file created after authorization was removed before any Commit when the route was stopped.
