import { describe, expect, it, vi } from "vitest";

import { GITHUB_AI_CLASSIFIER_V1_VERSION } from "@/features/ai-intelligence-center/intelligence/classification/github-ai-classifier";
import { GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION } from "@/features/ai-intelligence-center/intelligence/growth/github-ai-growth-calculator";
import { GITHUB_AI_PUBLICATION_MANIFEST_V1_VERSION } from "@/features/ai-intelligence-center/intelligence/manifest/github-ai-publication-manifest";
import { GITHUB_AI_RANKING_SNAPSHOT_V1_VERSION } from "@/features/ai-intelligence-center/intelligence/snapshot/github-ai-ranking-snapshot";
import {
  canonicalizeGithubAiSemanticBundleV2,
  digestGithubAiSemanticBundleV2,
  getGithubAiSemanticBundleV2,
  GITHUB_AI_SEMANTIC_BUNDLE_V2,
  GITHUB_AI_SEMANTIC_BUNDLE_V2_CANONICAL_FIELDS,
  GITHUB_AI_SEMANTIC_BUNDLE_V2_VERSION,
  GithubAiSemanticBundleV2Error,
  validateGithubAiSemanticBundleV2,
} from "@/features/ai-intelligence-center/intelligence/semantic/github-ai-semantic-bundle-v2";
import { GITHUB_AI_SEARCH_PROFILE_REGISTRY_V1_VERSION } from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry-v1";

vi.mock("server-only", () => ({}));

const expectedCanonicalJson =
  '{"algorithmVersion":"github-ai-ranking-v1","bundleVersion":"github-ai-semantic-bundle-v2","canonicalizationVersion":"github-ai-canonical-json-v1","classifierAlgorithmVersion":"github-ai-classifier-v1","classifierContractVersion":"github-ai-classifier-contract-v2","digestAlgorithm":"sha256","manifestContractVersion":"github-ai-publication-manifest-v2","registrySignalMappingVersion":"github-ai-registry-signal-mapping-v1","registryVersion":"github-ai-search-profiles-v3","scoreBreakdownVersion":"github-ai-score-breakdown-v1","semanticContractVersion":"github-ai-intelligence-semantics-v1","snapshotContractVersion":"github-ai-ranking-snapshot-v2","sourceAttributionVersion":"github-ai-registry-attribution-v2","taxonomyVersion":"github-ai-taxonomy-v1","weightVersion":"github-ai-ranking-v1"}';

