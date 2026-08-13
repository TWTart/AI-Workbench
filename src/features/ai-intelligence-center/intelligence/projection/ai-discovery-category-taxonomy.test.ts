import { describe, expect, it, vi } from "vitest";

import {
  AI_DISCOVERY_CATEGORY_IDS,
  AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1,
  AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION,
  AiDiscoveryCategoryTaxonomyError,
  getAiDiscoveryCategoryProjectionTaxonomy,
} from "@/features/ai-intelligence-center/intelligence/projection/ai-discovery-category-taxonomy";

vi.mock("server-only", () => ({}));

describe("AI Discovery Category Projection Taxonomy v1", () => {
  it("freezes the append-only eight-category identity contract", () => {
    const registry = getAiDiscoveryCategoryProjectionTaxonomy(
      AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION,
    );

    expect(registry).toBe(AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1);
    expect(registry.categories.map(({ categoryId }) => categoryId)).toEqual(
      AI_DISCOVERY_CATEGORY_IDS,
    );
    expect(registry.categories.map(({ categoryName }) => categoryName)).toEqual([
      "AI Agent",
      "LLM",
      "Coding AI",
      "Image AI",
      "Video AI",
      "Audio AI",
      "AI Framework",
      "Developer Tools",
    ]);
    expect(
      registry.categories.every(
        ({ taxonomyVersion }) =>
          taxonomyVersion ===
          AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION,
      ),
    ).toBe(true);
  });

  it("deep-freezes category and matching rule definitions", () => {
    const registry = AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1;

    expect(Object.isFrozen(registry)).toBe(true);
    expect(Object.isFrozen(registry.categories)).toBe(true);
    expect(registry.categories.every(Object.isFrozen)).toBe(true);
    expect(registry.categories.every(({ rules }) => Object.isFrozen(rules))).toBe(
      true,
    );
    expect(
      registry.categories.every(({ rules }) =>
        rules.every(
          (rule) => Object.isFrozen(rule) && Object.isFrozen(rule.terms),
        ),
      ),
    ).toBe(true);
  });

  it("keeps category and rule identities unique and deterministic", () => {
    const registry = AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1;
    const categoryIds = registry.categories.map(({ categoryId }) => categoryId);
    const ruleIds = registry.categories.flatMap(({ rules }) =>
      rules.map(({ ruleId }) => ruleId),
    );

    expect(new Set(categoryIds).size).toBe(categoryIds.length);
    expect(new Set(ruleIds).size).toBe(ruleIds.length);
    expect(registry.categories.map(({ registryOrder }) => registryOrder)).toEqual(
      [0, 1, 2, 3, 4, 5, 6, 7],
    );
  });

  it("rejects unknown versions without falling back to latest", () => {
    expect(() =>
      getAiDiscoveryCategoryProjectionTaxonomy(
        "ai-discovery-category-projection-taxonomy-v2",
      ),
    ).toThrow(AiDiscoveryCategoryTaxonomyError);
  });
});
