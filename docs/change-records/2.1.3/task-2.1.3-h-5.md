# Task 2.1.3-H-5 Development Change Record

Status: Completed / Accepted

Date: 2026-08-11

## Task Name

End-to-End Intelligence Persistence Integration

## Objective

Connect the frozen Repository Intelligence domain pipeline to the accepted H-3/H-4 Persistence boundary through one server-only Integration Coordinator:

- use one explicit Analysis Context for Classification, Growth, Ranking, Snapshot, and Manifest generation;
- persist the immutable Snapshot through H-3;
- create or reuse the Owner-scoped running Manifest through H-3;
- finalize only through the H-4 Shadow/Publish transaction commands;
- confirm the authoritative Manifest state by readback;
- read Last Known Good only through the H-4 query;
- preserve H-4 Recovery Required semantics without adding automatic Recovery, scheduling, API, or UI behavior.

## Milestone

2.1.3 — Repository Intelligence Layer

## Task ID

2.1.3-H-5

## Dependencies

- Governance synchronization: `2e8aa4aa5ba07c8ef3a4763dac50c07066bb0f4b`
- H-3 Base Persistence Repository: `5c53b1fe338e076b0a1a92d93e61f2eab9cc6db7`
- H-4 Lifecycle / Transaction / Recovery: `83f27f932ead5326b67a401e09fb5bc88866aa39`
- Frozen Semantic, Taxonomy, Classifier, Growth, Ranking, Snapshot, and Manifest Contracts

## Changed Files

None.

## Added Files

- `src/features/ai-intelligence-center/services/github-intelligence-persistence-integration-service.ts`
- `src/features/ai-intelligence-center/services/github-intelligence-persistence-integration-service.test.ts`
- `docs/change-records/2.1.3/task-2.1.3-h-5.md`

## Removed Files

None.

## Affected Layers

- Frontend Layer: None.
- API Layer: None; no Route Handler, browser command, or public write interface was added.
- Service Layer: Added the H-5 Integration Coordinator and its stable internal result/error contracts.
- Database Layer: None; H-5 only calls the accepted H-3/H-4 Repository APIs.
- Infrastructure Layer: None; no Scheduler, Cron, Queue, Worker, or deployment operation was added.
- Governance Documentation: Added this Change Record.

## Integration Architecture

```text
Trusted Owner-scoped Ingestion source identity
+ deterministic candidate universe
+ one explicit Analysis Context
↓
Frozen Classifier
↓
Frozen Growth Calculator
↓
Frozen Ranking Engine
↓
Frozen Ranking Snapshot Contract
↓
Frozen Publication Manifest Contract
↓
H-3 idempotent Snapshot Repository
↓
H-3 running Manifest Repository
↓
H-4 fixed Shadow / Publish transaction
↓
H-3 authoritative Manifest readback
↓
H-4 Last Known Good query
```

The Coordinator contains no duplicate Classification, Growth, Ranking, Digest, Manifest validation, lifecycle, transaction, Recovery, or Last Known Good algorithm. Its responsibility is validation of the integration request, call ordering, deterministic mode selection, terminal confirmation, and stable error mapping.

## Unified Analysis Context

One request supplies the complete immutable version/time tuple:

- Semantic Contract version;
- Search Profile Registry version;
- Taxonomy version;
- Classifier version;
- Growth version, represented by the frozen Semantic Contract version that owns current Growth semantics;
- Ranking and Algorithm version;
- Snapshot version;
- Manifest version;
- `analysisAt` and derived `analysisDate`.

Lifecycle `startedAt` and `finishedAt` are explicit inputs. The Coordinator does not read the process clock, network order, a random value, or browser-selected versions.

## Coverage and Publication Result

- `complete + eligible` uses the H-4 Published transaction.
- `partial + shadow_only` uses the H-4 Shadow transaction.
- `complete + blocked` uses the H-4 Shadow transaction and cannot publish.
- Publication eligibility remains distinct from actual lifecycle status.
- Partial and blocked results cannot replace Last Known Good.

## Idempotency Result

- The Snapshot is first persisted through the H-3 Owner-plus-Digest idempotency boundary.
- The frozen Manifest identity is queried before creation so an existing terminal or running Manifest is reused.
- An identical terminal replay is delegated to the H-4 idempotent transaction contract.
- Identical input produces the same input and Snapshot Digests and does not create a duplicate Snapshot or Published Manifest.
- Same-date different-Digest publication remains rejected by H-4; H-5 does not implement last-write-wins or supersession.

## Failure and Recovery Result

- Classification, Growth, Ranking, Snapshot validation, and Manifest validation failures stop before Persistence.
- Snapshot persistence failure occurs before Manifest creation.
- Manifest creation failure returns a stable sanitized Integration error.
- A definite H-4 finalization failure attempts only the authorized H-4 failed transition.
- An uncertain H-4 response is checked through authoritative Manifest readback.
- A confirmed terminal result is returned without repeating or damaging history.
- An unresolved finalization exposes only a safe Manifest ID and `recoveryRequired = true`.
- No automatic Recovery is invoked; the accepted H-4 explicit Recovery Service remains the recovery path.