describe("GitHub AI Semantic Bundle v2", () => {
  it("freezes the exact append-only version identity", () => {
    expect(GITHUB_AI_SEMANTIC_BUNDLE_V2).toEqual({
      algorithmVersion: "github-ai-ranking-v1",
      bundleVersion: "github-ai-semantic-bundle-v2",
      canonicalizationVersion: "github-ai-canonical-json-v1",
      classifierAlgorithmVersion: "github-ai-classifier-v1",
      classifierContractVersion: "github-ai-classifier-contract-v2",
      digestAlgorithm: "sha256",
      manifestContractVersion: "github-ai-publication-manifest-v2",
      registrySignalMappingVersion: "github-ai-registry-signal-mapping-v1",
      registryVersion: "github-ai-search-profiles-v3",
      scoreBreakdownVersion: "github-ai-score-breakdown-v1",
      semanticContractVersion: "github-ai-intelligence-semantics-v1",
      snapshotContractVersion: "github-ai-ranking-snapshot-v2",
      sourceAttributionVersion: "github-ai-registry-attribution-v2",
      taxonomyVersion: "github-ai-taxonomy-v1",
      weightVersion: "github-ai-ranking-v1",
    });
    expect(Object.isFrozen(GITHUB_AI_SEMANTIC_BUNDLE_V2)).toBe(true);
    expect(Object.isFrozen(GITHUB_AI_SEMANTIC_BUNDLE_V2_CANONICAL_FIELDS)).toBe(
      true,
    );
  });

  it("uses one stable lexicographic field order and canonical JSON", () => {
    expect(GITHUB_AI_SEMANTIC_BUNDLE_V2_CANONICAL_FIELDS).toEqual(
      [...GITHUB_AI_SEMANTIC_BUNDLE_V2_CANONICAL_FIELDS].sort(),
    );
    expect(canonicalizeGithubAiSemanticBundleV2(GITHUB_AI_SEMANTIC_BUNDLE_V2)).toBe(
      expectedCanonicalJson,
    );
  });

  it("produces the same digest regardless of input property insertion order", () => {
    const reversed = Object.fromEntries(
      Object.entries(GITHUB_AI_SEMANTIC_BUNDLE_V2).reverse(),
    );

    expect(canonicalizeGithubAiSemanticBundleV2(reversed)).toBe(
      expectedCanonicalJson,
    );
    expect(digestGithubAiSemanticBundleV2(reversed)).toBe(
      digestGithubAiSemanticBundleV2(GITHUB_AI_SEMANTIC_BUNDLE_V2),
    );
  });

  it("matches the frozen SHA-256 golden digest", () => {
    expect(digestGithubAiSemanticBundleV2(GITHUB_AI_SEMANTIC_BUNDLE_V2)).toBe(
      "4331f32c6b57ba1138204c96045545f023d034a7bba1b24e729bcaa6242fd10e",
    );
  });

  it.each(GITHUB_AI_SEMANTIC_BUNDLE_V2_CANONICAL_FIELDS)(
    "fails closed for an unsupported %s",
    (field) => {
      expect(() =>
        validateGithubAiSemanticBundleV2({
          ...GITHUB_AI_SEMANTIC_BUNDLE_V2,
          [field]: "unsupported-version",
        }),
      ).toThrowError(
        expect.objectContaining({
          code: "GITHUB_AI_SEMANTIC_BUNDLE_V2_INVALID",
        }),
      );
    },
  );

  it("fails closed for missing, extra, hidden, accessor, and symbol fields", () => {
    const missing = { ...GITHUB_AI_SEMANTIC_BUNDLE_V2 } as Record<
      string,
      unknown
    >;
    delete missing.registryVersion;

    const hidden = { ...GITHUB_AI_SEMANTIC_BUNDLE_V2 };
    Object.defineProperty(hidden, "hidden", {
      enumerable: false,
      value: "unsupported",
    });

    const accessor = { ...GITHUB_AI_SEMANTIC_BUNDLE_V2 } as Record<
      string,
      unknown
    >;
    Object.defineProperty(accessor, "registryVersion", {
      enumerable: true,
      get: () => "github-ai-search-profiles-v3",
    });

    const symbolField = {
      ...GITHUB_AI_SEMANTIC_BUNDLE_V2,
      [Symbol("hidden")]: "unsupported",
    };

    for (const value of [
      missing,
      { ...GITHUB_AI_SEMANTIC_BUNDLE_V2, extraVersion: "v1" },
      hidden,
      accessor,
      symbolField,
    ]) {
      expect(() => validateGithubAiSemanticBundleV2(value)).toThrow(
        GithubAiSemanticBundleV2Error,
      );
    }
  });

  it("fails closed for unknown bundle dispatch without aliases", () => {
    expect(
      getGithubAiSemanticBundleV2(GITHUB_AI_SEMANTIC_BUNDLE_V2_VERSION),
    ).toBe(GITHUB_AI_SEMANTIC_BUNDLE_V2);

    for (const version of [
      "github-ai-semantic-bundle-v1",
      "github-ai-semantic-bundle-v3",
      "latest",
      "",
    ]) {
      expect(() => getGithubAiSemanticBundleV2(version)).toThrow(
        GithubAiSemanticBundleV2Error,
      );
    }
  });

  it("returns the single frozen canonical instance after validation", () => {
    expect(
      validateGithubAiSemanticBundleV2({ ...GITHUB_AI_SEMANTIC_BUNDLE_V2 }),
    ).toBe(GITHUB_AI_SEMANTIC_BUNDLE_V2);
  });

  it("preserves the historical v1 contract family identities", () => {
    expect(GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION).toBe(
      "github-ai-intelligence-semantics-v1",
    );
    expect(GITHUB_AI_SEARCH_PROFILE_REGISTRY_V1_VERSION).toBe(
      "github-ai-search-profiles-v1",
    );
    expect(GITHUB_AI_CLASSIFIER_V1_VERSION).toBe("github-ai-classifier-v1");
    expect(GITHUB_AI_RANKING_SNAPSHOT_V1_VERSION).toBe(
      "github-ai-ranking-snapshot-v1",
    );
    expect(GITHUB_AI_PUBLICATION_MANIFEST_V1_VERSION).toBe(
      "github-ai-publication-manifest-v1",
    );
  });
});
