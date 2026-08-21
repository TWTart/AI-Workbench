# AI Intelligence Phase 2.3 Semantic Bundle v2 Contract

Status: Frozen Contract / Pending Human Acceptance

Task: 2.3-A — Semantic Bundle v2 Freeze

Date: 2026-08-21

## 1. Purpose

Semantic Bundle v2 freezes one exact, append-only selection of version identities for future Registry v3 publication. It is the only valid version tuple for the later Registry Attribution v2, Registry Signal Mapping v1, Classifier Contract v2, Snapshot Contract v2, and Manifest Contract v2 Gates.

This Task does not implement any of those later contracts. It does not alter the frozen v1 semantic, classifier, snapshot, manifest, ranking, ingestion, persistence, security, or release boundaries.

## 2. Semantic Bundle v2 Identity

`bundleVersion` is `github-ai-semantic-bundle-v2`.

The identifier is append-only. After acceptance, no field, value, canonicalization rule, or digest rule in this version may be changed in place. Any semantic change requires another Bundle version.

## 3. Canonical Field Matrix

Every field is required, exact, and non-null. No alias, default, wildcard, `latest` selector, optional version, or extra field is permitted.

| Field | Frozen value | Meaning |
| --- | --- | --- |
| `bundleVersion` | `github-ai-semantic-bundle-v2` | Identity of this exact version tuple |
| `registryVersion` | `github-ai-search-profiles-v3` | Append-only discovery Registry used by the source run |
| `sourceAttributionVersion` | `github-ai-registry-attribution-v2` | Reserved identity for the future raw Registry v3 attribution contract |
| `registrySignalMappingVersion` | `github-ai-registry-signal-mapping-v1` | Reserved identity for the future deterministic Registry-signal mapping |
| `classifierContractVersion` | `github-ai-classifier-contract-v2` | Reserved identity for the future v2 classifier envelope contract |
| `classifierAlgorithmVersion` | `github-ai-classifier-v1` | Frozen classifier algorithm reused by the future v2 envelope; it is not modified |
| `semanticContractVersion` | `github-ai-intelligence-semantics-v1` | Frozen Growth, Ranking, missing-data, and publication semantics reused unchanged |
| `taxonomyVersion` | `github-ai-taxonomy-v1` | Frozen canonical Intelligence Taxonomy |
| `algorithmVersion` | `github-ai-ranking-v1` | Frozen Ranking algorithm |
| `weightVersion` | `github-ai-ranking-v1` | Frozen Ranking weight identity |
| `scoreBreakdownVersion` | `github-ai-score-breakdown-v1` | Frozen Score Breakdown schema |
| `snapshotContractVersion` | `github-ai-ranking-snapshot-v2` | Reserved identity for the future append-only Snapshot v2 contract |
| `manifestContractVersion` | `github-ai-publication-manifest-v2` | Reserved identity for the future append-only Manifest v2 contract |
| `canonicalizationVersion` | `github-ai-canonical-json-v1` | Canonical JSON profile frozen below |
| `digestAlgorithm` | `sha256` | Digest algorithm frozen below |

The terms `Classifier Contract v2`, `Snapshot Contract v2`, `Manifest Contract v2`, and `Source Attribution v2` reserve identities only. They do not authorize or constitute their implementation.

## 4. Canonical Ordering

The canonical JSON object uses these keys in lexicographic ascending order:

1. `algorithmVersion`
2. `bundleVersion`
3. `canonicalizationVersion`
4. `classifierAlgorithmVersion`
5. `classifierContractVersion`
6. `digestAlgorithm`
7. `manifestContractVersion`
8. `registrySignalMappingVersion`
9. `registryVersion`
10. `scoreBreakdownVersion`
11. `semanticContractVersion`
12. `snapshotContractVersion`
13. `sourceAttributionVersion`
14. `taxonomyVersion`
15. `weightVersion`

This ordering is a serialization rule, not pipeline execution order. Future domain contracts must define their own deterministic array ordering. Task 2.3-A does not define Attribution, Classification, Snapshot, or Manifest arrays.

