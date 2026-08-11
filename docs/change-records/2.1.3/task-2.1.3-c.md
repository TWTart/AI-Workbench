# Task 2.1.3-C Development Change Record

Status: Completed, pending human acceptance

Date: 2026-08-11

## Task Name

Deterministic GitHub AI Repository Classifier

## Objective

Implement the server-only deterministic classifier that consumes the frozen Semantic Contract and Taxonomy Registry without adding Growth, Ranking, Snapshot, Persistence, API, or UI behavior.

For one normalized Repository, the classifier:

- requires an explicit published Taxonomy version;
- normalizes bounded Repository name, description, topic, language, and Profile-attribution signals;
- evaluates immutable Taxonomy Rule IDs in Registry order;
- counts one match per Rule even when multiple terms match;
- aggregates Confidence using the frozen capped-sum policy;
- selects exactly one Primary Category by Confidence and Registry-order tie-break;
- returns every qualified Secondary Category in deterministic Registry order;
- returns an explicit unclassified empty set when no Category reaches the Primary threshold;
- emits only bounded Taxonomy-controlled matched-signal evidence;
- includes classifier and Taxonomy versions in every result.

## Milestone

2.1.3 — Repository Intelligence Layer

## Task ID

2.1.3-C

## Changed Files

None.

## Added Files

- `src/features/ai-intelligence-center/intelligence/classification/github-ai-classifier.ts`
- `src/features/ai-intelligence-center/intelligence/classification/github-ai-classifier.test.ts`
- `docs/change-records/2.1.3/task-2.1.3-c.md`

## Removed Files

None.

## Affected Layers

- Frontend Layer: None.
- API Layer: None.
- Service Layer: Added a pure deterministic classification service.
- Database Layer: None.
- Infrastructure Layer: None.
- Governance Documentation: Added this Change Record.

## Database Impact

None.

- Schema: unchanged.
- Database Types: unchanged.
- RPC contracts: unchanged.
- Migration history: unchanged.
- Persistence APIs: unchanged.
- Production/Preview data: unchanged.

## API Impact

None. The classifier has no Route Handler, browser entry point, RPC, external request, or Persistence integration.

## Architecture Impact

The Repository Intelligence flow now has an executable pure classification boundary:

```text
Frozen Repository Domain + Profile Attribution
↓
Frozen Taxonomy Registry
↓
Deterministic Classifier
↓
Versioned in-memory Classification Result
```

The classifier reads no database state, performs no network request, uses no process time, and does not manage lifecycle or publication.

## Security Impact

- Classifier is server-only.
- Input text and arrays are bounded before normalization.
- Unknown Taxonomy versions and Profile IDs fail through one stable error contract.
- Output evidence identifiers contain only trusted Taxonomy Rule terms, never raw Repository descriptions.
- Error messages do not include input data.
- No Token, credential, Service Role, database client, logging path, API, or UI entry point was introduced.

## Testing Result

- Classifier focused tests: 14 passed.
- Full Test Suite: 30 test files, 374 tests passed.
- TypeScript (`tsc --noEmit`): passed.
- ESLint: passed.
- Production Build: passed.
- `git diff --check`: passed.

Coverage includes Primary classification, multiple Categories, deterministic Primary tie-break, metadata-only classification, Profile/Category separation, case and separator normalization, explicit unclassified output, repeatability, no network calls, deep immutability, stable invalid-input errors, Profile validation, and credential-safe serialization.

## Known Limitations

- Classification quality has not yet been reviewed against production Repository data.
- Golden Fixture files defined by the Semantic Contract are not yet implemented as a separate durable fixture set.
- Profile Attribution remains a transient frozen B-3 Service result and is not available to asynchronous database-only classification.
- The classifier does not persist Category results.
- No classification timestamp is added; lifecycle time belongs to a later orchestration/persistence Task.
- No Growth, Ranking, Snapshot, Manifest, API, Scheduler, or UI capability is implemented.

## Commit Hash

- Classifier implementation: `8c4c999421c7fc52a134fd69a5009eadf41b7999`

## Rollback Method

Revert the implementation Commit while preserving history:

```text
git revert 8c4c999421c7fc52a134fd69a5009eadf41b7999
```

No database rollback, Type regeneration, RPC rollback, data repair, or production operation is required.

The separate documentation Commit that adds this Change Record may remain as audit history or be reverted independently if the Task is withdrawn.
