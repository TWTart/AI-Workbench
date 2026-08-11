# Task 2.1.3-H Snapshot / Manifest Persistence Boundary Extension Design

Status: Implementation Complete — H-0 through H-5 Completed / Accepted; Final Audit Completed / NOT PASS; Remediation Round 1 Authorized; Freeze Blocked

Date: 2026-08-11

Scope: Governing design for Task 2.1.3-H; implementation status recorded through H-5

This document defines the minimum additive Persistence Boundary extension needed to persist the frozen Task 2.1.3-F Ranking Snapshot and Task 2.1.3-G Publication Manifest. H-0 through H-5 were separately authorized, implemented, and accepted. Technical Final Audit completed with result NOT PASS due to P1-1 Owner-consistent source Run references and P1-2 transaction-owned Snapshot persistence. Remediation Round 1 is authorized only for those blockers; this design document does not independently authorize Freeze, Scheduler, API, or UI work.

Authoritative frozen inputs:

- Foundation Tag: `ai-intelligence-foundation-v2.1.1`
- Ingestion Engine Tag: `ai-intelligence-ingestion-engine-v2.1.2`
- Task 2.1.2-B: frozen
- Semantic Contract: `github-ai-intelligence-semantics-v1`
- Snapshot Contract: `github-ai-ranking-snapshot-v1`
- Publication Manifest Contract: `github-ai-publication-manifest-v1`

---

## 1. Architecture Review Decisions

This revision makes the following decisions explicit.

1. A Ranking Snapshot is an immutable artifact. An Analysis Manifest is a lifecycle record. They must not be collapsed into one overloaded database row.
2. `publicationStatus` (`eligible`, `shadow_only`, `blocked`) is a frozen publication-eligibility decision. It is not proof that publication occurred.
3. Manifest lifecycle status (`running`, `shadow_complete`, `published`, `failed`) remains a separate field and uses only the statuses already frozen by the Semantic Contract.
4. The future Radar Last Known Good source is the latest valid `published` Manifest joined to its immutable Snapshot. Database row recency, `eligible` status, or the current contents of `github_ai_rankings` alone are insufficient.
5. Task 2.1.3-H must not mutate the existing Repository, Metrics, Category, Ranking, Ingestion, Snapshot, or Manifest contracts. The database extension must be additive.
6. The existing `github_ai_rankings` table remains a frozen compatibility/query projection. It is not the authoritative Snapshot history and is not updated by the minimum H implementation.
7. Same-date publication with a different Snapshot Digest is rejected. Supersession is deferred to a separately authorized policy and is not hidden inside an upsert.
8. A terminal Shadow Manifest is not promotable to Published. The initial implementation has no staged/ready state and must not invent one.
9. All Snapshot creation/finalization operations use one transaction-owned persistence boundary. Service-layer sequencing of independent writes is not sufficient.
10. Manifest finalization follows the existing `No Silent Permanent Running` principle: terminal state must be confirmed or a safe recovery-required error must be returned.

---

## 2. Current Persistence Gap

The current frozen Persistence layer provides:

| Boundary | Existing capability |
| --- | --- |
| Repository Persistence | Owner-scoped GitHub Repository upsert and lookup |
| Metrics Persistence | Owner-scoped daily Metrics upsert |
| Category Persistence | Atomic replacement of one Repository Category set |
| Ranking Persistence | Atomic replacement of one Owner/date/Category ranking |
| Ingestion Run Persistence | Idempotent creation, progress, terminal finalization, readback, and explicit recovery |

It does not provide:

- an immutable Snapshot artifact store;
- a Publication Manifest lifecycle store;
- an Owner-scoped `snapshotDigest` idempotency boundary;
- Snapshot-to-source-Ingestion-Run traceability;
- publication history;
- a Last Known Good selection query;
- same-date Digest conflict protection;
- atomic Snapshot plus Manifest finalization;
- Manifest finalization recovery.

