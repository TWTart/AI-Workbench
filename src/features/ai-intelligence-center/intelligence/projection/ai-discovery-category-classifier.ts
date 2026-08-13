import "server-only";

import { createHash } from "node:crypto";

import {
  AI_DISCOVERY_CATEGORY_CLASSIFIER_V1_VERSION,
  AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION,
  type AiDiscoveryCategoryDefinition,
  type AiDiscoveryCategoryId,
  type AiDiscoveryCategoryRule,
  type AiDiscoveryCategorySignal,
  getAiDiscoveryCategoryProjectionTaxonomy,
} from "@/features/ai-intelligence-center/intelligence/projection/ai-discovery-category-taxonomy";

export type AiDiscoveryCategoryClassifierInput = Readonly<{
  taxonomyVersion: string;
  githubRepositoryId: number;
  repositoryName: string;
  description: string | null;
  language: string | null;
  topics: readonly string[];
  metadata?: readonly string[];
}>;

export type AiDiscoveryCategoryMatchedSignal = Readonly<{
  signalType: AiDiscoveryCategorySignal;
  evidenceIdentifier: string;
}>;

export type AiDiscoveryCategoryClassification = Readonly<{
  category: AiDiscoveryCategoryId;
  confidence: number;
  confidenceBand: "qualified" | "strong";
  reasonCode: "DASHBOARD_CATEGORY_RULE_THRESHOLD_MET";
  matchedRules: readonly string[];
  matchedSignals: readonly AiDiscoveryCategoryMatchedSignal[];
  classifierVersion: typeof AI_DISCOVERY_CATEGORY_CLASSIFIER_V1_VERSION;
  taxonomyVersion: typeof AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION;
}>;

export type AiDiscoveryCategoryClassifierResult = Readonly<{
  githubRepositoryId: number;
  classifierVersion: typeof AI_DISCOVERY_CATEGORY_CLASSIFIER_V1_VERSION;
  taxonomyVersion: typeof AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION;
  evidenceDigest: string;
  unclassified: boolean;
  classifications: readonly AiDiscoveryCategoryClassification[];
}>;

export class AiDiscoveryCategoryClassifierError extends Error {
  readonly code = "AI_DISCOVERY_CATEGORY_CLASSIFIER_INVALID_INPUT" as const;

  constructor() {
    super("AI Discovery category classifier input is invalid.");
    this.name = "AiDiscoveryCategoryClassifierError";
  }
}

type NormalizedSignals = Readonly<{
  githubRepositoryId: number;
  repositoryName: string;
  description: string;
  language: string | null;
  topics: ReadonlySet<string>;
  metadata: ReadonlySet<string>;
}>;

type RuleMatch = Readonly<{
  rule: AiDiscoveryCategoryRule;
  matchedTerm: string;
}>;

const maximumRepositoryNameLength = 200;
const maximumDescriptionLength = 10_000;
const maximumLanguageLength = 100;
const maximumTopicLength = 100;
const maximumMetadataIdentifierLength = 100;
const maximumTopics = 100;
const maximumMetadataIdentifiers = 100;
const metadataIdentifierPattern = /^[a-z0-9][a-z0-9._:-]{0,99}$/;

function invalidInput(): never {
  throw new AiDiscoveryCategoryClassifierError();
}

function normalizeText(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\p{Pd}_./:\\]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function normalizeMetadataIdentifier(value: string) {
  const normalized = value.normalize("NFKC").toLowerCase().trim();

  if (!metadataIdentifierPattern.test(normalized)) {
    return invalidInput();
  }

  return normalized;
}

