# Task 2.1.3-A Development Change Record

Status: Completed, pending human acceptance

Date: 2026-08-11

## Task Name

Intelligence Semantic Contract Freeze

## Objective

Freeze the cross-layer semantics that later Milestone 2.1.3 Repository Intelligence Sub Tasks must implement, without implementing runtime behavior or changing a frozen application or database boundary.

The contract fixes:

- independent append-only Semantic, Search Profile, Taxonomy, Algorithm, and Score Breakdown version domains;
- canonical analysis input, candidate universe, and fixed analysis time;
- future Analysis Manifest modes, statuses, terminal-time invariants, idempotency, and same-date rerun behavior;
- Category, Primary/Secondary, unclassified, Rule ID, and bounded matched-signal semantics;
- Growth availability, baseline selection, multi-day normalization, and counter-decrease behavior;
- Ranking eligibility, transforms, normalization, weights, missing-Growth behavior, activity decay, precision, and stable tie-break;
- Snapshot validation, canonical digest, last-known-good, and Partial Coverage publication rules;
- Golden Fixture format and required deterministic cases;
- security and Frozen Boundary constraints.

## Milestone

2.1.3 — Repository Intelligence Layer

## Task ID

2.1.3-A

## Sub Tasks

This Task is one documentation-only semantic freeze unit. It does not contain implementation Sub Tasks.

## Changed Files

None.

## Added Files

- `docs/AI_INTELLIGENCE_MILESTONE_2_1_3_SEMANTIC_CONTRACT.md`
- `docs/change-records/2.1.3/task-2.1.3-a.md`

## Removed Files

None.

## Affected Layers

- Frontend Layer: None.
- API Layer: None.
- Service Layer: Future semantic requirements documented; no Service code changed.
- Database Layer: None.
- Infrastructure Layer: None.
- Governance/Architecture Documentation: Added the Milestone 2.1.3 semantic source of truth and this Change Record.

## Database Impact

None.

- Database Schema: unchanged.
- Database Types: unchanged.
- RPC contracts: unchanged.
- Migration history: unchanged.
- Preview/Production data: unchanged.

The contract discusses future Manifest and publication semantics but does not authorize or implement their database design.

## API Impact

None. No browser API, internal API, external API contract, RPC signature, or Persistence API was added or modified.

## Architecture Impact

The documentation adds an authoritative semantic layer between the approved Milestone 2.1.3 Architecture Plan and later implementation Tasks. Future implementations must conform to versioning, time, missing-data, determinism, lifecycle, digest, publication, and security semantics rather than choosing them locally.

No runtime architecture or dependency direction changed.

## Security Impact

No runtime security boundary changed.

The contract explicitly requires future Manifests, matched signals, Score Breakdowns, fixtures, errors, and DTOs to exclude GitHub Tokens, Authorization Headers, Service Role credentials, raw upstream bodies, raw database errors, private Owner identifiers, and unbounded untrusted text.

## Legacy Compatibility Impact

None. Legacy AI Discovery storage, readers, APIs, and UI were not modified.

## Testing Result

Verification after the semantic contract implementation Commit:

- Full Test Suite: 28 test files, 351 tests passed.
- TypeScript (`tsc --noEmit`): passed.
- ESLint: passed.
- `git diff --check`: passed.
- Documentation scope review: passed; the implementation Commit adds one documentation file only.
- Production Build: not run because this Task changes documentation only and does not affect runtime or build inputs.

## Known Limitations

- No Taxonomy Registry or classification rules are implemented.
- No classifier is implemented.
- No Growth calculator is implemented.
- No Ranking engine or Score Breakdown implementation is provided.
- No canonicalization or digest code is implemented.
- No Analysis Manifest Schema, Migration, Types, Persistence, or Recovery service is implemented.
- No Category or Ranking publication integration is implemented.
- No Snapshot publication, Scheduler, API, or UI is implemented.
- Golden Fixture structure and required cases are frozen, but fixture data and executable tests belong to later authorized Tasks.
- Batch Repository/Metrics query and canonical input reconstruction remain behind the separate Frozen Boundary authorization gate defined in the Implementation Breakdown.

## Commit Hash

- Semantic Contract implementation: `f21b488e3cfbaacf473b9939d211dc0a313044d9`

## Rollback Method

Revert the semantic contract implementation while preserving history:

```text
git revert f21b488e3cfbaacf473b9939d211dc0a313044d9
```

No database rollback, data repair, RPC rollback, Type regeneration, or production operation is required.

The separate documentation Commit that adds this Change Record may remain as audit history or be reverted independently if the Task is withdrawn.
