# AI Intelligence Phase 2.3 Registry Attribution v2 Contract

Status: Completed / Pending Human Acceptance

Task: 2.3-B — Registry Attribution v2

Date: 2026-08-21

## 1. Purpose

Registry Attribution v2 is the append-only, server-side evidence contract that binds an acquisition result from `github-ai-search-profiles-v3` to the frozen `github-ai-semantic-bundle-v2`.

It records which Registry definition was used, which Profiles were executed, which Profile/Page/Item hits produced each GitHub Repository ID, which hit was selected by the frozen B-3 rule, and which immutable Source Artifact supplied the evidence.

This contract does not classify repositories and does not implement Classifier v2, Snapshot v2, Manifest v2, publication, persistence, or a second acquisition pipeline.

## 2. Contract Identity

| Field | Frozen value |
| --- | --- |
| `attributionVersion` | `github-ai-registry-attribution-v2` |
| `bundleVersion` | `github-ai-semantic-bundle-v2` |
| `canonicalizationVersion` | `github-ai-canonical-json-v1` |
| `digestAlgorithm` | `sha256` |
| `registryVersion` | `github-ai-search-profiles-v3` |
| `sourceIdentifier` | `github-api` |
| `sourceAdapterVersion` | `github-ai-source-adapter-v1` |
| `sourceArtifactVersion` | `github-ai-source-artifact-v1` |

All identities are exact literals. There is no `latest`, wildcard, range, fallback, alias, or implicit upgrade. Any semantic change requires a new append-only contract version.

## 3. Attribution Contract

Every valid envelope contains:

- `acquisitionAttribution`
  - `analysisAt`: normalized UTC ISO-8601 timestamp;
  - `coverageStatus`: `complete` or `partial`;
  - `executionContextReference`: normalized UUID identity;
  - `profiles`: the bounded Profile execution summaries below.
- `attributionDigest`: the v2 digest defined below;
- the exact Bundle, canonicalization, and digest identities above;
- `bundleDigest`: the frozen Semantic Bundle v2 digest;
- `repositories`: the bounded repository attribution evidence below;
- `repositoryCount`: exact length of `repositories`;
- `sourceRegistryProvenance`: the Registry and Source Artifact commitments below.

Each executed Profile summary contains:

- `profileId`;
- frozen zero-based `profileOrder`;
- `profileDefinitionDigest`;
- `pagesRequested`;
- `candidatesCount`;
- `coverageIncomplete`;
- stable `stopReason`.

Each Repository entry contains:

- positive `githubRepositoryId`, which is the only repository identity;
- `selectedFrom`, preserving the actual B-3 deterministic winning hit;
- `matchedProfileIds`, containing exactly the Profiles represented by its hits;
- `attributions`, preserving every accepted Profile/Page/Item hit for the run.

No query, GitHub response body, credential, token, Authorization Header, database error, or sensitive payload is part of this contract.

## 4. Registry Provenance Model

`sourceRegistryProvenance` binds the evidence to:

- Registry version `github-ai-search-profiles-v3`;
- Registry definition digest `7e9c806bcdeef0beab12231fab7abaa2de215083f63fc7ec3e6027ca3bb1cae6`;
- Source identifier and adapter version;
- Source Artifact version;
- the exact lowercase SHA-256 Source Artifact digest.

The Registry definition digest commits to the complete Registry v3 canonical definition: Registry version, declaration-ordered Profiles, and every acquisition-semantic field in each Profile definition. The preimage is:

```text
AIWB:github-search-profile-registry:v3\n
+ canonical Registry v3 definition JSON
```

Each `profileDefinitionDigest` commits to the complete canonical Profile definition, including query, thresholds, time window, sort/order, page/result limits, and repository inclusion rules. Its preimage is:

```text
AIWB:github-search-profile-definition:v3\n
+ canonical Profile definition JSON
```

Raw queries are intentionally not copied into Attribution v2. The immutable definition commitments prove which append-only Registry/Profile definitions the result used without expanding the credential-safe attribution payload.

## 5. Frozen Registry v3 Order

The Profile order is declaration order and is zero-based:

1. `llm-primary-v3`
2. `llm-topic-supplement-v3`
3. `agent-primary-v3`
4. `agentic-ai-supplement-v3`
5. `coding-ai-primary-v3`
6. `code-assistant-supplement-v3`
7. `image-generation-primary-v3`
8. `text-to-image-supplement-v3`
9. `video-generation-primary-v3`
10. `text-to-video-supplement-v3`
11. `audio-ai-primary-v3`
12. `text-to-speech-supplement-v3`
13. `ai-infrastructure-primary-v3`
14. `ml-framework-supplement-v3`
15. `ai-tools-primary-v3`
16. `ai-developer-tools-supplement-v3`

