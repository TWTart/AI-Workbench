import "server-only";

import { createHash } from "node:crypto";

import {
  classifyGithubAiRepository,
  GITHUB_AI_CLASSIFIER_V1_VERSION,
  type GithubAiClassificationResult,
} from "@/features/ai-intelligence-center/intelligence/classification/github-ai-classifier";
import {
  calculateGithubAiRepositoryGrowth,
  GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION,
  type GithubAiRepositoryGrowthResult,
} from "@/features/ai-intelligence-center/intelligence/growth/github-ai-growth-calculator";
import {
  GITHUB_AI_RANKING_V1_VERSION,
  GITHUB_AI_SCORE_BREAKDOWN_V1_VERSION,
  rankGithubAiRepositories,
  type GithubAiCategoryRanking,
  type GithubAiRankingCandidate,
  type GithubAiRankingEngineResult,
  type GithubAiRankingExclusion,
} from "@/features/ai-intelligence-center/intelligence/ranking/github-ai-ranking-engine";
import type { GithubAiTaxonomyVersion } from "@/features/ai-intelligence-center/intelligence/taxonomy/github-ai-taxonomy-registry";
import { mapV3ProfilesToClassifierV1Signals } from "@/features/ai-intelligence-center/ingestion/github-search-profile-classifier-compatibility";
import { GITHUB_AI_SEARCH_PROFILE_REGISTRY_V3_VERSION } from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry-v3";
import {
  getGithubSearchProfileRegistry,
  type GithubAiSearchProfileId,
  type GithubAiSearchProfileRegistryVersion,
} from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry";
import type {
  NormalizedGithubRepository,
  NormalizedGithubRepositoryMetrics,
} from "@/features/ai-intelligence-center/ingestion/github-repository-domain";

export const GITHUB_AI_RANKING_SNAPSHOT_V1_VERSION =
  "github-ai-ranking-snapshot-v1" as const;

export type GithubAiSnapshotCandidate = GithubAiRankingCandidate &
  Readonly<{
    matchedProfileIds: readonly string[];
    repositoryFirstSeenAt: string;
    metricsHistory: readonly NormalizedGithubRepositoryMetrics[];
  }>;

export type GithubAiRankingSnapshotInput = Readonly<{
  searchProfileRegistryVersion: string;
  rankingResult: GithubAiRankingEngineResult;
  candidates: readonly GithubAiSnapshotCandidate[];
}>;

export type GithubAiSnapshotPublicationEligibility = Readonly<{
  status: "eligible" | "shadow_only" | "blocked";
  canonicalPublicationEligible: boolean;
  requiresExplicitPublication: true;
  automaticPublicationPerformed: false;
}>;

export type GithubAiRankingSnapshot = Readonly<{
  snapshotVersion: typeof GITHUB_AI_RANKING_SNAPSHOT_V1_VERSION;
  semanticContractVersion: typeof GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION;
  searchProfileRegistryVersion: GithubAiSearchProfileRegistryVersion;
  taxonomyVersion: GithubAiTaxonomyVersion;
  classifierVersion: typeof GITHUB_AI_CLASSIFIER_V1_VERSION;
  algorithmVersion: typeof GITHUB_AI_RANKING_V1_VERSION;
  weightVersion: typeof GITHUB_AI_RANKING_V1_VERSION;
  scoreBreakdownVersion: typeof GITHUB_AI_SCORE_BREAKDOWN_V1_VERSION;
  analysisAt: string;
  analysisDate: string;
  coverageStatus: "complete" | "partial";
  publicationEligibility: GithubAiSnapshotPublicationEligibility;
  candidateCount: number;
  categories: readonly GithubAiCategoryRanking[];
  exclusions: readonly GithubAiRankingExclusion[];
  inputDigest: string;
  snapshotDigest: string;
}>;

export class GithubAiRankingSnapshotError extends Error {
  readonly code = "GITHUB_AI_SNAPSHOT_INVALID_INPUT" as const;

