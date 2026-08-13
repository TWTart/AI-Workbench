# Task 2.2.3 Source Artifact Persistence Development Change Record

Status: Completed / Accepted

Date: 2026-08-13

## Task Name

Task 2.2.3 Source Artifact Persistence Implementation

## Objective

Add an immutable, Owner-scoped persistence boundary for the exact trusted GitHub Source Adapter evidence envelope. Preserve Source identity, collection/observation time, Adapter and Registry versions, canonical payload digest, bounded acquisition metadata, candidate universe, Profile Attribution, Rate Limit evidence, and the authoritative Scheduler Execution Claim reference before Pipeline normalization validation proceeds.

## Milestone

Phase 2.2 — AI Intelligence Data Pipeline

## Task ID

2.2.3

## Dependencies

- Task 2.2.1 GitHub Source Adapter: Completed / Accepted.
- Task 2.2.2 Claim Control Plane: Completed / Accepted.
- Task 2.2.2 Scheduler Runtime: Completed / Accepted.
- Task 2.2.2 Pipeline Execution: Completed / Accepted.
- H-0 through H-5 and B-1 through B-6: frozen and reused without modification.

## Sub Tasks

- Immutable Source Artifact v1 contract and canonical digest generation.
- Additive Owner-scoped Source Artifact Schema, capacity constraint, indexes, RLS, and least-privilege grants.
- Database Types synchronization for the new table only.
- Insert-or-verify Source Artifact Repository with Owner-scoped read methods.
- Pipeline Execution v2 integration between Source acquisition and normalization validation.
- Focused artifact, repository, Migration, security, capacity, and Pipeline regression tests.

## Added Files

- `supabase/migrations/202608130003_github_ai_ingestion_source_artifacts.sql`
- `src/features/ai-intelligence-center/sources/github-source-artifact.ts`
- `src/features/ai-intelligence-center/sources/github-source-artifact.test.ts`
- `src/features/ai-intelligence-center/repositories/github-source-artifact-repository.ts`
- `src/features/ai-intelligence-center/repositories/github-source-artifact-repository.test.ts`
- `src/lib/supabase/github-ai-ingestion-source-artifacts-migration.test.ts`
- `docs/change-records/2.2/task-2.2.3.md`

## Changed Files

- `src/lib/supabase/database.types.ts`
- `src/features/ai-intelligence-center/services/github-pipeline-execution-service.ts`
- `src/features/ai-intelligence-center/services/github-pipeline-execution-service.test.ts`

## Removed Files

None.

## Affected Layers

- Frontend Layer: None.
- API Layer: None; no HTTP, browser, Dashboard, Cron, Queue, or Worker entry was added.
- Service Layer: Added Source Artifact construction, immutable Repository operations, and the Pipeline persistence step.
- Database Layer: Added one independent table, constraints, indexes, RLS/grants, and synchronized Types through one forward-only Migration.
- Infrastructure Layer: None; no Scheduler trigger, Cron, Queue, Worker, deployment, or environment change.
- Documentation Layer: Added this Development Change Record.

## Artifact Data Model

New table: `github_ai_ingestion_source_artifacts`.

Persisted identity and evidence:

- Owner ID;
- authoritative `execution_claim_id`;
- Artifact version;
- Source identifier and Source Adapter version;
- Search Profile Registry version;
- canonical collected/observation timestamp;
- Coverage status and candidate count;
- SHA-256 payload Digest;
- safe acquisition metadata JSONB;
- exact allowlisted Source Artifact payload JSONB;
- audit creation timestamp.

The database enforces one Artifact per Owner/Execution Claim, one Owner-scoped payload Digest, a composite Owner-consistent Claim foreign key, safe Source/Coverage/Version/Digest forms, an object payload, a 16 MiB JSONB storage boundary, and scalar/metadata/payload consistency. It grants Service Role only `SELECT` and `INSERT`; no update, delete, generic patch, or browser policy exists.

## Persistence Flow

```text
GitHub Source Adapter Result
↓ allowlist + structural consistency validation
Source Artifact v1 canonical payload
↓ canonical JSON + SHA-256
Owner-scoped insert-or-verify Repository
↓
github_ai_ingestion_source_artifacts
```

The Repository first reads by authoritative Execution Claim and Digest. Exact duplicates return the existing immutable row. Different evidence for the same Execution or conflicting Digest identity is rejected; no last-write-wins, update, delete, or implicit overwrite is available.

## Pipeline Integration

Pipeline Execution advances to `github-ai-pipeline-execution-v2` while retaining the exported v1 identifier for historical traceability. The stable flow becomes:

```text
Claim validation
↓
GitHub Source acquisition
↓
Source Artifact persistence
↓
Normalization validation
↓
Ranking preparation
↓
Snapshot / Manifest generation interfaces
↓
Claim finalization
```

Artifact persistence failure stops the Pipeline before normalization/ranking preparation, fails the active Claim through Scheduler Runtime, and returns a stable credential-safe error. The Pipeline contains no direct SQL, `.from()`, `.rpc()`, or Claim table write.

## Digest and Version Strategy