function boundedString(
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

function sortedUnique(values: readonly string[]) {
  return [...new Set(values)].sort();
}

function normalizeInput(
  input: AiDiscoveryCategoryClassifierInput,
): NormalizedSignals {
  if (
    typeof input !== "object" ||
    input === null ||
    !Number.isSafeInteger(input.githubRepositoryId) ||
    input.githubRepositoryId <= 0 ||
    (input.description !== null && typeof input.description !== "string") ||
    (input.language !== null && typeof input.language !== "string") ||
    !Array.isArray(input.topics) ||
    input.topics.length > maximumTopics ||
    (input.metadata !== undefined && !Array.isArray(input.metadata)) ||
    (input.metadata?.length ?? 0) > maximumMetadataIdentifiers
  ) {
    return invalidInput();
  }

  const repositoryName = normalizeText(
    boundedString(input.repositoryName, maximumRepositoryNameLength),
  );
  const description = normalizeText(
    boundedString(
      input.description ?? "",
      maximumDescriptionLength,
      true,
    ),
  );
  const language =
    input.language === null
      ? null
      : normalizeText(
          boundedString(input.language, maximumLanguageLength),
        );
  const topics = sortedUnique(
    input.topics.map((topic) =>
      normalizeText(boundedString(topic, maximumTopicLength)),
    ),
  );
  const metadata = sortedUnique(
    (input.metadata ?? []).map((identifier) =>
      normalizeMetadataIdentifier(
        boundedString(identifier, maximumMetadataIdentifierLength),
      ),
    ),
  );

  if (
    repositoryName.length === 0 ||
    topics.some((topic) => topic.length === 0)
  ) {
    return invalidInput();
  }

  return Object.freeze({
    githubRepositoryId: input.githubRepositoryId,
    repositoryName,
    description,
    language,
    topics: new Set(topics),
    metadata: new Set(metadata),
  });
}

function containsPhrase(source: string, term: string) {
  const normalizedTerm = normalizeText(term);

  return (
    normalizedTerm.length > 0 &&
    ` ${source} `.includes(` ${normalizedTerm} `)
  );
}

function firstMatchingTerm(
  rule: AiDiscoveryCategoryRule,
  signals: NormalizedSignals,
) {
  if (rule.signal === "repository-name") {
    return rule.terms.find((term) =>
      containsPhrase(signals.repositoryName, term),
    );
  }

  if (rule.signal === "description") {
    return rule.terms.find((term) =>
      containsPhrase(signals.description, term),
    );
  }

  if (rule.signal === "github-topic") {
    return rule.terms.find((term) =>
      signals.topics.has(normalizeText(term)),
    );
  }

  if (rule.signal === "language") {
    return rule.terms.find(
      (term) => signals.language === normalizeText(term),
    );
  }

  return rule.terms.find((term) =>
    signals.metadata.has(normalizeMetadataIdentifier(term)),
  );
}

function evaluateCategory(
  category: AiDiscoveryCategoryDefinition,
  signals: NormalizedSignals,
): readonly RuleMatch[] {
  const matches = category.rules.flatMap((rule) => {
    const matchedTerm = firstMatchingTerm(rule, signals);
    return matchedTerm === undefined
      ? []
      : [Object.freeze({ rule, matchedTerm })];
  });

  if (!matches.some(({ rule }) => !rule.corroboratingOnly)) {
    return Object.freeze([]);
  }

  return Object.freeze(matches);
}

function roundConfidence(value: number) {
  return Number(value.toFixed(4));
}

function matchedSignal(match: RuleMatch): AiDiscoveryCategoryMatchedSignal {
  const normalizedTerm =
    match.rule.signal === "metadata"
      ? normalizeMetadataIdentifier(match.matchedTerm)
      : normalizeText(match.matchedTerm);

  return Object.freeze({
    signalType: match.rule.signal,
    evidenceIdentifier: `${match.rule.signal}:${normalizedTerm}`,
  });
}

function canonicalEvidence(signals: NormalizedSignals) {
  return JSON.stringify({
    description: signals.description,
    githubRepositoryId: signals.githubRepositoryId,
    language: signals.language,
    metadata: [...signals.metadata].sort(),
    repositoryName: signals.repositoryName,
    topics: [...signals.topics].sort(),
  });
}

function classify(
  input: AiDiscoveryCategoryClassifierInput,
): AiDiscoveryCategoryClassifierResult {
  const taxonomy = getAiDiscoveryCategoryProjectionTaxonomy(
    input.taxonomyVersion,
  );
  const signals = normalizeInput(input);
  const classifications: AiDiscoveryCategoryClassification[] = [];

  for (const category of taxonomy.categories) {
    const matches = evaluateCategory(category, signals);

    if (matches.length > taxonomy.maximumMatchedRulesPerCategory) {
      return invalidInput();
    }

    const confidence = roundConfidence(
      Math.min(
        taxonomy.maximumConfidence,
        matches.reduce((sum, { rule }) => sum + rule.weight, 0),
      ),
    );

    if (confidence < taxonomy.membershipThreshold) {
      continue;
    }

    classifications.push(
      Object.freeze({
        category: category.categoryId,
        confidence,
        confidenceBand:
          confidence >= taxonomy.strongConfidenceThreshold
            ? "strong"
            : "qualified",
        reasonCode: "DASHBOARD_CATEGORY_RULE_THRESHOLD_MET",
        matchedRules: Object.freeze(
          matches.map(({ rule }) => rule.ruleId),
        ),
        matchedSignals: Object.freeze(matches.map(matchedSignal)),
        classifierVersion: AI_DISCOVERY_CATEGORY_CLASSIFIER_V1_VERSION,
        taxonomyVersion:
          AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION,
      }),
    );
  }

  return Object.freeze({
    githubRepositoryId: signals.githubRepositoryId,
    classifierVersion: AI_DISCOVERY_CATEGORY_CLASSIFIER_V1_VERSION,
    taxonomyVersion:
      AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION,
    evidenceDigest: createHash("sha256")
      .update(canonicalEvidence(signals), "utf8")
      .digest("hex"),
    unclassified: classifications.length === 0,
    classifications: Object.freeze(classifications),
  });
}

export function classifyAiDiscoveryCategory(
  input: AiDiscoveryCategoryClassifierInput,
): AiDiscoveryCategoryClassifierResult {
  try {
    if (typeof input !== "object" || input === null) {
      return invalidInput();
    }

    return classify(input);
  } catch (error) {
    if (error instanceof AiDiscoveryCategoryClassifierError) {
      throw error;
    }

    throw new AiDiscoveryCategoryClassifierError();
  }
}