The following existing stores are not valid substitutes:

- `github_ai_rankings` replaces rows by Owner/date/Category and has no Snapshot or Manifest identity.
- `github_ai_ingestion_runs` has frozen ingestion health semantics and cannot be repurposed as an analysis lifecycle.
- `github_ai_repository_categories.score_breakdown` does not exist, and Ranking `score_breakdown` is a per-Repository explanation rather than a Snapshot envelope.
- `ai_discovery_snapshots` is a legacy public model without the required Owner scope, versions, Digest, Coverage, or publication semantics.

---

## 3. Proposed Data Model

### 3.1 `github_ai_ranking_snapshots`

Purpose: store one immutable, owner-scoped, fully validated Task 2.1.3-F Snapshot artifact.

Proposed columns:

| Column | Required | Meaning |
| --- | --- | --- |
| `id` | Yes | UUID primary key |
| `owner_id` | Yes | Owner identity and RLS scope |
| `source_ingestion_run_id` | Yes | Exact frozen source Run |
| `snapshot_version` | Yes | Snapshot Contract version |
| `semantic_contract_version` | Yes | Semantic Contract version |
| `search_profile_registry_version` | Yes | Discovery semantics version |
| `classifier_version` | Yes | Classifier version |
| `taxonomy_version` | Yes | Taxonomy version |
| `algorithm_version` | Yes | Ranking Algorithm version |
| `ranking_version` | Yes | Ranking result version |
| `weight_version` | Yes | Ranking Weight version |
| `score_breakdown_version` | Yes | Score Breakdown schema version |
| `input_digest` | Yes | Lowercase SHA-256 of canonical analysis input |
| `snapshot_digest` | Yes | Lowercase SHA-256 of canonical Snapshot output |
| `analysis_at` | Yes | Fixed source `scheduled_for` timestamp |
| `analysis_date` | Yes | UTC date derived from `analysis_at` |
| `coverage_status` | Yes | `complete` or `partial` |
| `publication_status` | Yes | `eligible`, `shadow_only`, or `blocked` |
| `candidate_count` | Yes | Frozen Snapshot candidate count |
| `snapshot_payload` | Yes | Full validated Snapshot JSON object |
| `created_at` | Yes | Persistence audit time; excluded from all Digests |

Required constraints:

- primary key on `id`;
- `unique (id, owner_id)` for owner-consistent composite references;
- `unique (owner_id, snapshot_digest)`;
- `unique (owner_id, input_digest)`;
- composite foreign key from `(source_ingestion_run_id, owner_id)` to the source Ingestion Run;
- Digest format checks for exactly 64 lowercase hexadecimal characters;
- `candidate_count >= 0`;
- `snapshot_payload` must be a JSON object;
- `analysis_date` must equal the UTC date derived from `analysis_at`;
- `partial` Coverage must map to `shadow_only`;
- `eligible` must map to `complete`;
- `blocked` must map to `complete` under the frozen v1 Manifest Contract.

The Snapshot record is append-only. No update or delete API is exposed after insertion. An identical `(owner_id, snapshot_digest)` is an idempotent readback only when all stored immutable fields match; a mismatch is a stable integrity error.

The uniqueness boundary is Owner-scoped rather than global. A global Digest uniqueness constraint could create a cross-Owner existence oracle and would not match the current isolation model.

### 3.2 `github_ai_analysis_manifests`

Purpose: store the analysis/publication lifecycle and the exact Task 2.1.3-G Publication Manifest associated with a Snapshot.

Proposed columns:

