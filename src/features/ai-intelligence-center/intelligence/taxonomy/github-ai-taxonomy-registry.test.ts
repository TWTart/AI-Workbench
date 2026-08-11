import { describe, expect, it, vi } from "vitest";

import {
  GITHUB_AI_SUPPORTED_CATEGORY_SLUGS,
  type GithubAiTaxonomyRuleDefinition,
} from "@/features/ai-intelligence-center/intelligence/taxonomy/github-ai-taxonomy-contract";
import {
  getGithubAiTaxonomyRegistry,
  GithubAiTaxonomyRegistryError,
  listGithubAiTaxonomyVersions,
} from "@/features/ai-intelligence-center/intelligence/taxonomy/github-ai-taxonomy-registry";
import {
  GITHUB_AI_TAXONOMY_V1,
  GITHUB_AI_TAXONOMY_V1_VERSION,
} from "@/features/ai-intelligence-center/intelligence/taxonomy/github-ai-taxonomy-v1";
import { GITHUB_AI_SEARCH_PROFILE_REGISTRY_V1 } from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry-v1";

vi.mock("server-only", () => ({}));

function allRules(): readonly GithubAiTaxonomyRuleDefinition[] {
  return GITHUB_AI_TAXONOMY_V1.categories.flatMap(
    (category) => category.rules,
  );
}

describe("GitHub AI taxonomy registry", () => {
  it("publishes one explicit append-only version", () => {
    expect(listGithubAiTaxonomyVersions()).toEqual([
      "github-ai-taxonomy-v1",
    ]);
    expect(Object.isFrozen(listGithubAiTaxonomyVersions())).toBe(true);
    expect(GITHUB_AI_TAXONOMY_V1.version).toBe(
      GITHUB_AI_TAXONOMY_V1_VERSION,
    );
    expect(GITHUB_AI_TAXONOMY_V1.semanticContractVersion).toBe(
      "github-ai-intelligence-semantics-v1",
    );
  });

  it("requires callers to select a published version", () => {
    expect(
      getGithubAiTaxonomyRegistry("github-ai-taxonomy-v1"),
    ).toBe(GITHUB_AI_TAXONOMY_V1);
    expect(() =>
      getGithubAiTaxonomyRegistry("github-ai-taxonomy-v2"),
    ).toThrow(GithubAiTaxonomyRegistryError);
  });

  it("uses exactly the six frozen database category slugs in stable order", () => {
    expect(
      GITHUB_AI_TAXONOMY_V1.categories.map(({ slug }) => slug),
    ).toEqual(GITHUB_AI_SUPPORTED_CATEGORY_SLUGS);
    expect(
      GITHUB_AI_TAXONOMY_V1.categories.map(
        ({ registryOrder }) => registryOrder,
      ),
    ).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("deep-freezes every published semantic field", () => {
    expect(Object.isFrozen(GITHUB_AI_TAXONOMY_V1)).toBe(true);
    expect(Object.isFrozen(GITHUB_AI_TAXONOMY_V1.categories)).toBe(true);
    expect(Object.isFrozen(GITHUB_AI_TAXONOMY_V1.classificationPolicy)).toBe(
      true,
    );
    expect(Object.isFrozen(GITHUB_AI_TAXONOMY_V1.matchedSignalPolicy)).toBe(
      true,
    );
    expect(Object.isFrozen(GITHUB_AI_TAXONOMY_V1.unclassifiedPolicy)).toBe(
      true,
    );

    for (const category of GITHUB_AI_TAXONOMY_V1.categories) {
      expect(Object.isFrozen(category)).toBe(true);
      expect(Object.isFrozen(category.rules)).toBe(true);

      for (const taxonomyRule of category.rules) {
        expect(Object.isFrozen(taxonomyRule)).toBe(true);
        expect(Object.isFrozen(taxonomyRule.terms)).toBe(true);
      }
    }
  });

  it("keeps Category semantics separate from Search Profile discovery", () => {
    const categorySlugs = new Set(
      GITHUB_AI_TAXONOMY_V1.categories.map(({ slug }) => slug),
    );
    const profileIds = new Set(
      GITHUB_AI_SEARCH_PROFILE_REGISTRY_V1.profiles.map(({ id }) => id),
    );

    expect([...profileIds]).not.toEqual([...categorySlugs]);
    expect(profileIds.size).toBe(8);
    expect(categorySlugs.size).toBe(6);

    for (const category of GITHUB_AI_TAXONOMY_V1.categories) {
      expect(
        category.rules.some(({ signal }) => signal !== "search-profile"),
      ).toBe(true);

      for (const taxonomyRule of category.rules) {
        if (taxonomyRule.signal === "search-profile") {
          expect(taxonomyRule.weight).toBeLessThan(
            GITHUB_AI_TAXONOMY_V1.classificationPolicy
              .secondaryMinimumConfidence,
          );
          expect(
            taxonomyRule.terms.every((profileId) =>
              profileIds.has(profileId),
            ),
          ).toBe(true);
        }
      }
    }
  });

  it("uses globally unique immutable Rule IDs scoped to their Category", () => {
    const rules = allRules();
    const ruleIds = rules.map(({ id }) => id);

    expect(new Set(ruleIds).size).toBe(ruleIds.length);

    for (const taxonomyRule of rules) {
      expect(taxonomyRule.id.startsWith(`${taxonomyRule.category}.`)).toBe(
        true,
      );
      expect(taxonomyRule.weight).toBeGreaterThan(0);
      expect(taxonomyRule.weight).toBeLessThanOrEqual(1);
      expect(new Set(taxonomyRule.terms).size).toBe(
        taxonomyRule.terms.length,
      );
    }
  });

  it("defines deterministic classification policy without executing it", () => {
    expect(GITHUB_AI_TAXONOMY_V1.classificationPolicy).toEqual({
      confidenceAggregation: "capped-sum-distinct-rules",
      maximumConfidence: 1,
      primaryMinimumConfidence: 0.6,
      secondaryMinimumConfidence: 0.4,
      primarySelection: "highest-confidence-then-registry-order",
      secondarySelection: "all-qualified-except-primary",
      multipleTermsInOneRuleCountOnce: true,
      requirePrimaryForSecondary: true,
    });
  });

  it("represents unclassified as an empty non-persisted category set", () => {
    expect(GITHUB_AI_TAXONOMY_V1.unclassifiedPolicy).toEqual({
      representation: "empty-category-set",
      persistedCategoryValue: false,
      confidence: null,
    });
    expect(GITHUB_AI_SUPPORTED_CATEGORY_SLUGS).not.toContain(
      "unclassified",
    );
  });

  it("forbids raw query and repository text in matched signal policy", () => {
    expect(GITHUB_AI_TAXONOMY_V1.matchedSignalPolicy).toMatchObject({
      storesRuleId: true,
      storesSignalType: true,
      storesBoundedEvidenceIdentifier: true,
      storesRawQuery: false,
      storesRawRepositoryText: false,
    });
    expect(JSON.stringify(GITHUB_AI_TAXONOMY_V1)).not.toContain("query");
  });
});
