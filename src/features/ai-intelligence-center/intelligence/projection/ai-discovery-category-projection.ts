import "server-only";

import { createGithubAiPublicationManifest } from "@/features/ai-intelligence-center/intelligence/manifest/github-ai-publication-manifest";
import {
  classifyAiDiscoveryCategory,
  type AiDiscoveryCategoryClassification,
} from "@/features/ai-intelligence-center/intelligence/projection/ai-discovery-category-classifier";
import {
  AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION,
  AI_DISCOVERY_CATEGORY_PROJECTION_V1_VERSION,
  AI_DISCOVERY_CATEGORY_IDS,
  type AiDiscoveryCategoryId,
  getAiDiscoveryCategoryProjectionTaxonomy,
} from "@/features/ai-intelligence-center/intelligence/projection/ai-discovery-category-taxonomy";
import type {
  GithubAiRankedRepository,
  GithubAiRankingConfidence,
} from "@/features/ai-intelligence-center/intelligence/ranking/github-ai-ranking-engine";
import type { GithubAiRankingSnapshot } from "@/features/ai-intelligence-center/intelligence/snapshot/github-ai-ranking-snapshot";
import { getGithubAiTaxonomyRegistry } from "@/features/ai-intelligence-center/intelligence/taxonomy/github-ai-taxonomy-registry";

export type AiDiscoveryProjectionRepositoryEvidence = Readonly<{
  githubRepositoryId: number;
  repositoryName: string;
  repositoryUrl: string;
  description: string | null;
  language: string | null;
  topics: readonly string[];
  metadata?: readonly string[];
  sourceCategoryAttributions?: readonly AiDiscoveryCategoryId[];
  stars: number;
  forks: number;
  githubUpdatedAt: string;
  observedAt: string;
}>;

const AI_DISCOVERY_DASHBOARD_SOURCE_ATTRIBUTION_V1_VERSION =
  "ai-discovery-dashboard-source-attribution-v1" as const;
const AI_DISCOVERY_DASHBOARD_SOURCE_ATTRIBUTION_REASON =
  "DASHBOARD_CATEGORY_SOURCE_PROFILE_ATTRIBUTION" as const;

type AiDiscoveryProjectionClassification = Readonly<{
  category: AiDiscoveryCategoryId;
  confidence: number;
  confidenceBand: AiDiscoveryCategoryClassification["confidenceBand"];
  reasonCode:
    | AiDiscoveryCategoryClassification["reasonCode"]
    | typeof AI_DISCOVERY_DASHBOARD_SOURCE_ATTRIBUTION_REASON;
  matchedRules: readonly string[];
  classifierVersion:
    | AiDiscoveryCategoryClassification["classifierVersion"]
    | typeof AI_DISCOVERY_DASHBOARD_SOURCE_ATTRIBUTION_V1_VERSION;
}>;

export type AiDiscoveryPublishedSnapshotProjectionInput = Readonly<{
  authorizedOwnerId: string;
  publication: Readonly<{
    ownerId: string;
    lifecycleStatus: "published";
    coverageStatus: "complete";
    publicationStatus: "eligible";
    snapshotDigest: string;
  }>;
  snapshot: GithubAiRankingSnapshot;
  sourceEvidence: Readonly<{
    ownerId: string;
    sourceArtifactDigest: string;
    coverageStatus: "complete";
    collectedAt: string;
    repositories: readonly AiDiscoveryProjectionRepositoryEvidence[];
  }>;
  taxonomyVersion?: string;
}>;

export type AiDiscoveryProjectedRepository = Readonly<{
  projectionRank: number;
  githubRepositoryId: number;
  repositoryName: string;
  repositoryUrl: string;
  description: string | null;
  language: string | null;
  stars: number;
  forks: number;
  repositoryUpdatedAt: string;
  sourceCategory: string;
  sourceRank: number;
  persistedScore: number;
  rankingConfidence: GithubAiRankingConfidence;
  classificationConfidence: number;
  confidenceBand: AiDiscoveryProjectionClassification["confidenceBand"];
  reasonCode: AiDiscoveryProjectionClassification["reasonCode"];
  matchedRules: readonly string[];
  classifierVersion: AiDiscoveryProjectionClassification["classifierVersion"];
}>;

export type AiDiscoveryCategoryRanking = Readonly<{
  categoryId: AiDiscoveryCategoryId;
  categoryName: string;
  description: string;
  taxonomyVersion: typeof AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION;
  repositories: readonly AiDiscoveryProjectedRepository[];
}>;

export type AiDiscoveryCategoryProjectionResult = Readonly<{
  projectionVersion: typeof AI_DISCOVERY_CATEGORY_PROJECTION_V1_VERSION;
  taxonomyVersion: typeof AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION;
  classifierVersion: AiDiscoveryCategoryClassification["classifierVersion"];
  snapshotDigest: string;
  sourceArtifactDigest: string;
  analysisDate: string;
  rankingBasis: "persisted_snapshot_score";
  categories: readonly AiDiscoveryCategoryRanking[];
}>;