## 5. Canonical JSON

Canonicalization version `github-ai-canonical-json-v1` is a narrow project profile informed by RFC 8785 and the existing AI Intelligence canonical digest implementation:

- UTF-8 encoding;
- no byte-order mark, whitespace, indentation, or trailing newline;
- exactly the fifteen fields above;
- keys emitted in the frozen lexicographic order;
- all values are the exact ASCII version strings in the matrix;
- standard JSON string escaping;
- no Unicode, locale, case, timestamp, number, or environment normalization;
- no `undefined`, `null`, extra property, symbol property, hidden property, accessor, class instance, function, alias, or inferred default.

Because this Bundle contains only fixed ASCII strings, it avoids cross-runtime number and Unicode-normalization ambiguity. The validator returns the single frozen canonical Bundle instance.

## 6. Digest Rules

The Bundle digest is:

```text
lowercase_hex(SHA-256(UTF-8(canonical JSON)))
```

Rules:

- The digest input is the complete canonical JSON object above.
- No domain prefix, BOM, whitespace, newline, wrapper, or digest field is added.
- The output is exactly 64 lowercase hexadecimal characters.
- Property insertion order cannot affect the digest.
- Any accepted version change requires a new Bundle version and a new Golden Digest.
- This Bundle digest must never replace, rewrite, or recalculate a v1 Source Artifact, Snapshot, or Manifest digest.

The executable Golden Fixture in the Task 2.3-A test freezes the exact canonical bytes and digest.

## 7. Compatibility and Fail-Closed Rules

Historical v1 facts remain authoritative in their original contracts:

- do not rewrite their stored bytes;
- do not recalculate their digests;
- do not add invented Registry attribution;
- do not relabel Registry v3 Profile IDs as Registry v1 IDs;
- continue dispatching v1 Snapshot and Manifest payloads to their existing v1 validators.

The historical v1 family remains represented by its original individual version fields. Task 2.3-A does not synthesize a new persisted `bundleVersion` for old rows and does not claim that historical data originally carried a Bundle envelope.

Bundle v2 applies only to new Registry v3+ work explicitly registered to this exact tuple. `v3+` is not a range comparison: this Bundle supports only the literal Registry v3 identity. A future Registry v4 requires a new explicitly registered Bundle.

Validation fails closed for:

- unknown Bundle versions;
- any unknown or unsupported version identity;
- missing or extra fields;
- aliases such as `latest`;
- non-exact object representations;
- canonical byte or digest mismatch;
- attempts to dispatch v1 historical payloads through the v2 validator;
- future versions not explicitly registered.

Fail closed means the data is not eligible for canonical publication. No best-effort fallback, implicit upcast, version coercion, or v1 impersonation is permitted.

## 8. Frozen Boundary

Unchanged:

- Semantic Contract v1;
- Classifier v1;
- Snapshot Contract v1;
- Manifest Contract v1;
- Taxonomy v1;
- Growth and Ranking Algorithm v1;
- H-0 through H-5;
- B-1 through B-6;
- Database Schema, Database Types, Migration, RPC, and Persistence API;
- Owner Isolation, Service Role, and Browser Write boundaries;
- Preview and Production data;
- all existing Release Tags.

Not implemented in Task 2.3-A:

- Registry Attribution v2;
- Registry Signal Mapping v1;
- Classifier Contract v2;
- Snapshot Contract v2;
- Manifest Contract v2;
- v2 Persistence or publication integration.

If a later Gate cannot implement its reserved identity without changing a frozen boundary, it must stop and request separate authorization.

## 9. Security

The Bundle contains version identities only. It cannot contain GitHub Tokens, Authorization Headers, Service Role credentials, raw queries, upstream bodies, database errors, Owner identifiers, environment names, deployment IDs, timestamps, random values, or sensitive payloads.

The runtime contract remains server-only and exposes one stable, credential-free validation error.
