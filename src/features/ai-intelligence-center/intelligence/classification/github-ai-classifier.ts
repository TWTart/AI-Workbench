import "server-only";

import type { GithubAiTaxonomyRuleDefinition } from "@/features/ai-intelligence-center/intelligence/taxonomy/github-ai-taxonomy-contract";
import {
  getGithubAiTaxonomyRegistry,
  type GithubAiTaxonomyCategorySlug,
  type GithubAiTaxonomyRegistry,
  type GithubAiTaxonomyVersion,
} from "@/features/ai-intelligence-center/intelligence/taxonomy/github-ai-taxonomy-registry";
import type { NormalizedGithubRepository } from "@/features/ai-intelligence-center/ingestion/github-repository-domain";
import { GITHUB_AI_SEARCH_PROFILE_REGISTRY_V1 } from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry-v1";

export const GITHUB_AI_CLASSIFIER_V1_VERSION =
  "github-ai-classifier-v1" as const;

export type GithubAiClassifierVersion =
  typeof GITHUB_AI_CLASSIFIER_V1_VERSION;

export type GithubAiClassifierInput = Readonly<{
  taxonomyVersion: string;
  repository: NormalizedGithubRepository;
  matchedProfileIds: readonly string[];
}>;

export type GithubAiMatchedClassificationSignal = Readonly<{
  ruleId: string;
  signal:
    | "repository-name"
    | "description"
    | "github-topic"
    | "language"
    | "search-profile";
  evidenceIdentifier: string;
}>;

export type GithubAiCategoryClassification = Readonly<{
  category: GithubAiTaxonomyCategorySlug;
  isPrimary: boolean;
  confidence: number;
  matchedSignals: readonly GithubAiMatchedClassificationSignal[];
  classifierVersion: GithubAiClassifierVersion;
  taxonomyVersion: GithubAiTaxonomyVersion;
}>;

export type GithubAiClassificationResult = Readonly<{
  githubRepositoryId: number;
  classifierVersion: GithubAiClassifierVersion;
  taxonomyVersion: GithubAiTaxonomyVersion;
  primaryCategory: GithubAiTaxonomyCategorySlug | null;
  unclassified: boolean;
  classifications: readonly GithubAiCategoryClassification[];
}>;

export class GithubAiClassifierError extends Error {
  readonly code = "GITHUB_AI_CLASSIFIER_INVALID_INPUT" as const;

  constructor() {
    super("GitHub AI classifier input is invalid.");
    this.name = "GithubAiClassifierError";
  }
}

type NormalizedSignals = Readonly<{
  repositoryName: string;
  description: string;
  githubTopics: ReadonlySet<string>;
  language: string | null;
  matchedProfileIds: ReadonlySet<string>;
}>;

type EvaluatedCategory = Readonly<{
  category: GithubAiTaxonomyCategorySlug;
  registryOrder: number;
  confidence: number;
  matchedSignals: readonly GithubAiMatchedClassificationSignal[];
}>;

const maximumRepositoryNameLength = 200;
const maximumDescriptionLength = 10_000;
const maximumLanguageLength = 100;
const maximumTopicLength = 100;
const maximumTopics = 100;
const maximumEvidenceIdentifierLength = 200;

const knownProfileIds = new Set<string>(
  GITHUB_AI_SEARCH_PROFILE_REGISTRY_V1.profiles.map(({ id }) => id),
);

function invalidInput(): never {
  throw new GithubAiClassifierError();
}

function normalizeText(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\p{Pd}_./:\\]+/gu, " ")
    .trim();
}

function requireBoundedString(
  value: unknown,
  maximumLength: number,
  allowEmpty = false,
) {
  if (
    typeof value !== "string" ||
    value.length > maximumLength ||
    (!allowEmpty && value.trim().length === 0)
  ) {
    return invalidInput();
  }

  return value;
}

function normalizeInput(input: GithubAiClassifierInput): NormalizedSignals {
  const repository = input.repository;

  if (
    typeof repository !== "object" ||
    repository === null ||
    !Number.isSafeInteger(repository.githubRepositoryId) ||
    repository.githubRepositoryId <= 0 ||
    (repository.description !== null &&
      typeof repository.description !== "string") ||
    (repository.language !== null && typeof repository.language !== "string") ||
    !Array.isArray(repository.githubTopics) ||
    repository.githubTopics.length > maximumTopics ||
    !Array.isArray(input.matchedProfileIds) ||
    input.matchedProfileIds.length > knownProfileIds.size ||
    new Set(input.matchedProfileIds).size !== input.matchedProfileIds.length
  ) {
    invalidInput();
  }

  const repositoryName = normalizeText(
    requireBoundedString(
      repository.repositoryName,
      maximumRepositoryNameLength,
    ),
  );
  const description = normalizeText(
    requireBoundedString(
      repository.description ?? "",
      maximumDescriptionLength,
      true,
    ),
  );
  const language =
    repository.language === null
      ? null
      : normalizeText(
          requireBoundedString(
            repository.language,
            maximumLanguageLength,
          ),
        );
  const githubTopics = new Set(
    repository.githubTopics.map((topic) =>
      normalizeText(
        requireBoundedString(topic, maximumTopicLength),
      ),
    ),
  );

  for (const profileId of input.matchedProfileIds) {
    if (typeof profileId !== "string" || !knownProfileIds.has(profileId)) {
      invalidInput();
    }
  }

  return Object.freeze({
    repositoryName,
    description,
    githubTopics,
    language,
    matchedProfileIds: new Set(input.matchedProfileIds),
  });
}