export class AiDiscoveryCategoryProjectionError extends Error {
  readonly code = "AI_DISCOVERY_CATEGORY_PROJECTION_INVALID_INPUT" as const;

  constructor() {
    super("AI Discovery category Projection input is invalid.");
    this.name = "AiDiscoveryCategoryProjectionError";
  }
}

type RankedSource = Readonly<{
  sourceCategory: string;
  sourceCategoryOrder: number;
  repository: GithubAiRankedRepository;
}>;

type PreparedProjection = Readonly<{
  source: RankedSource;
  evidence: AiDiscoveryProjectionRepositoryEvidence;
  classification: AiDiscoveryProjectionClassification;
}>;

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const digestPattern = /^[a-f0-9]{64}$/;
const maximumRepositoryEvidence = 100_000;
const maximumRepositoryUrlLength = 500;

function invalidInput(): never {
  throw new AiDiscoveryCategoryProjectionError();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireOwnerId(value: unknown) {
  if (typeof value !== "string" || !uuidPattern.test(value)) {
    return invalidInput();
  }

  return value.toLowerCase();
}

function requireDigest(value: unknown) {
  if (typeof value !== "string" || !digestPattern.test(value)) {
    return invalidInput();
  }

  return value;
}

function requireNonNegativeInteger(value: unknown) {
  if (!Number.isSafeInteger(value) || (value as number) < 0) {
    return invalidInput();
  }

  return value as number;
}

function requireRepositoryUrl(value: unknown) {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.length > maximumRepositoryUrlLength
  ) {
    return invalidInput();
  }

  try {
    const url = new URL(value);
    const pathParts = url.pathname.split("/").filter(Boolean);

    if (
      url.protocol !== "https:" ||
      url.hostname !== "github.com" ||
      url.username !== "" ||
      url.password !== "" ||
      url.port !== "" ||
      url.search !== "" ||
      url.hash !== "" ||
      pathParts.length !== 2
    ) {
      return invalidInput();
    }

    return value;
  } catch {
    return invalidInput();
  }
}

function betterSource(candidate: RankedSource, existing: RankedSource) {
  if (candidate.repository.score !== existing.repository.score) {
    return candidate.repository.score > existing.repository.score;
  }

  if (candidate.repository.rank !== existing.repository.rank) {
    return candidate.repository.rank < existing.repository.rank;
  }

  return candidate.sourceCategoryOrder < existing.sourceCategoryOrder;
}

function selectRankedSources(snapshot: GithubAiRankingSnapshot) {
  const canonicalTaxonomy = getGithubAiTaxonomyRegistry(
    snapshot.taxonomyVersion,
  );
  const categoryOrder = new Map(
    canonicalTaxonomy.categories.map(({ slug, registryOrder }) => [
      slug,
      registryOrder,
    ]),
  );
  const selected = new Map<number, RankedSource>();

  for (const category of snapshot.categories) {
    const sourceCategoryOrder = categoryOrder.get(category.category);

    if (sourceCategoryOrder === undefined) {
      return invalidInput();
    }

    for (const repository of category.repositories) {
      const candidate = Object.freeze({
        sourceCategory: category.category,
        sourceCategoryOrder,
        repository,
      });
      const existing = selected.get(repository.githubRepositoryId);

      if (!existing || betterSource(candidate, existing)) {
        selected.set(repository.githubRepositoryId, candidate);
      }
    }
  }

  return selected;
}