## Last Known Good Result

The Coordinator does not implement Last Known Good selection. After terminal confirmation it calls `getLatestPublishedGithubAiSnapshot()` and returns only a bounded ID/Digest summary. Failed, Shadow, blocked, and running attempts do not replace the H-4-selected Published result.

## API Impact

New internal server-only API:

- `GithubAiIntelligencePersistenceIntegrationService.run(...)`
- `integrateGithubAiIntelligencePersistence(...)`

No external HTTP API, RPC, browser DTO, Scheduler entry point, or UI interface was added.

## Database Impact

None.

- No Schema change.
- No Database Types change.
- No RPC change.
- No Migration.
- No Production, Preview, or local database write was performed by the H-5 tests.

## Security Impact

- The Coordinator is marked `server-only`.
- It accepts no Owner ID, Token, Authorization Header, raw Search Query, database credential, or generic persistence patch.
- Owner identity and Service Role remain confined to the existing H-3/H-4 Repository boundary.
- The Coordinator contains no Supabase client, `.from()` call, `.rpc()` call, SQL, or direct table access.
- Stable Integration errors expose no upstream error message, raw database error, SQL, Token, Authorization Header, credential, raw Query, or sensitive Payload.
- Recovery uncertainty exposes only the stable error code, safe Manifest ID, and `recoveryRequired` flag.
- No browser write path or public execution surface was added.

## Testing Result

- H-5 focused tests: 1 file, 24 tests passed.
- H-1 through H-5 focused regression: 7 files, 87 tests passed.
- Full Test Suite: 39 files, 513 tests passed.
- TypeScript (`tsc --noEmit`): passed.
- ESLint: passed.
- Production Build: passed.
- `git diff --check`: passed.

H-5 coverage includes complete Published flow, Snapshot persistence, running Manifest creation, atomic finalization, authoritative readback, Partial and blocked Shadow flow, Snapshot/Manifest idempotency, same-date different-Digest rejection, Classification/Growth/Ranking/Snapshot/Manifest failures, persistence and Manifest creation failures, definite and uncertain transaction failures, sustained database failure, Recovery Required propagation, Last Known Good preservation, Owner mismatch rejection, server-only boundary verification, and raw error sanitization.

No Production database write test was performed.

## Known Limitations

- H-5 is a trusted server-side callable service only; no Scheduler, Cron, Queue, Worker, API Route, or UI invokes it.
- Candidate Repository history, Profile attribution, and lifecycle timestamps must be supplied by a trusted server-side caller; H-5 does not reconstruct a canonical candidate universe from general database history.
- Growth currently uses the frozen Semantic Contract version as its explicit Analysis Context version because the accepted Growth Contract has no independent version domain.
- Recovery remains explicit and must be invoked after the database recovers when `recoveryRequired = true`.
- Same-date supersession remains unsupported.
- Last Known Good contains only new Snapshot/Manifest history; there is no legacy backfill or dual write.
- `github_ai_rankings` remains an unchanged compatibility projection and is not written by H-5.

## Frozen Boundary Impact

Preserved without modification:

- H-1 Schema semantics and JSONB tables;
- H-2 Database Types;
- H-3 Base Repository contract;
- H-4 capacity, lifecycle, transaction, Last Known Good, and Recovery contracts;
- `github_ai_rankings` and `ai_discovery_snapshots`;
- Ingestion Engine and B-1 through B-6;
- Taxonomy, Classifier, Growth, Ranking Algorithm, Snapshot Contract, and Manifest Contract;
- Owner Isolation, Service Role server-only boundary, browser write boundary, Token Security, and legacy compatibility boundary.

No new Tag was created.

## Commit Hash

- H-5 implementation: `63be8d85c9acd738a10c1159673c7561498e5cb9`
- Original H-5 Change Record: `121b7f01969e1f311c7976eed4976feffe74ee8b`

## Rollback Method

Revert the H-5 implementation Commit while preserving history:

```text
git revert 63be8d85c9acd738a10c1159673c7561498e5cb9
```

This removes only the Integration Coordinator and its H-5 tests. H-1 through H-4 Schema, Types, Repositories, RPCs, lifecycle history, immutable Snapshots, Published Manifests, and Last Known Good remain unchanged.

The separate documentation Commit that adds this Change Record may remain as audit history or be reverted independently if H-5 is withdrawn.

## Final Audit and Freeze Status

- H-5 remains Completed / Accepted.
- Final Audit Remediation Round 1 closed P1-1 Owner Isolation and P1-2 transaction-owned Snapshot persistence.
- Final Audit Round 2 passed with no remaining Release Blocker.
- Task 2.1.3-H Freeze is separately authorized and its Tag is created only by the dedicated Freeze task; Scheduler, API, UI, and the next Milestone remain unauthorized.
