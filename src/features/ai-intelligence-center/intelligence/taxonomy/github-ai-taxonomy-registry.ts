import "server-only";

import {
  GITHUB_AI_SUPPORTED_CATEGORY_SLUGS,
  type GithubAiCategorySlug,
  type GithubAiTaxonomyRegistryDefinition,
} from "@/features/ai-intelligence-center/intelligence/taxonomy/github-ai-taxonomy-contract";
import {
  GITHUB_AI_TAXONOMY_V1,
  GITHUB_AI_TAXONOMY_V1_VERSION,
  type GithubAiTaxonomyV1CategorySlug,
} from "@/features/ai-intelligence-center/intelligence/taxonomy/github-ai-taxonomy-v1";
import type { GithubAiSearchProfileV1Id } from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry-v1";

export type GithubAiTaxonomyVersion =
  typeof GITHUB_AI_TAXONOMY_V1_VERSION;

export type GithubAiTaxonomyCategorySlug =
  GithubAiTaxonomyV1CategorySlug;

export type GithubAiTaxonomyRegistry = GithubAiTaxonomyRegistryDefinition<
  GithubAiTaxonomyVersion,
  GithubAiTaxonomyCategorySlug,
  GithubAiSearchProfileV1Id
>;

export class GithubAiTaxonomyRegistryError extends Error {
  readonly code = "GITHUB_AI_TAXONOMY_REGISTRY_INVALID" as const;

  constructor() {
    super("GitHub AI taxonomy registry is invalid.");
    this.name = "GithubAiTaxonomyRegistryError";
  }
}

function invalidRegistry(): never {
  throw new GithubAiTaxonomyRegistryError();
}

function validateTerm(term: string) {
  if (
    term.trim().length === 0 ||
    term !== term.trim() ||
    term !== term.toLowerCase()
  ) {
    invalidRegistry();
  }
}

function validateRegistry(registry: GithubAiTaxonomyRegistry) {
  const categorySlugs = new Set<GithubAiCategorySlug>();
  const ruleIds = new Set<string>();

  if (
    registry.version !== GITHUB_AI_TAXONOMY_V1_VERSION ||
    registry.semanticContractVersion !==
      "github-ai-intelligence-semantics-v1" ||
    registry.categories.length !== GITHUB_AI_SUPPORTED_CATEGORY_SLUGS.length ||
    registry.classificationPolicy.secondaryMinimumConfidence >=
      registry.classificationPolicy.primaryMinimumConfidence ||
    registry.classificationPolicy.primaryMinimumConfidence >
      registry.classificationPolicy.maximumConfidence ||
    registry.matchedSignalPolicy.maximumSignalsPerCategory < 1
  ) {
    invalidRegistry();
  }

  for (const [categoryOrder, category] of registry.categories.entries()) {
    if (
      category.slug !== GITHUB_AI_SUPPORTED_CATEGORY_SLUGS[categoryOrder] ||
      category.registryOrder !== categoryOrder ||
      categorySlugs.has(category.slug) ||
      category.displayName.trim().length === 0 ||
      category.description.trim().length === 0 ||
      category.rules.length === 0
    ) {
      invalidRegistry();
    }

    categorySlugs.add(category.slug);
    let hasNonProfileRule = false;

    for (const taxonomyRule of category.rules) {
      if (
        taxonomyRule.category !== category.slug ||
        !taxonomyRule.id.startsWith(`${category.slug}.`) ||
        ruleIds.has(taxonomyRule.id) ||
        !Number.isFinite(taxonomyRule.weight) ||
        taxonomyRule.weight <= 0 ||
        taxonomyRule.weight > 1 ||
        taxonomyRule.terms.length === 0 ||
        new Set(taxonomyRule.terms).size !== taxonomyRule.terms.length
      ) {
        invalidRegistry();
      }

      ruleIds.add(taxonomyRule.id);
      taxonomyRule.terms.forEach(validateTerm);

      if (taxonomyRule.signal === "search-profile") {
        if (
          taxonomyRule.matcher !== "exact" ||
          taxonomyRule.weight >=
            registry.classificationPolicy.secondaryMinimumConfidence
        ) {
          invalidRegistry();
        }
      } else {
        hasNonProfileRule = true;
      }
    }

    if (!hasNonProfileRule) {
      invalidRegistry();
    }
  }

  return registry;
}

const registries = Object.freeze([
  validateRegistry(GITHUB_AI_TAXONOMY_V1),
]);

const registryByVersion = new Map<GithubAiTaxonomyVersion, GithubAiTaxonomyRegistry>(
  registries.map((registry) => [registry.version, registry]),
);

export function listGithubAiTaxonomyVersions(): readonly GithubAiTaxonomyVersion[] {
  return Object.freeze(registries.map(({ version }) => version));
}

export function getGithubAiTaxonomyRegistry(
  version: string,
): GithubAiTaxonomyRegistry {
  const registry = registryByVersion.get(version as GithubAiTaxonomyVersion);

  if (!registry) {
    return invalidRegistry();
  }

  return registry;
}