function validateEvidence(
  evidence: AiDiscoveryProjectionRepositoryEvidence,
  analysisAt: string,
) {
  const githubUpdatedAtEpoch =
    typeof evidence?.githubUpdatedAt === "string"
      ? Date.parse(evidence.githubUpdatedAt)
      : Number.NaN;
  const sourceCategoryAttributions =
    evidence?.sourceCategoryAttributions === undefined
      ? Object.freeze([] as AiDiscoveryCategoryId[])
      : evidence.sourceCategoryAttributions;

  if (
    !isRecord(evidence) ||
    !Number.isSafeInteger(evidence.githubRepositoryId) ||
    evidence.githubRepositoryId <= 0 ||
    typeof evidence.repositoryName !== "string" ||
    evidence.repositoryName.trim().length === 0 ||
    evidence.repositoryName.length > 200 ||
    (evidence.description !== null &&
      (typeof evidence.description !== "string" ||
        evidence.description.length > 10_000)) ||
    (evidence.language !== null &&
      (typeof evidence.language !== "string" ||
        evidence.language.length > 100)) ||
    !Array.isArray(evidence.topics) ||
    (evidence.metadata !== undefined && !Array.isArray(evidence.metadata)) ||
    !Array.isArray(sourceCategoryAttributions) ||
    sourceCategoryAttributions.length > AI_DISCOVERY_CATEGORY_IDS.length ||
    new Set(sourceCategoryAttributions).size !==
      sourceCategoryAttributions.length ||
    sourceCategoryAttributions.some(
      (category) => !AI_DISCOVERY_CATEGORY_IDS.includes(category),
    ) ||
    typeof evidence.githubUpdatedAt !== "string" ||
    !Number.isFinite(githubUpdatedAtEpoch) ||
    evidence.observedAt !== analysisAt
  ) {
    return invalidInput();
  }

  requireRepositoryUrl(evidence.repositoryUrl);
  requireNonNegativeInteger(evidence.stars);
  requireNonNegativeInteger(evidence.forks);
  return Object.freeze({
    ...evidence,
    sourceCategoryAttributions: Object.freeze(
      AI_DISCOVERY_CATEGORY_IDS.filter((category) =>
        sourceCategoryAttributions.includes(category),
      ),
    ),
    githubUpdatedAt: new Date(githubUpdatedAtEpoch).toISOString(),
  });
}

function evidenceByRepository(
  repositories: readonly AiDiscoveryProjectionRepositoryEvidence[],
  analysisAt: string,
) {
  if (
    !Array.isArray(repositories) ||
    repositories.length > maximumRepositoryEvidence
  ) {
    return invalidInput();
  }

  const result = new Map<number, AiDiscoveryProjectionRepositoryEvidence>();

  for (const repository of repositories) {
    const validated = validateEvidence(repository, analysisAt);

    if (result.has(validated.githubRepositoryId)) {
      return invalidInput();
    }

    result.set(validated.githubRepositoryId, validated);
  }

  return result;
}

function comparePrepared(left: PreparedProjection, right: PreparedProjection) {
  if (left.source.repository.score !== right.source.repository.score) {
    return right.source.repository.score - left.source.repository.score;
  }

  const leftTieBreak = left.source.repository.scoreBreakdown.tieBreak;
  const rightTieBreak = right.source.repository.scoreBreakdown.tieBreak;

  if (leftTieBreak.growthAvailable !== rightTieBreak.growthAvailable) {
    return leftTieBreak.growthAvailable ? -1 : 1;
  }

  if (
    leftTieBreak.starsPerDayGrowth !== null &&
    rightTieBreak.starsPerDayGrowth !== null &&
    leftTieBreak.starsPerDayGrowth !== rightTieBreak.starsPerDayGrowth
  ) {
    return rightTieBreak.starsPerDayGrowth - leftTieBreak.starsPerDayGrowth;
  }

  if (leftTieBreak.currentStars !== rightTieBreak.currentStars) {
    return rightTieBreak.currentStars - leftTieBreak.currentStars;
  }

  return (
    left.source.repository.githubRepositoryId -
    right.source.repository.githubRepositoryId
  );
}

function projectedRepository(
  prepared: PreparedProjection,
  projectionRank: number,
): AiDiscoveryProjectedRepository {
  return Object.freeze({
    projectionRank,
    githubRepositoryId: prepared.evidence.githubRepositoryId,
    repositoryName: prepared.evidence.repositoryName,
    repositoryUrl: prepared.evidence.repositoryUrl,
    description: prepared.evidence.description,
    language: prepared.evidence.language,
    stars: prepared.evidence.stars,
    forks: prepared.evidence.forks,
    repositoryUpdatedAt: prepared.evidence.githubUpdatedAt,
    sourceCategory: prepared.source.sourceCategory,
    sourceRank: prepared.source.repository.rank,
    persistedScore: prepared.source.repository.score,
    rankingConfidence: Object.freeze({
      ...prepared.source.repository.rankingConfidence,
    }),
    classificationConfidence: prepared.classification.confidence,
    confidenceBand: prepared.classification.confidenceBand,
    reasonCode: prepared.classification.reasonCode,
    matchedRules: Object.freeze([...prepared.classification.matchedRules]),
    classifierVersion: prepared.classification.classifierVersion,
  });
}