The first entry has `profileOrder = 0`; the last has `profileOrder = 15`. Registry order is provenance and tie-break evidence. It must never be reconstructed from network completion order or lexical Profile ID order.

## 6. Deterministic Ordering and Validation

Canonical ordering is:

1. executed Profiles by frozen Registry order;
2. repositories by `githubRepositoryId` ascending;
3. `matchedProfileIds` by frozen Registry order;
4. each repository's hits by `(profileOrder, page, itemOrder)` ascending;
5. object keys in the explicit canonical field order used by the v2 serializer.

The validator requires:

- exact plain objects with no missing, extra, symbol, hidden, accessor, or prototype-defined fields;
- unique executed Profile IDs;
- unique positive GitHub Repository IDs;
- unique attribution positions;
- every referenced Profile to have been executed;
- `matchedProfileIds` to equal the set represented by the actual hits;
- `selectedFrom` to be one of the actual hits;
- `complete` coverage to have no incomplete Profile;
- normalized timestamps, bounded pages/items/arrays, safe integers, and exact version/digest identities.

Unknown Profile IDs, including v1 IDs and future v4 IDs, fail closed. The implementation does not import or modify the existing Registry v3 draft; it binds only to the frozen v3 identity and definition commitments.

## 7. Serialization and Digest Rules

The canonical JSON profile is the frozen `github-ai-canonical-json-v1` discipline: UTF-8, no BOM, whitespace, indentation, or trailing newline; explicit key order; normalized arrays; standard JSON escaping; and no undefined, null, inferred, environment-specific, random, or current-time fields.

`attributionDigest` is:

```text
lowercase_hex(
  SHA-256(
    UTF-8(
      "AIWB:github-registry-attribution:v2\n"
      + canonical JSON excluding attributionDigest
    )
  )
)
```

The digest binds the Semantic Bundle v2 digest, Registry definition digest, Source Artifact digest, execution identity, analysis time, coverage, Profile summaries, Repository IDs, selected hits, and all Profile attributions.

The executable Golden Fixture is:

```text
340fd53cbadbe0d75c081d1ab3d7897d7d4467730dab46b2b979f7e01e2fb749
```

Digest binding is one-way:

```text
Source Artifact digest → Attribution v2 digest
```

Attribution v2 does not rewrite the Source Artifact and does not feed its digest into Snapshot v1 or Manifest v1. This prevents digest cycles and preserves every frozen v1 idempotency rule.

## 8. v1 Compatibility and Fail-Closed Rules

Historical v1 evidence remains authoritative in its original representation:

- do not rewrite bytes or stored fields;
- do not recompute existing digests;
- do not invent Registry definition/profile commitments;
- do not infer Profile order and claim it was historically recorded;
- do not relabel Registry v3 Profile IDs as v1 IDs;
- do not route v1 data through the v2 validator.

A future unified reader may expose a memory-only compatibility view, but historical attribution completeness must remain explicitly unknown where it was not recorded. Such a view cannot be persisted as Attribution v2 and cannot change historical digest or publication facts.

Validation fails closed for any unsupported contract, Bundle, Registry, adapter, artifact, canonicalization, digest algorithm, Profile ID, definition commitment, field shape, or digest. Fail closed means v2 publication is blocked; there is no best-effort fallback or v1 impersonation.

## 9. Frozen Boundary

Unchanged:

- Semantic Bundle v1 and frozen Semantic Bundle v2;
- Classifier v1;
- Snapshot Contract v1;
- Manifest Contract v1;
- Ranking Algorithm v1;
- H-0 through H-5;
- B-1 through B-6;
- Database Schema, Database Types, Migration, RPC, and Persistence API;
- Owner Isolation, Service Role, Browser Write, and release boundaries;
- Preview and Production data and every existing Release Tag.

Task 2.3-B adds only the Attribution v2 server-side contract, deterministic mapping/validation/digest implementation, tests, documentation, and its Change Record.

Not implemented:

- Registry Signal Mapping;
- Classifier v2;
- Snapshot v2;
- Manifest v2;
- persistence or publication integration;
- database or deployed-environment changes.