| Column | Required | Meaning |
| --- | --- | --- |
| `id` | Yes | Safe UUID Manifest ID |
| `owner_id` | Yes | Owner identity and RLS scope |
| `source_ingestion_run_id` | Yes | Source Ingestion Run |
| `snapshot_id` | Terminal success only | Owner-consistent Snapshot reference |
| `mode` | Yes | Frozen `publish` or `shadow` mode |
| `lifecycle_status` | Yes | `running`, `shadow_complete`, `published`, or `failed` |
| Manifest version columns | Yes | All versions carried by the frozen G Contract |
| `input_digest` | After Snapshot creation | G Manifest input Digest |
| `snapshot_digest` | After Snapshot creation | G Manifest Snapshot Digest |
| `analysis_at` | Yes | Fixed analysis timestamp |
| `analysis_date` | Yes | Fixed analysis date |
| `coverage_status` | After Snapshot creation | `complete` or `partial` |
| `publication_status` | After Snapshot creation | G publication eligibility |
| `manifest_payload` | After Snapshot creation | Exact validated G Manifest JSON object |
| `started_at` | Yes | Lifecycle start timestamp |
| `finished_at` | Terminal only | Required terminal timestamp |
| `published_at` | Published only | Actual publication timestamp |
| `failure_code` | Failed only | Stable bounded error code |
| `failure_summary` | Failed only | Credential-safe bounded summary |
| `created_at` | Yes | Persistence audit time |

The initial schema does not add `ready`, `staged`, `superseded`, or any other state.

Required lifecycle constraints:

| Lifecycle status | Required invariant |
| --- | --- |
| `running` | `finished_at` and `published_at` are null; no canonical visibility |
| `shadow_complete` | `mode = shadow`; Snapshot and `finished_at` exist; `published_at` is null |
| `published` | `mode = publish`; Snapshot exists; Coverage is complete; publication eligibility is eligible; `finished_at` and `published_at` exist |
| `failed` | `finished_at` exists; `published_at` is null; failure fields are bounded and sanitized |

Additional constraints:

- terminal rows never return to `running`;
- `published` rows are immutable;
- Recovery may change only unresolved `running` rows to `failed`;
- Snapshot and Manifest Owner, Digests, dates, Coverage, publication eligibility, and versions must match;
- a Partial source forces `mode = shadow`;
- a blocked Publish attempt may retain an immutable Snapshot for audit but must finalize the Analysis Manifest as `failed`, never `published`;
- an eligible complete analysis explicitly created in Shadow mode finishes as `shadow_complete` and cannot later be promoted in place.

### 3.3 Idempotency identity

The Manifest identity follows the frozen Semantic Contract and is derived from:

```text
Owner
+ Source Ingestion Run
+ Semantic Contract Version
+ Taxonomy Version
+ Algorithm Version
```

The proposed database uniqueness constraint uses those fields directly. `mode` is intentionally not added to the identity because doing so would silently change the frozen semantic rule.

Consequences:

- one source Run and version tuple has one Analysis Manifest;
- the caller must choose Publish or Shadow mode before Manifest creation;
- a terminal Shadow analysis cannot be followed by a Publish Manifest with the same identity;
- a later publish requires a new valid source Run or a separately authorized semantic/publishing extension.

This restriction must be an explicit Task 2.1.3-H acceptance test.

### 3.4 Indexes

Minimum proposed indexes:

- Snapshot history: `(owner_id, analysis_at desc)`;
- Snapshot source trace: `(owner_id, source_ingestion_run_id)`;
- Manifest history: `(owner_id, lifecycle_status, analysis_at desc)`;
- Manifest source trace: `(owner_id, source_ingestion_run_id)`;
- Last Known Good partial index on `(owner_id, analysis_at desc, published_at desc, id desc)` where `lifecycle_status = 'published'`.

No JSONB GIN index is proposed initially. Snapshot listing and Last Known Good selection must use scalar header columns and must not read the full Payload until the selected artifact is known.

### 3.5 Snapshot payload boundary

The frozen v1 Search Registry has eight Profiles with a per-Profile result limit of 300, so current acquisition is bounded before Repository-ID deduplication. The persistence boundary must nevertheless enforce its own serialized Payload byte limit because future append-only Registry versions may change acquisition size.