function buildProjection(
  input: AiDiscoveryPublishedSnapshotProjectionInput,
): AiDiscoveryCategoryProjectionResult {
  if (
    !isRecord(input) ||
    !isRecord(input.publication) ||
    !isRecord(input.snapshot) ||
    !isRecord(input.sourceEvidence)
  ) {
    return invalidInput();
  }

  const authorizedOwnerId = requireOwnerId(input.authorizedOwnerId);
  const publicationOwnerId = requireOwnerId(input.publication.ownerId);
  const sourceEvidenceOwnerId = requireOwnerId(input.sourceEvidence.ownerId);

  if (
    authorizedOwnerId !== publicationOwnerId ||
    authorizedOwnerId !== sourceEvidenceOwnerId ||
    input.publication.lifecycleStatus !== "published" ||
    input.publication.coverageStatus !== "complete" ||
    input.publication.publicationStatus !== "eligible" ||
    input.sourceEvidence.coverageStatus !== "complete"
  ) {
    return invalidInput();
  }

  const manifest = createGithubAiPublicationManifest(input.snapshot);
  const snapshotDigest = requireDigest(input.publication.snapshotDigest);
  const sourceArtifactDigest = requireDigest(
    input.sourceEvidence.sourceArtifactDigest,
  );

  if (
    manifest.snapshotDigest !== snapshotDigest ||
    manifest.coverageStatus !== "complete" ||
    manifest.publicationStatus !== "eligible" ||
    input.snapshot.publicationEligibility.canonicalPublicationEligible !==
      true ||
    input.sourceEvidence.collectedAt !== input.snapshot.analysisAt
  ) {
    return invalidInput();
  }

  const taxonomy = getAiDiscoveryCategoryProjectionTaxonomy(
    input.taxonomyVersion ??
      AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION,
  );
  const selectedSources = selectRankedSources(input.snapshot);
  const evidence = evidenceByRepository(
    input.sourceEvidence.repositories,
    input.snapshot.analysisAt,
  );
  const preparedByCategory = new Map<
    AiDiscoveryCategoryId,
    PreparedProjection[]
  >(taxonomy.categories.map(({ categoryId }) => [categoryId, []]));

  for (const source of selectedSources.values()) {
    const repositoryEvidence = evidence.get(
      source.repository.githubRepositoryId,
    );

    if (
      !repositoryEvidence ||
      repositoryEvidence.stars !==
        source.repository.scoreBreakdown.tieBreak.currentStars
    ) {
      return invalidInput();
    }

    const classification = classifyAiDiscoveryCategory({
      taxonomyVersion: taxonomy.taxonomyVersion,
      githubRepositoryId: repositoryEvidence.githubRepositoryId,
      repositoryName: repositoryEvidence.repositoryName,
      description: repositoryEvidence.description,
      language: repositoryEvidence.language,
      topics: repositoryEvidence.topics,
      metadata: repositoryEvidence.metadata,
    });

    const classifications: AiDiscoveryProjectionClassification[] = [
      ...classification.classifications,
    ];
    const classifiedCategories = new Set(
      classifications.map(({ category }) => category),
    );

    for (const category of repositoryEvidence.sourceCategoryAttributions ?? []) {
      if (!classifiedCategories.has(category)) {
        classifications.push(
          Object.freeze({
            category,
            confidence: taxonomy.membershipThreshold,
            confidenceBand: "qualified" as const,
            reasonCode: AI_DISCOVERY_DASHBOARD_SOURCE_ATTRIBUTION_REASON,
            matchedRules: Object.freeze([
              `${category}.source-profile-attribution.v1`,
            ]),
            classifierVersion:
              AI_DISCOVERY_DASHBOARD_SOURCE_ATTRIBUTION_V1_VERSION,
          }),
        );
      }
    }

    for (const categoryClassification of classifications) {
      preparedByCategory.get(categoryClassification.category)?.push(
        Object.freeze({
          source,
          evidence: repositoryEvidence,
          classification: categoryClassification,
        }),
      );
    }
  }

  return Object.freeze({
    projectionVersion: AI_DISCOVERY_CATEGORY_PROJECTION_V1_VERSION,
    taxonomyVersion: taxonomy.taxonomyVersion,
    classifierVersion: taxonomy.classifierVersion,
    snapshotDigest,
    sourceArtifactDigest,
    analysisDate: input.snapshot.analysisDate,
    rankingBasis: "persisted_snapshot_score",
    categories: Object.freeze(
      taxonomy.categories.map((category) => {
        const repositories = [...(preparedByCategory.get(
          category.categoryId,
        ) ?? [])]
          .sort(comparePrepared)
          .slice(0, 10)
          .map((prepared, index) =>
            projectedRepository(prepared, index + 1),
          );

        return Object.freeze({
          categoryId: category.categoryId,
          categoryName: category.categoryName,
          description: category.description,
          taxonomyVersion: taxonomy.taxonomyVersion,
          repositories: Object.freeze(repositories),
        });
      }),
    ),
  });
}

export function buildAiDiscoveryCategoryProjection(
  input: AiDiscoveryPublishedSnapshotProjectionInput,
): AiDiscoveryCategoryProjectionResult {
  try {
    return buildProjection(input);
  } catch (error) {
    if (error instanceof AiDiscoveryCategoryProjectionError) {
      throw error;
    }

    throw new AiDiscoveryCategoryProjectionError();
  }
}
