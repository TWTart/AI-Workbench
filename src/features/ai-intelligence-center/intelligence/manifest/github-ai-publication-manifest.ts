import "server-only";

import { createHash } from "node:crypto";

import { GITHUB_AI_CLASSIFIER_V1_VERSION } from "@/features/ai-intelligence-center/intelligence/classification/github-ai-classifier";
import { GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION } from "@/features/ai-intelligence-center/intelligence/growth/github-ai-growth-calculator";
import {
  GITHUB_AI_RANKING_V1_VERSION,
  GITHUB_AI_SCORE_BREAKDOWN_V1_VERSION,
} from "@/features/ai-intelligence-center/intelligence/ranking/github-ai-ranking-engine";
import {
  GITHUB_AI_RANKING_SNAPSHOT_V1_VERSION,
  type GithubAiRankingSnapshot,
} from "@/features/ai-intelligence-center/intelligence/snapshot/github-ai-ranking-snapshot";
import {
  getGithubAiTaxonomyRegistry,
  type GithubAiTaxonomyVersion,
} from "@/features/ai-intelligence-center/intelligence/taxonomy/github-ai-taxonomy-registry";
import {
  getGithubSearchProfileRegistry,
  type GithubAiSearchProfileRegistryVersion,
} from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry";

export const GITHUB_AI_PUBLICATION_MANIFEST_V1_VERSION =
  "github-ai-publication-manifest-v1" as const;

export type GithubAiPublicationStatus =
  GithubAiRankingSnapshot["publicationEligibility"]["status"];

export type GithubAiPublicationManifest = Readonly<{
  manifestVersion: typeof GITHUB_AI_PUBLICATION_MANIFEST_V1_VERSION;
  semanticContractVersion: typeof GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION;
  searchProfileRegistryVersion: GithubAiSearchProfileRegistryVersion;
  snapshotVersion: typeof GITHUB_AI_RANKING_SNAPSHOT_V1_VERSION;
  classifierVersion: typeof GITHUB_AI_CLASSIFIER_V1_VERSION;
  taxonomyVersion: GithubAiTaxonomyVersion;
  algorithmVersion: typeof GITHUB_AI_RANKING_V1_VERSION;
  rankingVersion: typeof GITHUB_AI_RANKING_V1_VERSION;
  weightVersion: typeof GITHUB_AI_RANKING_V1_VERSION;
  scoreBreakdownVersion: typeof GITHUB_AI_SCORE_BREAKDOWN_V1_VERSION;
  snapshotDigest: string;
  inputDigest: string;
  analysisAt: string;
  analysisDate: string;
  coverageStatus: "complete" | "partial";
  publicationStatus: GithubAiPublicationStatus;
}>;

export class GithubAiPublicationManifestError extends Error {
  readonly code = "GITHUB_AI_MANIFEST_INVALID_INPUT" as const;

  constructor() {
    super("GitHub AI publication manifest input is invalid.");
    this.name = "GithubAiPublicationManifestError";
  }
}

type JsonPrimitive = string | number | boolean | null;
type JsonValue =
  | JsonPrimitive
  | readonly JsonValue[]
  | Readonly<{ [key: string]: JsonValue }>;

const digestPattern = /^[a-f0-9]{64}$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const publicationStatuses = new Set<GithubAiPublicationStatus>([
  "eligible",
  "shadow_only",
  "blocked",
]);
const rankingExclusionReasons = new Set([
  "unclassified",
  "archived",
  "fork",
  "missing_current_metrics",
]);