The exact byte limit is an implementation authorization gate and must be chosen from measured Golden Fixture and maximum-contract payloads before a Migration is approved. It must be enforced before the database write, and the RPC must reject an over-limit JSON payload with a stable error. An arbitrary unmeasured limit must not be embedded in the Migration.

If measured payloads are not safe for one JSONB artifact, implementation must stop and request a revised normalized Snapshot-child-table design. It must not silently introduce object storage or additional tables.

---

## 4. Proposed Persistence API

All functions are server-only. `owner_id` is resolved inside the trusted Persistence boundary and is never accepted from browser input.

### Commands

#### `createGithubAiAnalysisManifest(input)`

- validates the source Ingestion Run and its Owner;
- validates the frozen idempotency identity and requested mode;
- creates a `running` Manifest or returns the existing identical Manifest;
- rejects conflicting parameters for an existing identity.

#### `completeGithubAiShadowManifest(manifestId, snapshot, publicationManifest, finishedAt)`

- accepts only a `running` Shadow Manifest;
- revalidates the frozen Snapshot and G Manifest before crossing Persistence;
- atomically inserts-or-verifies the immutable Snapshot;
- attaches the Manifest payload;
- transitions to `shadow_complete`;
- reads back and confirms the terminal invariant.

#### `publishGithubAiSnapshot(manifestId, snapshot, publicationManifest, finishedAt, publishedAt)`

- accepts only a `running` Publish Manifest;
- requires complete Coverage and `publicationStatus = eligible`;
- atomically inserts-or-verifies the Snapshot and finalizes the Manifest as `published`;
- rejects an existing same-date Published Manifest with a different Digest;
- returns the existing Published record for an identical idempotent replay;
- never deletes or overwrites an earlier Published Snapshot.

#### `markGithubAiAnalysisManifestFailed(manifestId, failure, finishedAt)`

- transitions only `running` to `failed`;
- stores stable, bounded, credential-safe failure fields;
- confirms the terminal state by readback.

#### `recoverGithubAiAnalysisManifestFinalization(manifestId, reason, finishedAt)`

- returns an existing legal terminal Manifest unchanged;
- transitions only `running` to `failed`;
- is repeatable and idempotent;
- never changes `shadow_complete` or `published`;
- returns a safe recovery-required error when final state still cannot be confirmed.

### Queries

#### `findGithubAiSnapshotByDigest(snapshotDigest)`

Owner-scoped exact Snapshot lookup.

#### `findGithubAiAnalysisManifestById(manifestId)`

Owner-scoped lifecycle lookup suitable for recovery.

#### `findGithubAiAnalysisManifestByIdentity(identity)`

Owner-scoped idempotency lookup.

#### `listGithubAiPublicationHistory(options)`

Returns bounded scalar Manifest summaries. It does not return every Snapshot Payload by default.

#### `getLatestPublishedGithubAiSnapshot()`

Returns the latest valid Published Manifest plus its Snapshot. This is the Last Known Good query.

The name `getLatestEligibleSnapshot()` is rejected because eligibility is not publication.

### Error contract

The future adapter should expose stable codes such as:

- `GITHUB_AI_ANALYSIS_MANIFEST_PERSISTENCE_FAILED`
- `GITHUB_AI_SNAPSHOT_INTEGRITY_CONFLICT`
- `GITHUB_AI_PUBLICATION_CONFLICT`
- `GITHUB_AI_MANIFEST_TRANSITION_NOT_ALLOWED`
- `GITHUB_AI_MANIFEST_FINALIZATION_FAILED`

Finalization uncertainty must carry only:

- stable code;
- safe Manifest ID;
- `recoveryRequired = true`.

Errors must not contain SQL text, raw database errors, GitHub Token, Authorization Header, raw Search Query, upstream body, Service Role key, or environment configuration.

---

## 5. RPC and Transaction Boundary

Direct Service-layer database access is prohibited. Writes must be performed through new Repository functions backed by transaction RPCs.