  constructor() {
    super("GitHub AI ranking snapshot input is invalid.");
    this.name = "GithubAiRankingSnapshotError";
  }
}

type JsonPrimitive = string | number | boolean | null;
type JsonValue =
  | JsonPrimitive
  | readonly JsonValue[]
  | Readonly<{ [key: string]: JsonValue }>;

const maximumCandidates = 100_000;
const maximumIdentityLength = 500;
const digestPattern = /^[a-f0-9]{64}$/;

function invalidInput(): never {
  throw new GithubAiRankingSnapshotError();
}

function requireBoundedString(value: unknown, allowNull = false) {
  if (allowNull && value === null) {
    return null;
  }

  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.length > maximumIdentityLength
  ) {
    return invalidInput();
  }

  return value;
}

function requireNormalizedTimestamp(value: unknown): string;
function requireNormalizedTimestamp(
  value: unknown,
  allowNull: true,
): string | null;
function requireNormalizedTimestamp(value: unknown, allowNull = false) {
  if (allowNull && value === null) {
    return null;
  }

  if (typeof value !== "string") {
    return invalidInput();
  }

  const epoch = Date.parse(value);

  if (!Number.isFinite(epoch) || new Date(epoch).toISOString() !== value) {
    return invalidInput();
  }

  return value;
}

function canonicalize(value: unknown): JsonValue {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return value;
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      return invalidInput();
    }

    return Object.is(value, -0) ? 0 : value;
  }

  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }

  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const canonicalRecord: Record<string, JsonValue> = {};

    for (const key of Object.keys(record).sort()) {
      if (record[key] === undefined) {
        invalidInput();
      }

      canonicalRecord[key] = canonicalize(record[key]);
    }

    return canonicalRecord;
  }

  return invalidInput();
}

function canonicalStringify(value: unknown) {
  return JSON.stringify(canonicalize(value));
}

function digest(value: unknown) {
  return createHash("sha256")
    .update(canonicalStringify(value), "utf8")
    .digest("hex");
}

function canonicalRepository(
  repository: NormalizedGithubRepository,
): JsonValue {
  if (
    typeof repository !== "object" ||
    repository === null ||
    !Number.isSafeInteger(repository.githubRepositoryId) ||
    repository.githubRepositoryId <= 0 ||
    typeof repository.isArchived !== "boolean" ||
    typeof repository.isFork !== "boolean" ||
    !Array.isArray(repository.githubTopics)
  ) {
    return invalidInput();
  }

  const githubTopics = [...new Set(repository.githubTopics)].sort();

  if (
    githubTopics.some(
      (topic) =>
        typeof topic !== "string" ||
        topic.length === 0 ||
        topic.length > maximumIdentityLength,
    )
  ) {
    invalidInput();
  }

  return {
    description: requireBoundedString(repository.description, true),
    fullName: requireBoundedString(repository.fullName),
    githubCreatedAt: requireNormalizedTimestamp(repository.githubCreatedAt),
    githubPushedAt: requireNormalizedTimestamp(
      repository.githubPushedAt,
      true,
    ),
    githubRepositoryId: repository.githubRepositoryId,
    githubTopics,
    githubUpdatedAt: requireNormalizedTimestamp(repository.githubUpdatedAt),
    htmlUrl: requireBoundedString(repository.htmlUrl),
    isArchived: repository.isArchived,
    isFork: repository.isFork,
    language: requireBoundedString(repository.language, true),
    licenseSpdx: requireBoundedString(repository.licenseSpdx, true),
    ownerLogin: requireBoundedString(repository.ownerLogin),
    repositoryName: requireBoundedString(repository.repositoryName),
  };
}

