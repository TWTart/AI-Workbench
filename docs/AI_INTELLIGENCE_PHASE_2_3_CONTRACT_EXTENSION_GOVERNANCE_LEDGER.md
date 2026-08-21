# AI Intelligence Phase 2.3 Contract Extension Governance Ledger

Status: Active

Date: 2026-08-21

## Gate Ledger

| Gate | Status | Authorization boundary |
| --- | --- | --- |
| Phase 2.3 Contract Extension Design | Completed | Design and governance preparation only |
| Task 2.3-A Semantic Bundle v2 | Completed / Accepted / Frozen | Semantic Bundle identity, field matrix, ordering, serialization, digest, v1 compatibility, fail-closed rules |
| Task 2.3-B Registry Attribution v2 | Authorized / Not Started | Attribution contract, Registry v3 attribution mapping and provenance, validation, deterministic serialization/digest integration, compatibility tests, Change Record |
| Classifier Contract v2 | Not Started / Not Authorized in Task 2.3-B | Requires a separate Gate |
| Snapshot Contract v2 | Not Started / Not Authorized in Task 2.3-B | Requires a separate Gate |
| Manifest Contract v2 | Not Started / Not Authorized in Task 2.3-B | Requires a separate Gate |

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

## Task 2.3-B Authorized Boundary

Allowed:

- Registry Attribution v2 contract;
- Registry Profile v3 to Attribution mapping;
- Source Registry Version provenance;
- Attribution validation;
- deterministic serialization and digest integration;
- compatibility tests;
- Task 2.3-B Change Record.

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

The Registry v3 and classifier-compatibility draft changes that predate Task 2.3-A remain outside this governance sync. They must not be staged, modified, reset, stashed, discarded, or included in the Acceptance Commit.