function containsNormalizedPhrase(source: string, term: string) {
  const normalizedTerm = normalizeText(term);

  if (normalizedTerm.length === 0) {
    return false;
  }

  return ` ${source} `.includes(` ${normalizedTerm} `);
}

function firstMatchingTerm(
  taxonomyRule: GithubAiTaxonomyRuleDefinition,
  signals: NormalizedSignals,
) {
  if (taxonomyRule.signal === "repository-name") {
    return taxonomyRule.terms.find((term) =>
      containsNormalizedPhrase(signals.repositoryName, term),
    );
  }

  if (taxonomyRule.signal === "description") {
    return taxonomyRule.terms.find((term) =>
      containsNormalizedPhrase(signals.description, term),
    );
  }

  if (taxonomyRule.signal === "github-topic") {
    return taxonomyRule.terms.find((term) =>
      signals.githubTopics.has(normalizeText(term)),
    );
  }

  if (taxonomyRule.signal === "language") {
    return taxonomyRule.terms.find(
      (term) => signals.language === normalizeText(term),
    );
  }

  return taxonomyRule.terms.find((term) =>
    signals.matchedProfileIds.has(term),
  );
}

function matchedSignal(
  taxonomyRule: GithubAiTaxonomyRuleDefinition,
  matchedTerm: string,
): GithubAiMatchedClassificationSignal {
  const evidenceIdentifier = `${taxonomyRule.signal}:${matchedTerm}`;

  if (
    taxonomyRule.id.length > maximumEvidenceIdentifierLength ||
    evidenceIdentifier.length > maximumEvidenceIdentifierLength
  ) {
    invalidInput();
  }

  return Object.freeze({
    ruleId: taxonomyRule.id,
    signal: taxonomyRule.signal,
    evidenceIdentifier,
  });
}

function roundConfidence(value: number) {
  return Number(value.toFixed(4));
}

function evaluateCategories(
  registry: GithubAiTaxonomyRegistry,
  signals: NormalizedSignals,
): readonly EvaluatedCategory[] {
  return Object.freeze(
    registry.categories.map((category) => {
      const matchedSignals: GithubAiMatchedClassificationSignal[] = [];
      let confidence = 0;

      for (const taxonomyRule of category.rules) {
        const matchedTerm = firstMatchingTerm(taxonomyRule, signals);

        if (matchedTerm === undefined) {
          continue;
        }

        matchedSignals.push(matchedSignal(taxonomyRule, matchedTerm));
        confidence += taxonomyRule.weight;
      }

      if (
        matchedSignals.length >
        registry.matchedSignalPolicy.maximumSignalsPerCategory
      ) {
        invalidInput();
      }

      return Object.freeze({
        category: category.slug,
        registryOrder: category.registryOrder,
        confidence: roundConfidence(
          Math.min(
            registry.classificationPolicy.maximumConfidence,
            confidence,
          ),
        ),
        matchedSignals: Object.freeze(matchedSignals),
      });
    }),
  );
}

function selectPrimary(
  evaluated: readonly EvaluatedCategory[],
  registry: GithubAiTaxonomyRegistry,
) {
  return evaluated
    .filter(
      ({ confidence }) =>
        confidence >=
        registry.classificationPolicy.primaryMinimumConfidence,
    )
    .sort(
      (left, right) =>
        right.confidence - left.confidence ||
        left.registryOrder - right.registryOrder,
    )[0] ?? null;
}

function toClassification(
  evaluated: EvaluatedCategory,
  isPrimary: boolean,
  registry: GithubAiTaxonomyRegistry,
): GithubAiCategoryClassification {
  return Object.freeze({
    category: evaluated.category,
    isPrimary,
    confidence: evaluated.confidence,
    matchedSignals: evaluated.matchedSignals,
    classifierVersion: GITHUB_AI_CLASSIFIER_V1_VERSION,
    taxonomyVersion: registry.version,
  });
}

export function classifyGithubAiRepository(
  input: GithubAiClassifierInput,
): GithubAiClassificationResult {
  let registry: GithubAiTaxonomyRegistry;

  if (typeof input !== "object" || input === null) {
    return invalidInput();
  }

  try {
    registry = getGithubAiTaxonomyRegistry(input.taxonomyVersion);
  } catch {
    throw new GithubAiClassifierError();
  }

  const signals = normalizeInput(input);
  const evaluated = evaluateCategories(registry, signals);
  const primary = selectPrimary(evaluated, registry);

  if (primary === null) {
    return Object.freeze({
      githubRepositoryId: input.repository.githubRepositoryId,
      classifierVersion: GITHUB_AI_CLASSIFIER_V1_VERSION,
      taxonomyVersion: registry.version,
      primaryCategory: null,
      unclassified: true,
      classifications: Object.freeze([]),
    });
  }

  const secondary = evaluated.filter(
    ({ category, confidence }) =>
      category !== primary.category &&
      confidence >=
        registry.classificationPolicy.secondaryMinimumConfidence,
  );
  const classifications = [
    toClassification(primary, true, registry),
    ...secondary.map((category) =>
      toClassification(category, false, registry),
    ),
  ];

  return Object.freeze({
    githubRepositoryId: input.repository.githubRepositoryId,
    classifierVersion: GITHUB_AI_CLASSIFIER_V1_VERSION,
    taxonomyVersion: registry.version,
    primaryCategory: primary.category,
    unclassified: false,
    classifications: Object.freeze(classifications),
  });
}