function canonicalClassification(
  classification: GithubAiClassificationResult,
): JsonValue {
  return {
    classifications: classification.classifications.map((category) => ({
      category: category.category,
      classifierVersion: category.classifierVersion,
      confidence: category.confidence,
      isPrimary: category.isPrimary,
      matchedSignals: [...category.matchedSignals]
        .sort(
          (left, right) =>
            left.ruleId.localeCompare(right.ruleId) ||
            left.signal.localeCompare(right.signal) ||
            left.evidenceIdentifier.localeCompare(
              right.evidenceIdentifier,
            ),
        )
        .map((signal) => ({
          evidenceIdentifier: signal.evidenceIdentifier,
          ruleId: signal.ruleId,
          signal: signal.signal,
        })),
      taxonomyVersion: category.taxonomyVersion,
    })),
    classifierVersion: classification.classifierVersion,
    githubRepositoryId: classification.githubRepositoryId,
    primaryCategory: classification.primaryCategory,
    taxonomyVersion: classification.taxonomyVersion,
    unclassified: classification.unclassified,
  };
}

function canonicalCounter(
  counter: GithubAiRepositoryGrowthResult["stars"],
): JsonValue {
  return {
    baselineValue: counter.baselineValue,
    currentValue: counter.currentValue,
    delta: counter.delta,
    direction: counter.direction,
    perDayDelta: counter.perDayDelta,
  };
}

function canonicalGrowth(growth: GithubAiRepositoryGrowthResult): JsonValue {
  return {
    baselineObservationDate: growth.baselineObservationDate,
    classifierVersion: growth.classifierVersion,
    currentObservationDate: growth.currentObservationDate,
    currentOpenIssues: growth.currentOpenIssues,
    forks: canonicalCounter(growth.forks),
    githubRepositoryId: growth.githubRepositoryId,
    intervalDays: growth.intervalDays,
    primaryCategory: growth.primaryCategory,
    rankingGrowthAvailable: growth.rankingGrowthAvailable,
    semanticContractVersion: growth.semanticContractVersion,
    sourceCoverage: growth.sourceCoverage,
    stars: canonicalCounter(growth.stars),
    status: growth.status,
    taxonomyVersion: growth.taxonomyVersion,
  };
}

function canonicalMetricsHistory(
  metricsHistory: readonly NormalizedGithubRepositoryMetrics[],
  githubRepositoryId: number,
  analysisDate: string,
) {
  if (!Array.isArray(metricsHistory)) {
    return invalidInput();
  }

  return metricsHistory
    .map((metrics) => {
      if (
        typeof metrics !== "object" ||
        metrics === null ||
        metrics.githubRepositoryId !== githubRepositoryId ||
        !Number.isSafeInteger(metrics.stars) ||
        metrics.stars < 0 ||
        !Number.isSafeInteger(metrics.forks) ||
        metrics.forks < 0 ||
        !Number.isSafeInteger(metrics.openIssues) ||
        metrics.openIssues < 0
      ) {
        return invalidInput();
      }

      const observedAt = requireNormalizedTimestamp(metrics.observedAt);

      if (observedAt.slice(0, 10) > analysisDate) {
        invalidInput();
      }

      return Object.freeze({
        forks: metrics.forks,
        githubRepositoryId,
        observedAt,
        openIssues: metrics.openIssues,
        stars: metrics.stars,
      });
    })
    .sort((left, right) => left.observedAt.localeCompare(right.observedAt));
}

function validateProfileAttribution(
  matchedProfileIds: readonly string[],
  profileIds: ReadonlySet<string>,
) {
  if (
    !Array.isArray(matchedProfileIds) ||
    matchedProfileIds.length === 0 ||
    matchedProfileIds.length > profileIds.size ||
    new Set(matchedProfileIds).size !== matchedProfileIds.length ||
    matchedProfileIds.some(
      (profileId) =>
        typeof profileId !== "string" || !profileIds.has(profileId),
    )
  ) {
    return invalidInput();
  }

  return Object.freeze(
    [...matchedProfileIds].sort() as GithubAiSearchProfileId[],
  );
}

