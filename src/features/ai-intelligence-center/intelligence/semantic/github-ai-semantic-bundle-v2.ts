import "server-only";

import { createHash } from "node:crypto";

export const GITHUB_AI_SEMANTIC_BUNDLE_V2_VERSION =
  "github-ai-semantic-bundle-v2" as const;
export const GITHUB_AI_CANONICAL_JSON_V1_VERSION =
  "github-ai-canonical-json-v1" as const;
export const GITHUB_AI_SEMANTIC_BUNDLE_DIGEST_ALGORITHM = "sha256" as const;

export const GITHUB_AI_SEMANTIC_BUNDLE_V2_CANONICAL_FIELDS = Object.freeze([
  "algorithmVersion",
  "bundleVersion",
  "canonicalizationVersion",
  "classifierAlgorithmVersion",
  "classifierContractVersion",
  "digestAlgorithm",
  "manifestContractVersion",
  "registrySignalMappingVersion",
  "registryVersion",
  "scoreBreakdownVersion",
  "semanticContractVersion",
  "snapshotContractVersion",
  "sourceAttributionVersion",
  "taxonomyVersion",
  "weightVersion",
] as const);

export type GithubAiSemanticBundleV2 = Readonly<{
  algorithmVersion: "github-ai-ranking-v1";
  bundleVersion: typeof GITHUB_AI_SEMANTIC_BUNDLE_V2_VERSION;
  canonicalizationVersion: typeof GITHUB_AI_CANONICAL_JSON_V1_VERSION;
  classifierAlgorithmVersion: "github-ai-classifier-v1";
  classifierContractVersion: "github-ai-classifier-contract-v2";
  digestAlgorithm: typeof GITHUB_AI_SEMANTIC_BUNDLE_DIGEST_ALGORITHM;
  manifestContractVersion: "github-ai-publication-manifest-v2";
  registrySignalMappingVersion: "github-ai-registry-signal-mapping-v1";
  registryVersion: "github-ai-search-profiles-v3";
  scoreBreakdownVersion: "github-ai-score-breakdown-v1";
  semanticContractVersion: "github-ai-intelligence-semantics-v1";
  snapshotContractVersion: "github-ai-ranking-snapshot-v2";
  sourceAttributionVersion: "github-ai-registry-attribution-v2";
  taxonomyVersion: "github-ai-taxonomy-v1";
  weightVersion: "github-ai-ranking-v1";
}>;

export const GITHUB_AI_SEMANTIC_BUNDLE_V2 = Object.freeze({
  algorithmVersion: "github-ai-ranking-v1",
  bundleVersion: GITHUB_AI_SEMANTIC_BUNDLE_V2_VERSION,
  canonicalizationVersion: GITHUB_AI_CANONICAL_JSON_V1_VERSION,
  classifierAlgorithmVersion: "github-ai-classifier-v1",
  classifierContractVersion: "github-ai-classifier-contract-v2",
  digestAlgorithm: GITHUB_AI_SEMANTIC_BUNDLE_DIGEST_ALGORITHM,
  manifestContractVersion: "github-ai-publication-manifest-v2",
  registrySignalMappingVersion: "github-ai-registry-signal-mapping-v1",
  registryVersion: "github-ai-search-profiles-v3",
  scoreBreakdownVersion: "github-ai-score-breakdown-v1",
  semanticContractVersion: "github-ai-intelligence-semantics-v1",
  snapshotContractVersion: "github-ai-ranking-snapshot-v2",
  sourceAttributionVersion: "github-ai-registry-attribution-v2",
  taxonomyVersion: "github-ai-taxonomy-v1",
  weightVersion: "github-ai-ranking-v1",
} as const satisfies GithubAiSemanticBundleV2);

export class GithubAiSemanticBundleV2Error extends Error {
  readonly code = "GITHUB_AI_SEMANTIC_BUNDLE_V2_INVALID" as const;

  constructor() {
    super("GitHub AI semantic bundle v2 is invalid or unsupported.");
    this.name = "GithubAiSemanticBundleV2Error";
  }
}

function invalidBundle(): never {
  throw new GithubAiSemanticBundleV2Error();
}

function isPlainExactRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);

  if (prototype !== Object.prototype && prototype !== null) {
    return false;
  }

  if (Object.getOwnPropertySymbols(value).length !== 0) {
    return false;
  }

  const ownPropertyNames = Object.getOwnPropertyNames(value);
  const enumerableKeys = Object.keys(value);

  if (ownPropertyNames.length !== enumerableKeys.length) {
    return false;
  }

  return enumerableKeys.every((key) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);

    return (
      descriptor?.enumerable === true &&
      "value" in descriptor &&
      typeof descriptor.value === "string"
    );
  });
}

function hasExactCanonicalFields(record: Record<string, unknown>) {
  const keys = Object.keys(record).sort();

  return (
    keys.length === GITHUB_AI_SEMANTIC_BUNDLE_V2_CANONICAL_FIELDS.length &&
    keys.every(
      (key, index) =>
        key === GITHUB_AI_SEMANTIC_BUNDLE_V2_CANONICAL_FIELDS[index],
    )
  );
}

export function validateGithubAiSemanticBundleV2(
  value: unknown,
): GithubAiSemanticBundleV2 {
  if (!isPlainExactRecord(value) || !hasExactCanonicalFields(value)) {
    return invalidBundle();
  }

  for (const field of GITHUB_AI_SEMANTIC_BUNDLE_V2_CANONICAL_FIELDS) {
    if (value[field] !== GITHUB_AI_SEMANTIC_BUNDLE_V2[field]) {
      return invalidBundle();
    }
  }

  return GITHUB_AI_SEMANTIC_BUNDLE_V2;
}

export function getGithubAiSemanticBundleV2(
  bundleVersion: string,
): GithubAiSemanticBundleV2 {
  if (bundleVersion !== GITHUB_AI_SEMANTIC_BUNDLE_V2_VERSION) {
    return invalidBundle();
  }

  return GITHUB_AI_SEMANTIC_BUNDLE_V2;
}

export function canonicalizeGithubAiSemanticBundleV2(value: unknown): string {
  const bundle = validateGithubAiSemanticBundleV2(value);
  const ordered: Record<string, string> = {};

  for (const field of GITHUB_AI_SEMANTIC_BUNDLE_V2_CANONICAL_FIELDS) {
    ordered[field] = bundle[field];
  }

  return JSON.stringify(ordered);
}

export function digestGithubAiSemanticBundleV2(value: unknown): string {
  return createHash(GITHUB_AI_SEMANTIC_BUNDLE_DIGEST_ALGORITHM)
    .update(canonicalizeGithubAiSemanticBundleV2(value), "utf8")
    .digest("hex");
}
