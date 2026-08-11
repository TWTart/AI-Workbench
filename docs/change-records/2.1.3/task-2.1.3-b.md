# Task 2.1.3-B Development Change Record

Status: Completed, pending human acceptance

Date: 2026-08-11

## Task Name

GitHub AI Taxonomy Registry

## Objective

Implement the append-only, server-only Taxonomy Registry for Milestone 2.1.3 without implementing classification or modifying a frozen application or database boundary.

The Registry defines:

- explicit version `github-ai-taxonomy-v1`;
- the six frozen Category slugs in deterministic Registry order;
- bounded immutable Rule IDs, Signal types, match modes, terms, and weights;
- a deterministic Confidence aggregation policy for the future classifier;
- Primary and Secondary qualification policy;
- unclassified as an empty non-persisted Category set;
- bounded matched-signal storage policy;
- Search Profile attribution as a discovery signal that cannot qualify a Category on its own.

## Milestone

2.1.3 — Repository Intelligence Layer

## Task ID

2.1.3-B

## Changed Files

None.

## Added Files

- `src/features/ai-intelligence-center/intelligence/taxonomy/github-ai-taxonomy-contract.ts`
- `src/features/ai-intelligence-center/intelligence/taxonomy/github-ai-taxonomy-v1.ts`
- `src/features/ai-intelligence-center/intelligence/taxonomy/github-ai-taxonomy-registry.ts`
- `src/features/ai-intelligence-center/intelligence/taxonomy/github-ai-taxonomy-registry.test.ts`
- `docs/change-records/2.1.3/task-2.1.3-b.md`

## Removed Files

None.

## Affected Layers

- Frontend Layer: None.
- API Layer: None.
- Service Layer: Added a server-only immutable Taxonomy configuration boundary.
- Database Layer: None.
- Infrastructure Layer: None.
- Governance Documentation: Added this Change Record.

## Database Impact

None.

- Schema: unchanged.
- Database Types: unchanged.
- RPC contracts: unchanged.
- Migration history: unchanged.
- Production/Preview data: unchanged.

## API Impact

None. No browser API, internal API, RPC, Persistence API, or external request behavior was added or modified.

## Architecture Impact

The Repository Intelligence Layer now has a versioned configuration boundary between frozen GitHub discovery and the future classifier:

```text
Search Profile Attribution
↓ one bounded signal only
Immutable Taxonomy Registry
↓ future input
Classifier (not implemented)
```

The Registry publishes immutable data and lookup functions only. It does not accept Repository input and does not execute matching, Confidence calculation, Primary selection, or persistence.

## Security Impact

- Registry is server-only.
- All terms and rules are trusted source-controlled configuration.
- Search Profile attribution is restricted to known typed Profile IDs.
- Matched-signal policy forbids raw GitHub queries and raw Repository text.
- No Token, credential, Service Role access, database client, log, API, or UI path was introduced.

## Testing Result

- Taxonomy Registry focused tests: 9 passed.
- Full Test Suite: 29 test files, 360 tests passed.
- TypeScript (`tsc --noEmit`): passed.
- ESLint: passed.
- Production Build: passed.
- `git diff --check`: passed.

Coverage includes version selection, unknown-version rejection, stable six-Category order, deep immutability, Profile/Category separation, Rule ID uniqueness, policy semantics, unclassified representation, and raw-query exclusion.

## Known Limitations

- No classifier or Repository matching is implemented.
- Registry rule quality has not yet been evaluated against classifier Golden Fixtures or production Repository data.
- No Confidence is calculated at runtime.
- No Primary or Secondary Category is selected at runtime.
- No Growth, Ranking, Snapshot, Manifest, Persistence, API, or UI capability is added.
- Search Profile attribution remains transient under the frozen Task 2.1.2-B contract.
- Taxonomy v1 is the only published version; a semantic change requires a new append-only Registry module and version.

## Commit Hash

- Taxonomy Registry implementation: `09e2c9c783b3d67432e5d8064aa049ece926c1a7`

## Rollback Method

Revert the implementation Commit while preserving history:

```text
git revert 09e2c9c783b3d67432e5d8064aa049ece926c1a7
```

No database rollback, Type regeneration, RPC rollback, data repair, or production operation is required.

The separate documentation Commit that adds this Change Record may remain as audit history or be reverted independently if the Task is withdrawn.