function validateClassificationReproduction(
  candidate: GithubAiSnapshotCandidate,
  matchedProfileIds: readonly GithubAiSearchProfileId[],
  searchProfileRegistryVersion: GithubAiSearchProfileRegistryVersion,
) {
  const reproduced = classifyGithubAiRepository({
    taxonomyVersion: candidate.classification.taxonomyVersion,
    repository: candidate.repository,
    matchedProfileIds:
      searchProfileRegistryVersion ===
      GITHUB_AI_SEARCH_PROFILE_REGISTRY_V3_VERSION
        ? mapV3ProfilesToClassifierV1Signals(matchedProfileIds)
        : matchedProfileIds,
  });

  if (
    canonicalStringify(canonicalClassification(reproduced)) !==
    canonicalStringify(canonicalClassification(candidate.classification))
  ) {
    invalidInput();
  }

  return reproduced;
}

function validateGrowthReproduction(
  candidate: GithubAiSnapshotCandidate,
  classification: GithubAiClassificationResult,
  rankingResult: GithubAiRankingEngineResult,
  metricsHistory: readonly NormalizedGithubRepositoryMetrics[],
) {
  const reproduced = calculateGithubAiRepositoryGrowth({
    classification,
    analysisDate: rankingResult.analysisDate,
    repositoryFirstSeenAt: candidate.repositoryFirstSeenAt,
    sourceCoverage: rankingResult.sourceCoverage,
    metricsHistory,
  });

  if (
    canonicalStringify(canonicalGrowth(reproduced)) !==
    canonicalStringify(canonicalGrowth(candidate.growth))
  ) {
    invalidInput();
  }

  return reproduced;
}

function publicationEligibility(
  rankingResult: GithubAiRankingEngineResult,
): GithubAiSnapshotPublicationEligibility {
  const canonicalPublicationEligible =
    rankingResult.sourceCoverage === "complete" &&
    rankingResult.canonicalPublicationEligible;
  const status =
    rankingResult.sourceCoverage === "partial"
      ? "shadow_only"
      : canonicalPublicationEligible
        ? "eligible"
        : "blocked";

  return Object.freeze({
    status,
    canonicalPublicationEligible,
    requiresExplicitPublication: true,
    automaticPublicationPerformed: false,
  });
}