- Artifact version: `github-ai-source-artifact-v1`.
- Source version: frozen Source Adapter version `github-ai-source-adapter-v1`.
- Registry version: copied and validated against the append-only trusted Search Profile Registry.
- Digest: lowercase SHA-256 of canonical JSON with recursively sorted object keys and preserved array order.
- Digest input includes Artifact/Source/Registry versions, canonical collected time, normalized Execution Claim identity, all safe acquisition metadata, candidate order, Repository/Metrics evidence, and Profile Attribution.
- Unknown object properties are not copied. Token, Authorization Header, raw Query, upstream Body, and raw errors cannot enter the Artifact payload through this contract.

## Database Impact

Migration:

- `supabase/migrations/202608130003_github_ai_ingestion_source_artifacts.sql`

Added only:

- table `github_ai_ingestion_source_artifacts`;
- Owner and Owner-consistent Execution Claim foreign keys;
- Owner/Execution and Owner/Digest unique constraints;
- source, version, coverage, count, Digest, JSONB shape, payload consistency, and capacity checks;
- two bounded Owner-scoped read indexes;
- RLS enablement and Service Role `SELECT/INSERT` grants.

No existing table, column, constraint, index, RLS policy, grant, function, or RPC was altered. No Preview or Production database write was performed.

## API Impact

Added an internal server-only Source Artifact Repository API:

- `persistGithubAiSourceArtifact()`;
- `findGithubAiSourceArtifactById()`;
- `findGithubAiSourceArtifactByDigest()`;
- `findGithubAiSourceArtifactByExecutionClaimId()`.

No public, browser, Dashboard, HTTP, or existing RPC contract changed.

## Security Impact

- Artifact creation and persistence are `server-only`.
- Owner ID is obtained from trusted server configuration, not caller input.
- `(execution_claim_id, owner_id)` must reference the same Owner's authoritative Claim at database level, including for Service Role writes.
- Browser roles receive no table grants or RLS policies.
- Service Role receives only the new table's minimum immutable `SELECT/INSERT` capability.
- Raw database errors and credentials are converted to stable errors.
- Unknown/credential-bearing properties are excluded by explicit allowlisting.

## Frozen Boundary Impact

Preserved without modification:

- H-0 through H-5;
- B-1 through B-6;
- `github_ai_rankings`;
- `ai_discovery_snapshots`;
- Ranking Algorithm;
- Snapshot Contract;
- Manifest Contract;
- existing RPC contracts;
- existing Persistence APIs;
- Claim Control Plane and Scheduler Runtime contracts;
- Owner Isolation and Browser Write Boundary;
- Legacy Compatibility Boundary.

The only authorized additive boundary is the new Source Artifact table, its synchronized Types, its dedicated server Repository, and its Pipeline integration step.

## Testing Result

- Task 2.2.3 focused tests: 4 files, 29 tests passed.
- Full Test Suite: 48 files, 590 tests passed.
- TypeScript (`tsc --noEmit`): passed.
- ESLint: passed.
- Production Build: passed.
- `git diff --check`: passed.
- Migration/Types contract: passed.
- Digest determinism, evidence-change sensitivity, 16 MiB rejection, credential allowlisting, idempotent insert, conflicting evidence rejection, Owner-scoped reads, raw database error sanitization, immutable Repository surface, and Pipeline failure handling: passed.
- No Production or Preview database write was performed.
- An isolated PostgreSQL runtime was unavailable on the current machine; SQL execution was not performed. Migration syntax, constraints, permissions, relationships, and Types were verified statically by focused tests.

## Known Limitations

- No Pipeline Coordinator, Cron, Queue, Worker, Dashboard API, or UI is implemented.
- The persisted evidence is the trusted, allowlisted Source Adapter envelope, not a raw GitHub HTTP response. Raw response storage remains prohibited by the credential/security boundary.
- Artifact Recovery is explicit through idempotent read/reuse; no automated resumption or stale-run Worker exists.
- The 16 MiB application and database capacity boundary is tested at the contract level, but PostgreSQL physical JSONB storage measurements were not available in this environment.

## Commit Hash

- Task 2.2.3 Source Artifact Persistence Implementation: `9ed48759e2b4cdd4dce6d3714259384dcc47a52a`
- Original Change Record: `ef02f838551546337f4ffef79d3eb1cbd9737132`

## Acceptance Status

- Implementation: Completed.
- Human acceptance: Completed on 2026-08-13.
- Next authorized Gate: Task 2.2.4 Dashboard API Design / Implementation Planning（Authorized / Not Started）.
- Dashboard API Implementation, Cron, Queue, Worker, Pipeline Coordinator, and UI remain unauthorized.

## Rollback Method

Application rollback:

```text
git revert 9ed48759e2b4cdd4dce6d3714259384dcc47a52a
```

Database rollback, only if the Migration has been applied and explicit database rollback is authorized:

```text
drop table if exists public.github_ai_ingestion_source_artifacts;
```

Dropping the table permanently removes Artifact evidence and must not be performed after evidence is relied upon without export/retention approval. If durable rows exist, prefer reverting application usage while retaining the additive table. The Change Record Commit can be reverted independently.