function invalidInput(): never {
  throw new GithubAiPublicationManifestError();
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

function snapshotDigest(snapshot: GithubAiRankingSnapshot) {
  const { snapshotDigest: ignoredSnapshotDigest, ...snapshotPayload } =
    snapshot;
  void ignoredSnapshotDigest;

  return createHash("sha256")
    .update(JSON.stringify(canonicalize(snapshotPayload)), "utf8")
    .digest("hex");
}

function validateAnalysisTime(snapshot: GithubAiRankingSnapshot) {
  if (
    typeof snapshot.analysisAt !== "string" ||
    typeof snapshot.analysisDate !== "string" ||
    !datePattern.test(snapshot.analysisDate)
  ) {
    invalidInput();
  }

  const analysisAtEpoch = Date.parse(snapshot.analysisAt);
  const analysisDateEpoch = Date.parse(
    `${snapshot.analysisDate}T00:00:00.000Z`,
  );

  if (
    !Number.isFinite(analysisAtEpoch) ||
    !Number.isFinite(analysisDateEpoch) ||
    new Date(analysisAtEpoch).toISOString() !== snapshot.analysisAt ||
    new Date(analysisAtEpoch).toISOString().slice(0, 10) !==
      snapshot.analysisDate ||
    new Date(analysisDateEpoch).toISOString().slice(0, 10) !==
      snapshot.analysisDate
  ) {
    invalidInput();
  }
}

function validateVersions(snapshot: GithubAiRankingSnapshot) {
  if (
    snapshot.snapshotVersion !== GITHUB_AI_RANKING_SNAPSHOT_V1_VERSION ||
    snapshot.semanticContractVersion !==
      GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION ||
    snapshot.classifierVersion !== GITHUB_AI_CLASSIFIER_V1_VERSION ||
    snapshot.algorithmVersion !== GITHUB_AI_RANKING_V1_VERSION ||
    snapshot.weightVersion !== GITHUB_AI_RANKING_V1_VERSION ||
    snapshot.scoreBreakdownVersion !==
      GITHUB_AI_SCORE_BREAKDOWN_V1_VERSION
  ) {
    invalidInput();
  }

  try {
    getGithubSearchProfileRegistry(snapshot.searchProfileRegistryVersion);
    getGithubAiTaxonomyRegistry(snapshot.taxonomyVersion);
  } catch {
    throw new GithubAiPublicationManifestError();
  }
}

function validatePublicationEligibility(snapshot: GithubAiRankingSnapshot) {
  const publicationEligibility = snapshot.publicationEligibility;

  if (
    typeof publicationEligibility !== "object" ||
    publicationEligibility === null ||
    !publicationStatuses.has(publicationEligibility.status) ||
    publicationEligibility.requiresExplicitPublication !== true ||
    publicationEligibility.automaticPublicationPerformed !== false
  ) {
    invalidInput();
  }

  const expectedStatus: GithubAiPublicationStatus =
    snapshot.coverageStatus === "partial"
      ? "shadow_only"
      : publicationEligibility.canonicalPublicationEligible
        ? "eligible"
        : "blocked";
  const expectedCanonicalEligibility = expectedStatus === "eligible";

  if (
    publicationEligibility.status !== expectedStatus ||
    publicationEligibility.canonicalPublicationEligible !==
      expectedCanonicalEligibility ||
    (expectedStatus === "eligible" &&
      snapshot.coverageStatus !== "complete") ||
    (expectedStatus === "shadow_only" &&
      snapshot.coverageStatus !== "partial")
  ) {
    invalidInput();
  }
}

function validateRankedRepository(
  snapshot: GithubAiRankingSnapshot,
  category: GithubAiRankingSnapshot["categories"][number],
  repository: GithubAiRankingSnapshot["categories"][number]["repositories"][number],
  expectedRank: number,
) {
  const breakdown = repository.scoreBreakdown;

  if (
    repository.rank !== expectedRank ||
    repository.category !== category.category ||
    !Number.isSafeInteger(repository.githubRepositoryId) ||
    repository.githubRepositoryId <= 0 ||
    typeof repository.score !== "number" ||
    !Number.isFinite(repository.score) ||
    repository.score < 0 ||
    repository.score > 100 ||
    Number(repository.score.toFixed(4)) !== repository.score ||
    typeof breakdown !== "object" ||
    breakdown === null ||
    breakdown.schemaVersion !== GITHUB_AI_SCORE_BREAKDOWN_V1_VERSION ||
    breakdown.algorithmVersion !== GITHUB_AI_RANKING_V1_VERSION ||
    breakdown.weightVersion !== GITHUB_AI_RANKING_V1_VERSION ||
    breakdown.analysisAt !== snapshot.analysisAt ||
    breakdown.analysisDate !== snapshot.analysisDate ||
    breakdown.persistedScore !== repository.score ||
    breakdown.tieBreak.githubRepositoryId !==
      repository.githubRepositoryId ||
    breakdown.rankingConfidence.status !==
      repository.rankingConfidence.status ||
    breakdown.rankingConfidence.availableWeight !==
      repository.rankingConfidence.availableWeight ||
    breakdown.rankingConfidence.growthAvailable !==
      repository.rankingConfidence.growthAvailable ||
    breakdown.rankingConfidence.coverageComplete !==
      repository.rankingConfidence.coverageComplete ||
    repository.rankingConfidence.coverageComplete !==
      (snapshot.coverageStatus === "complete")
  ) {
    invalidInput();
  }

  const confidenceStatus = repository.rankingConfidence.status;

  if (
    (snapshot.coverageStatus === "partial" &&
      confidenceStatus !== "partial_coverage" &&
      confidenceStatus !== "partial_coverage_and_growth_unavailable") ||
    (snapshot.coverageStatus === "complete" &&
      confidenceStatus !== "complete_evidence" &&
      confidenceStatus !== "growth_unavailable")
  ) {
    invalidInput();
  }
}

function validateRankingTrace(snapshot: GithubAiRankingSnapshot) {
  if (
    !Number.isSafeInteger(snapshot.candidateCount) ||
    snapshot.candidateCount < 0 ||
    !Array.isArray(snapshot.categories) ||
    !Array.isArray(snapshot.exclusions)
  ) {
    return invalidInput();
  }

  const registry = getGithubAiTaxonomyRegistry(snapshot.taxonomyVersion);

  if (snapshot.categories.length !== registry.categories.length) {
    invalidInput();
  }

  const rankedRepositoryIds = new Set<number>();

  for (const [categoryIndex, category] of snapshot.categories.entries()) {
    if (
      typeof category !== "object" ||
      category === null ||
      category.category !== registry.categories[categoryIndex].slug ||
      !Array.isArray(category.repositories)
    ) {
      invalidInput();
    }

    const categoryRepositoryIds = new Set<number>();

    for (const [repositoryIndex, repository] of
      category.repositories.entries()) {
      validateRankedRepository(
        snapshot,
        category,
        repository,
        repositoryIndex + 1,
      );

      if (categoryRepositoryIds.has(repository.githubRepositoryId)) {
        invalidInput();
      }

      categoryRepositoryIds.add(repository.githubRepositoryId);
      rankedRepositoryIds.add(repository.githubRepositoryId);
    }
  }

  const excludedRepositoryIds = new Set<number>();
  let previousExcludedRepositoryId = 0;

  for (const exclusion of snapshot.exclusions) {
    if (
      typeof exclusion !== "object" ||
      exclusion === null ||
      !Number.isSafeInteger(exclusion.githubRepositoryId) ||
      exclusion.githubRepositoryId <= 0 ||
      exclusion.githubRepositoryId <= previousExcludedRepositoryId ||
      !rankingExclusionReasons.has(exclusion.reason) ||
      excludedRepositoryIds.has(exclusion.githubRepositoryId) ||
      rankedRepositoryIds.has(exclusion.githubRepositoryId)
    ) {
      invalidInput();
    }

    excludedRepositoryIds.add(exclusion.githubRepositoryId);
    previousExcludedRepositoryId = exclusion.githubRepositoryId;
  }

  if (
    rankedRepositoryIds.size + excludedRepositoryIds.size !==
    snapshot.candidateCount
  ) {
    invalidInput();
  }
}

function validateSnapshot(snapshot: GithubAiRankingSnapshot) {
  if (
    typeof snapshot !== "object" ||
    snapshot === null ||
    !digestPattern.test(snapshot.snapshotDigest) ||
    !digestPattern.test(snapshot.inputDigest) ||
    (snapshot.coverageStatus !== "complete" &&
      snapshot.coverageStatus !== "partial")
  ) {
    invalidInput();
  }

  validateVersions(snapshot);
  validateAnalysisTime(snapshot);
  validatePublicationEligibility(snapshot);
  validateRankingTrace(snapshot);

  if (snapshotDigest(snapshot) !== snapshot.snapshotDigest) {
    invalidInput();
  }
}

function createManifest(
  snapshot: GithubAiRankingSnapshot,
): GithubAiPublicationManifest {
  validateSnapshot(snapshot);

  return Object.freeze({
    manifestVersion: GITHUB_AI_PUBLICATION_MANIFEST_V1_VERSION,
    semanticContractVersion:
      GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION,
    searchProfileRegistryVersion: snapshot.searchProfileRegistryVersion,
    snapshotVersion: GITHUB_AI_RANKING_SNAPSHOT_V1_VERSION,
    classifierVersion: GITHUB_AI_CLASSIFIER_V1_VERSION,
    taxonomyVersion: snapshot.taxonomyVersion,
    algorithmVersion: GITHUB_AI_RANKING_V1_VERSION,
    rankingVersion: GITHUB_AI_RANKING_V1_VERSION,
    weightVersion: GITHUB_AI_RANKING_V1_VERSION,
    scoreBreakdownVersion: GITHUB_AI_SCORE_BREAKDOWN_V1_VERSION,
    snapshotDigest: snapshot.snapshotDigest,
    inputDigest: snapshot.inputDigest,
    analysisAt: snapshot.analysisAt,
    analysisDate: snapshot.analysisDate,
    coverageStatus: snapshot.coverageStatus,
    publicationStatus: snapshot.publicationEligibility.status,
  });
}

export function createGithubAiPublicationManifest(
  snapshot: GithubAiRankingSnapshot,
): GithubAiPublicationManifest {
  try {
    return createManifest(snapshot);
  } catch (error) {
    if (error instanceof GithubAiPublicationManifestError) {
      throw error;
    }

    throw new GithubAiPublicationManifestError();
  }
}