function createSnapshot(
  input: GithubAiRankingSnapshotInput,
): GithubAiRankingSnapshot {
  if (
    typeof input !== "object" ||
    input === null ||
    !Array.isArray(input.candidates) ||
    input.candidates.length > maximumCandidates ||
    typeof input.rankingResult !== "object" ||
    input.rankingResult === null
  ) {
    return invalidInput();
  }

  const profileRegistry = getGithubSearchProfileRegistry(
    input.searchProfileRegistryVersion,
  );
  const knownProfileIds = new Set<string>(
    profileRegistry.profiles.map(({ id }) => id),
  );
  const candidateIds = new Set<number>();
  const rankingCandidates: GithubAiRankingCandidate[] = [];
  const canonicalCandidates: JsonValue[] = [];

  for (const candidate of input.candidates) {
    if (
      typeof candidate !== "object" ||
      candidate === null ||
      typeof candidate.repository !== "object" ||
      candidate.repository === null ||
      candidateIds.has(candidate.repository.githubRepositoryId)
    ) {
      invalidInput();
    }

    candidateIds.add(candidate.repository.githubRepositoryId);
    const matchedProfileIds = validateProfileAttribution(
      candidate.matchedProfileIds,
      knownProfileIds,
    );
    const classification = validateClassificationReproduction(
      candidate,
      matchedProfileIds,
      profileRegistry.version,
    );
    const repositoryFirstSeenAt = requireNormalizedTimestamp(
      candidate.repositoryFirstSeenAt,
    );
    const metricsHistory = canonicalMetricsHistory(
      candidate.metricsHistory,
      candidate.repository.githubRepositoryId,
      input.rankingResult.analysisDate,
    );
    const growth = validateGrowthReproduction(
      candidate,
      classification,
      input.rankingResult,
      metricsHistory,
    );
    rankingCandidates.push({
      repository: candidate.repository,
      classification,
      growth,
    });
    canonicalCandidates.push({
      classification: canonicalClassification(classification),
      growth: canonicalGrowth(growth),
      matchedProfileIds,
      metricsHistory,
      repository: canonicalRepository(candidate.repository),
      repositoryFirstSeenAt,
    });
  }

  const validatedRanking = rankGithubAiRepositories({
    taxonomyVersion: input.rankingResult.taxonomyVersion,
    analysisAt: input.rankingResult.analysisAt,
    analysisDate: input.rankingResult.analysisDate,
    sourceCoverage: input.rankingResult.sourceCoverage,
    candidates: rankingCandidates,
  });

  if (
    canonicalStringify(validatedRanking) !==
    canonicalStringify(input.rankingResult)
  ) {
    invalidInput();
  }

  canonicalCandidates.sort((left, right) => {
    const leftId = (left as { repository: { githubRepositoryId: number } })
      .repository.githubRepositoryId;
    const rightId = (right as { repository: { githubRepositoryId: number } })
      .repository.githubRepositoryId;
    return leftId < rightId ? -1 : 1;
  });

  const canonicalAnalysisInput = {
    algorithmVersion: validatedRanking.algorithmVersion,
    analysisAt: validatedRanking.analysisAt,
    analysisDate: validatedRanking.analysisDate,
    candidates: canonicalCandidates,
    classifierVersion: validatedRanking.classifierVersion,
    scoreBreakdownVersion: validatedRanking.scoreBreakdownVersion,
    searchProfileRegistryVersion: profileRegistry.version,
    semanticContractVersion: validatedRanking.semanticContractVersion,
    snapshotVersion: GITHUB_AI_RANKING_SNAPSHOT_V1_VERSION,
    sourceCoverage: validatedRanking.sourceCoverage,
    taxonomyVersion: validatedRanking.taxonomyVersion,
    weightVersion: validatedRanking.weightVersion,
  };
  const inputDigest = digest(canonicalAnalysisInput);
  const eligibility = publicationEligibility(validatedRanking);
  const snapshotWithoutDigest = {
    algorithmVersion: GITHUB_AI_RANKING_V1_VERSION,
    analysisAt: validatedRanking.analysisAt,
    analysisDate: validatedRanking.analysisDate,
    candidateCount: input.candidates.length,
    categories: validatedRanking.categories,
    classifierVersion: GITHUB_AI_CLASSIFIER_V1_VERSION,
    coverageStatus: validatedRanking.sourceCoverage,
    exclusions: validatedRanking.exclusions,
    inputDigest,
    publicationEligibility: eligibility,
    scoreBreakdownVersion: GITHUB_AI_SCORE_BREAKDOWN_V1_VERSION,
    searchProfileRegistryVersion: profileRegistry.version,
    semanticContractVersion:
      GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION,
    snapshotVersion: GITHUB_AI_RANKING_SNAPSHOT_V1_VERSION,
    taxonomyVersion: validatedRanking.taxonomyVersion,
    weightVersion: GITHUB_AI_RANKING_V1_VERSION,
  } as const;
  const snapshotDigest = digest(snapshotWithoutDigest);

  if (!digestPattern.test(inputDigest) || !digestPattern.test(snapshotDigest)) {
    invalidInput();
  }

  return Object.freeze({
    ...snapshotWithoutDigest,
    snapshotDigest,
  });
}

export function createGithubAiRankingSnapshot(
  input: GithubAiRankingSnapshotInput,
): GithubAiRankingSnapshot {
  try {
    return createSnapshot(input);
  } catch (error) {
    if (error instanceof GithubAiRankingSnapshotError) {
      throw error;
    }

    throw new GithubAiRankingSnapshotError();
  }
}