Minimum proposed RPCs:

- `create_github_ai_analysis_manifest`
- `finalize_github_ai_shadow_manifest`
- `publish_github_ai_snapshot`
- `fail_github_ai_analysis_manifest`
- `recover_github_ai_analysis_manifest`

RPC requirements:

- `security invoker`;
- empty fixed `search_path`;
- explicit schema-qualified references;
- write execution granted only to `service_role`;
- Owner and source Run validation inside the transaction;
- row locking for lifecycle transitions;
- stable database conflict classification at the Repository boundary;
- no raw database error propagation.

### Shadow transaction

```text
Lock Owner-scoped running Manifest
→ Validate Shadow mode and source coverage
→ Insert or verify Snapshot by Owner + snapshotDigest
→ Verify Snapshot and Manifest fields agree
→ Attach frozen Manifest payload
→ Mark shadow_complete + finished_at
→ Read back terminal state
```

### Publication transaction

```text
Lock Owner-scoped running Manifest
→ Validate Publish mode + complete + eligible
→ Lock/check Owner publication history for analysisDate
→ Reject different same-date published Digest
→ Insert or verify immutable Snapshot
→ Verify Snapshot and Manifest fields agree
→ Mark published + finished_at + published_at
→ Read back published state
```

The minimum H transaction does not call the existing `publish_github_ai_rankings` RPC. Doing so would introduce a second replaceable representation without a Snapshot foreign key and would weaken atomic historical traceability. A future read projection must be designed separately.

### Database outage behavior

- transient finalization failures use bounded retry and readback;
- a confirmed legal terminal record is returned as success;
- persistent failure never claims `published`, `shadow_complete`, or `failed` was stored;
- the caller receives the safe Manifest ID and `recoveryRequired = true`;
- later explicit Recovery converts an unresolved `running` Manifest only to `failed`.

No Cron, Scheduler, Queue, Worker, or automatic Recovery is included.

---

## 6. Last Known Good and Publication History

Last Known Good requires all of the following:

- Manifest lifecycle is `published`;
- publication eligibility is `eligible`;
- Coverage is `complete`;
- Snapshot reference exists;
- `finished_at` and `published_at` are valid;
- Snapshot and Manifest Owner, Digests, dates, and versions agree.

Selection order:

1. `analysis_at desc`;
2. `published_at desc`;
3. stable `id desc` tie-break.

The query is constrained by lifecycle state, not general row recency.

Protection rules:

- `running`, `failed`, and `shadow_complete` never affect Last Known Good;
- `shadow_only` and `blocked` never become canonical;
- failed persistence or finalization never deletes, updates, or clears an earlier Published row;
- identical publication replay returns the existing Published result;
- different same-date Digest is rejected;
- database rows are append-only after terminal publication.

No mutable current-pointer table is proposed. Avoiding a pointer eliminates a second value that could become stale or be updated by a failed run. The indexed Last Known Good query is the canonical selection rule.

Same-date supersession is intentionally not implemented by Task H. It requires a separate policy covering predecessor identity, operator authorization, reason, audit history, and deterministic selection. The initial schema and API reject it rather than leaving a hidden overwrite path.

---

## 7. Security and Ownership

New tables must follow the frozen security model:

- RLS enabled;
- authenticated users may read only rows whose `owner_id = auth.uid()`;
- anonymous access denied;
- direct writes denied to browser roles;
- write RPC execution granted only to `service_role`;
- Service Role creation remains confined to the Repository/Persistence boundary;
- every foreign reference preserves Owner consistency;
- Snapshot and Manifest inputs are passed through the frozen validators and an explicit allowlist;
- Payload and failure-size limits are enforced before persistence;
- server-injected lifecycle timestamps do not participate in deterministic Snapshot or Manifest Digests.

The persisted artifacts must not contain:

- GitHub Token;
- Authorization Header;
- raw Search Query;
- upstream response body;
- Service Role key;
- database credentials;
- raw SQL or Postgres error details;
- unbounded Repository text.

---

## 8. Frozen Boundary Impact

Implementation requires an explicit, additive thaw of:

| Boundary | Proposed authorized extension |
| --- | --- |
| Database Schema | Two new tables and an Owner-consistent source Run reference |
| Migration | New Schema/RLS Migration and new RPC Migration |
| Database Types | New table and function definitions |
| RPC Boundary | New Snapshot/Manifest lifecycle transaction RPCs |
| Persistence API | New Snapshot/Manifest Repository interfaces |

The following remain frozen and unchanged:

- Foundation and Ingestion Tags;
- Task 2.1.2-B B-1 through B-6;
- existing Repository, Metrics, Category, Ranking, and Ingestion Run behavior;
- existing RPC signatures and semantics;
- Owner Isolation and server-only Service Role principles;
- Token Security and Ingestion Recovery contracts;
- Classifier;
- Growth Calculator;
- Ranking Engine;
- Snapshot Contract;
- Publication Manifest Contract;
- legacy AI Discovery compatibility.

The additive composite Owner reference may require `unique (id, owner_id)` on `github_ai_ingestion_runs`. This is a named Frozen Schema impact and must be explicitly authorized. If modifying that table constraint is not authorized, implementation must stop; application-only Owner validation is not an equivalent database isolation guarantee.

---

## 9. Migration, Deployment, and Rollback Design

No Migration is created by this design Task.

Proposed future sequence:

1. approve this Frozen Boundary extension explicitly;
2. measure the maximum persisted Snapshot Payload and freeze a byte limit;
3. add the Owner-consistent Ingestion Run key and the two tables, constraints, indexes, RLS, grants, and comments;
4. add the lifecycle and publication RPCs in a separate Migration;
5. synchronize Database Types from the approved Schema;
6. implement server-only Repositories and stable errors;
7. add Schema, RLS, transaction, idempotency, lifecycle, recovery, and security tests;
8. deploy database changes before compatible application code;
9. validate Shadow persistence before separately authorizing the first canonical publication.

Compatibility rules:

- no historical Manifest is synthesized;
- no Snapshot Digest is inferred from existing Ranking rows;
- no existing Ranking, Category, Metrics, Repository, or Ingestion Run data is rewritten;
- Last Known Good legitimately returns empty until the first new publication;
- existing read paths remain active until a later Radar integration Task explicitly changes them.

Rollback before production data exists:

1. revert application use of the new API;
2. revoke new RPC execution;
3. remove new RPCs;
4. remove new tables and supporting Owner key through a forward rollback Migration.

Rollback after Snapshot or publication history exists:

1. stop new writes and revert application callers;
2. retain new tables as read-only audit history by default;
3. export and verify history before any separately authorized removal;
4. never delete published history as an incidental application rollback.

---

## 10. Implementation Authorization Gates

Governance implementation status as of 2026-08-11:

| Implementation Gate | Status |
| --- | --- |
| H-0 Pre-Implementation Audit | Completed / Accepted |
| H-1 Schema | Completed / Accepted |
| H-2 Migration / Database Types | Completed / Accepted |
| H-3 Base Persistence Repository | Completed / Accepted |
| H-4 Lifecycle / Transaction / Recovery | Completed / Accepted |
| H-5 End-to-End Intelligence Persistence Integration | Completed / Accepted |
| Task 2.1.3-H Technical Final Audit | Completed / NOT PASS |
| Task 2.1.3-H Final Audit Remediation Round 1 | Authorized / Current Activity; P1-1 and P1-2 only |
| Task 2.1.3-H Freeze | Blocked / Not Authorized |

Implementation is complete, but Final Audit identified P1-1 and P1-2 as Release Blockers. This status ledger records separate human authorizations and does not alter the architectural acceptance criteria below. Task H is not Frozen until remediation passes a separately authorized Final Audit and Freeze receives separate authorization. The next Milestone is not authorized.

### H-1 / H-2 Git Traceability

Git history confirms that H-1 and H-2 were implemented together by the existing Persistence Foundation Commit `9291ce0b7a3c7187a9cb50eff4976c1af5cb2ecf` (`chore(ai-intelligence): add snapshot manifest persistence foundation`). No standalone H-1 or H-2 Change Record was created at implementation time, and this ledger does not retroactively fabricate separate historical records.

- H-1 Schema Implementation source: `supabase/migrations/202608110002_github_ai_snapshot_manifest_persistence_schema.sql`, added by `9291ce0b7a3c7187a9cb50eff4976c1af5cb2ecf`.
- H-2 Migration / Database Types source: the same Migration plus `src/lib/supabase/database.types.ts`, added/updated by `9291ce0b7a3c7187a9cb50eff4976c1af5cb2ecf`.
- Persistence design source: this document, first added by the same Persistence Foundation Commit.
- H-3 and H-4 Change Records both reference this combined H-1/H-2 Persistence Foundation Commit as their prerequisite traceability source.

### Gate H-1 — Schema and Ownership

- approve the two-table model;
- approve the Owner-scoped Digest uniqueness rules;
- approve the composite source Run Owner constraint;
- approve RLS and service-role-only writes.

### Gate H-2 — State and Idempotency

- confirm publication eligibility and lifecycle remain separate;
- confirm the frozen Manifest identity excludes Mode;
- accept that terminal Shadow cannot be promoted;
- confirm same-date different-Digest publication is rejected.

### Gate H-3 — Transaction and Recovery

- approve atomic Shadow and Publish RPCs;
- approve bounded retry/readback;
- approve safe Manifest recovery-required error semantics;
- approve explicit Recovery without Scheduler or Worker.

### Gate H-4 — Artifact Capacity

- measure Snapshot Payload size under current and maximum contract inputs;
- freeze a safe serialized byte limit;
- confirm JSONB remains appropriate or stop for a normalized-storage redesign.

### Gate H-5 — Authority and Compatibility

- confirm the new Snapshot/Manifest pair is the canonical publication history;
- confirm existing `github_ai_rankings` remains an untouched projection;
- confirm no historical backfill or legacy rewrite;
- confirm Radar/API integration remains out of scope.

---

## 11. Architecture Risks

1. **Status confusion:** treating `eligible` as already Published would expose uncommitted data.
2. **Identity limitation:** the frozen Manifest identity prevents separate Shadow and Publish lifecycles for the same source Run and versions.
3. **Artifact size:** a full JSONB Snapshot must have a measured capacity limit before Schema approval.
4. **Dual representation:** later synchronization with `github_ai_rankings` could diverge unless designed as an explicit projection.
5. **Same-date correction:** no supersession exists initially; operational correction requires a new authorization.
6. **Digest enforcement:** PostgreSQL must not implement a second incompatible canonicalization algorithm; the frozen TypeScript validator remains authoritative while the database enforces structural consistency.
7. **Owner linkage:** omitting the composite Owner foreign key would rely too heavily on Service Role caller correctness.
8. **Finalization uncertainty:** without explicit readback and Recovery, a Manifest could remain silently `running`.
9. **No historical backfill:** future Radar must handle the period before the first canonical Published Snapshot.
10. **Rollback after publication:** published audit history is durable data and cannot be treated as disposable deployment state.

---

## 12. Non-Goals

This design does not authorize or define:

- implementation code;
- a Migration or database operation;
- automatic publication;
- Ranking Algorithm changes;
- Classifier, Growth, Taxonomy, Snapshot, or Manifest changes;
- update of existing Ranking rows;
- Cron, Scheduler, Queue, Worker, or Recovery automation;
- API Route or browser write path;
- Radar UI;
- same-date supersession;
- historical backfill;
- additional data sources.
