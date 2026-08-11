import "server-only";

import {
  GITHUB_AI_CLASSIFIER_V1_VERSION,
  type GithubAiCategoryClassification,
  type GithubAiClassificationResult,
} from "@/features/ai-intelligence-center/intelligence/classification/github-ai-classifier";
import {
  GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION,
  type GithubAiGrowthSourceCoverage,
  type GithubAiRepositoryGrowthResult,
} from "@/features/ai-intelligence-center/intelligence/growth/github-ai-growth-calculator";
import {
  getGithubAiTaxonomyRegistry,
  type GithubAiTaxonomyCategorySlug,
  type GithubAiTaxonomyRegistry,
  type GithubAiTaxonomyVersion,
} from "@/features/ai-intelligence-center/intelligence/taxonomy/github-ai-taxonomy-registry";
import type { NormalizedGithubRepository } from "@/features/ai-intelligence-center/ingestion/github-repository-domain";

export const GITHUB_AI_RANKING_V1_VERSION =
  "github-ai-ranking-v1" as const;
export const GITHUB_AI_SCORE_BREAKDOWN_V1_VERSION =
  "github-ai-score-breakdown-v1" as const;

export const GITHUB_AI_RANKING_V1_WEIGHTS = Object.freeze({
  stars: 0.35,
  growth: 0.3,
  activity: 0.2,
  forks: 0.1,
  categoryConfidence: 0.05,
} as const);

export const GITHUB_AI_RANKING_V1_TIE_BREAK = Object.freeze([
  "persisted-score-desc",
  "growth-available-first",
  "stars-per-day-growth-desc",
  "current-stars-desc",
  "github-repository-id-asc",
] as const);

export type GithubAiRankingCandidate = Readonly<{
  repository: NormalizedGithubRepository;
  classification: GithubAiClassificationResult;
  growth: GithubAiRepositoryGrowthResult;
}>;

export type GithubAiRankingEngineInput = Readonly<{
  taxonomyVersion: string;
  analysisAt: string;
  analysisDate: string;
  sourceCoverage: GithubAiGrowthSourceCoverage;
  candidates: readonly GithubAiRankingCandidate[];
}>;

export type GithubAiRankingSignalBreakdown = Readonly<{
  baseWeight: number;
  available: boolean;
  rawValue: number | null;
  transformedValue: number | null;
  normalizedValue: number | null;
  weightedValue: number | null;
  effectiveContribution: number | null;
}>;

export type GithubAiRankingConfidence = Readonly<{
  status:
    | "complete_evidence"
    | "growth_unavailable"
    | "partial_coverage"
    | "partial_coverage_and_growth_unavailable";
  availableWeight: number;
  growthAvailable: boolean;
  coverageComplete: boolean;
}>;

export type GithubAiRankingScoreBreakdown = Readonly<{
  schemaVersion: typeof GITHUB_AI_SCORE_BREAKDOWN_V1_VERSION;
  algorithmVersion: typeof GITHUB_AI_RANKING_V1_VERSION;
  weightVersion: typeof GITHUB_AI_RANKING_V1_VERSION;
  analysisAt: string;
  analysisDate: string;
  activityAt: string;
  activityAgeDays: number;
  growthStatus: GithubAiRepositoryGrowthResult["status"];
  growthCurrentObservationDate: string | null;
  growthBaselineObservationDate: string | null;
  growthIntervalDays: number | null;
  signals: Readonly<{
    stars: GithubAiRankingSignalBreakdown;
    growth: GithubAiRankingSignalBreakdown;
    activity: GithubAiRankingSignalBreakdown;
    forks: GithubAiRankingSignalBreakdown;
    categoryConfidence: GithubAiRankingSignalBreakdown;
  }>;
  availableWeight: number;
  unroundedScore: number;
  persistedScore: number;
  rankingConfidence: GithubAiRankingConfidence;
  tieBreak: Readonly<{
    growthAvailable: boolean;
    starsPerDayGrowth: number | null;
    currentStars: number;
    githubRepositoryId: number;
  }>;
  validationFlags: readonly "future_activity_timestamp"[];
}>;

export type GithubAiRankedRepository = Readonly<{
  rank: number;
  githubRepositoryId: number;
  category: GithubAiTaxonomyCategorySlug;
  categoryConfidence: number;
  score: number;
  rankingConfidence: GithubAiRankingConfidence;
  scoreBreakdown: GithubAiRankingScoreBreakdown;
}>;

export type GithubAiCategoryRanking = Readonly<{
  category: GithubAiTaxonomyCategorySlug;
  repositories: readonly GithubAiRankedRepository[];
}>;

export type GithubAiRankingExclusionReason =
  | "unclassified"
  | "archived"
  | "fork"
  | "missing_current_metrics";

export type GithubAiRankingExclusion = Readonly<{
  githubRepositoryId: number;
  reason: GithubAiRankingExclusionReason;
}>;

export type GithubAiRankingEngineResult = Readonly<{
  semanticContractVersion: typeof GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION;
  taxonomyVersion: GithubAiTaxonomyVersion;
  classifierVersion: typeof GITHUB_AI_CLASSIFIER_V1_VERSION;
  algorithmVersion: typeof GITHUB_AI_RANKING_V1_VERSION;
  weightVersion: typeof GITHUB_AI_RANKING_V1_VERSION;
  scoreBreakdownVersion: typeof GITHUB_AI_SCORE_BREAKDOWN_V1_VERSION;
  analysisAt: string;
  analysisDate: string;
  sourceCoverage: GithubAiGrowthSourceCoverage;
  analysisMode: "complete" | "shadow_partial";
  canonicalPublicationEligible: boolean;
  categories: readonly GithubAiCategoryRanking[];
  exclusions: readonly GithubAiRankingExclusion[];
}>;

export class GithubAiRankingEngineError extends Error {
  readonly code = "GITHUB_AI_RANKING_INVALID_INPUT" as const;

  constructor() {
    super("GitHub AI ranking input is invalid.");
    this.name = "GithubAiRankingEngineError";
  }
}

type PreparedCategoryCandidate = Readonly<{
  repository: NormalizedGithubRepository;
  classification: GithubAiCategoryClassification;
  growth: GithubAiRepositoryGrowthResult;
  activityAt: string;
  activityAgeDays: number;
  activityNormalized: number;
  validationFlags: readonly "future_activity_timestamp"[];
  starsTransformed: number;
  forksTransformed: number;
  growthTransformed: number | null;
}>;

type ScoredCandidate = Readonly<{
  githubRepositoryId: number;
  category: GithubAiTaxonomyCategorySlug;
  categoryConfidence: number;
  score: number;
  rankingConfidence: GithubAiRankingConfidence;
  scoreBreakdown: GithubAiRankingScoreBreakdown;
}>;

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const millisecondsPerDay = 86_400_000;
const maximumCandidates = 100_000;
const growthStatuses = new Set<GithubAiRepositoryGrowthResult["status"]>([
  "available",
  "first_observation",
  "missing_current",
  "missing_baseline",
  "counter_decrease",
  "partial_coverage",
]);

function invalidInput(): never {
  throw new GithubAiRankingEngineError();
}

function parseAnalysisDate(value: unknown) {
  if (typeof value !== "string" || !datePattern.test(value)) {
    return invalidInput();
  }

  const epoch = Date.parse(`${value}T00:00:00.000Z`);

  if (
    !Number.isFinite(epoch) ||
    new Date(epoch).toISOString().slice(0, 10) !== value
  ) {
    return invalidInput();
  }

  return value;
}

function parseTimestamp(value: unknown) {
  if (typeof value !== "string") {
    return invalidInput();
  }

  const epoch = Date.parse(value);

  if (!Number.isFinite(epoch)) {
    return invalidInput();
  }

  return epoch;
}

function validateAnalysisAt(value: unknown, analysisDate: string) {
  const epoch = parseTimestamp(value);

  if (
    new Date(epoch).toISOString() !== value ||
    new Date(epoch).toISOString().slice(0, 10) !== analysisDate
  ) {
    invalidInput();
  }

  return epoch;
}

function requireNonNegativeSafeInteger(value: unknown) {
  if (!Number.isSafeInteger(value) || (value as number) < 0) {
    return invalidInput();
  }

  return value as number;
}

function requireUnitInterval(value: unknown) {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 1
  ) {
    return invalidInput();
  }

  return value;
}

function validateClassification(
  classification: GithubAiClassificationResult,
  registry: GithubAiTaxonomyRegistry,
  githubRepositoryId: number,
) {
  if (
    typeof classification !== "object" ||
    classification === null ||
    classification.githubRepositoryId !== githubRepositoryId ||
    classification.classifierVersion !== GITHUB_AI_CLASSIFIER_V1_VERSION ||
    classification.taxonomyVersion !== registry.version ||
    !Array.isArray(classification.classifications) ||
    classification.classifications.length > registry.categories.length
  ) {
    invalidInput();
  }

  const categories = new Set<GithubAiTaxonomyCategorySlug>();
  let primaryCount = 0;

  for (const category of classification.classifications) {
    if (
      typeof category !== "object" ||
      category === null ||
      category.classifierVersion !== GITHUB_AI_CLASSIFIER_V1_VERSION ||
      category.taxonomyVersion !== registry.version ||
      !registry.categories.some(({ slug }) => slug === category.category) ||
      categories.has(category.category) ||
      typeof category.isPrimary !== "boolean" ||
      !Array.isArray(category.matchedSignals)
    ) {
      invalidInput();
    }

    requireUnitInterval(category.confidence);
    categories.add(category.category);

    if (category.isPrimary) {
      primaryCount += 1;
    }
  }

  const validUnclassified =
    classification.unclassified === true &&
    classification.primaryCategory === null &&
    classification.classifications.length === 0;
  const validClassified =
    classification.unclassified === false &&
    classification.primaryCategory !== null &&
    primaryCount === 1 &&
    classification.classifications.some(
      ({ category, isPrimary }) =>
        isPrimary && category === classification.primaryCategory,
    );

  if (!validUnclassified && !validClassified) {
    invalidInput();
  }
}

function validateGrowth(
  growth: GithubAiRepositoryGrowthResult,
  classification: GithubAiClassificationResult,
  input: GithubAiRankingEngineInput,
) {
  if (
    typeof growth !== "object" ||
    growth === null ||
    growth.githubRepositoryId !== classification.githubRepositoryId ||
    growth.semanticContractVersion !==
      GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION ||
    growth.classifierVersion !== GITHUB_AI_CLASSIFIER_V1_VERSION ||
    growth.taxonomyVersion !== classification.taxonomyVersion ||
    growth.primaryCategory !== classification.primaryCategory ||
    growth.analysisDate !== input.analysisDate ||
    growth.sourceCoverage !== input.sourceCoverage ||
    !growthStatuses.has(growth.status) ||
    growth.rankingGrowthAvailable !== (growth.status === "available")
  ) {
    invalidInput();
  }

  const hasCurrentObservationDate =
    growth.currentObservationDate === input.analysisDate;
  const hasCurrentCounters =
    growth.stars.currentValue !== null &&
    growth.forks.currentValue !== null &&
    growth.currentOpenIssues !== null;
  const currentAvailable =
    hasCurrentObservationDate && hasCurrentCounters;

  if (
    hasCurrentObservationDate !== hasCurrentCounters ||
    (growth.currentObservationDate !== null &&
      growth.currentObservationDate !== input.analysisDate) ||
    ((growth.status === "missing_current" ||
      growth.status === "partial_coverage") &&
      currentAvailable) ||
    (growth.status !== "missing_current" &&
      growth.status !== "partial_coverage" &&
      !currentAvailable) ||
    (growth.status === "partial_coverage" &&
      input.sourceCoverage !== "partial") ||
    (growth.status === "missing_current" &&
      input.sourceCoverage !== "complete")
  ) {
    invalidInput();
  }

  if (currentAvailable) {
    requireNonNegativeSafeInteger(growth.stars.currentValue);
    requireNonNegativeSafeInteger(growth.forks.currentValue);
    requireNonNegativeSafeInteger(growth.currentOpenIssues);
  }

  if (growth.rankingGrowthAvailable) {
    if (
      !currentAvailable ||
      typeof growth.stars.perDayDelta !== "number" ||
      !Number.isFinite(growth.stars.perDayDelta) ||
      growth.stars.perDayDelta < 0
    ) {
      invalidInput();
    }
  }

  return currentAvailable;
}

function prepareCandidate(
  candidate: GithubAiRankingCandidate,
  category: GithubAiCategoryClassification,
  analysisAtEpoch: number,
): PreparedCategoryCandidate {
  const activityAt =
    candidate.repository.githubPushedAt ??
    candidate.repository.githubUpdatedAt;
  const activityAtEpoch = parseTimestamp(activityAt);
  const rawAgeDays =
    (analysisAtEpoch - activityAtEpoch) / millisecondsPerDay;
  const futureActivity = rawAgeDays < 0;
  const activityAgeDays = Math.max(0, rawAgeDays);
  const activityNormalized = Math.min(
    1,
    Math.max(0, 2 ** (-activityAgeDays / 30)),
  );
  const stars = requireNonNegativeSafeInteger(
    candidate.growth.stars.currentValue,
  );
  const forks = requireNonNegativeSafeInteger(
    candidate.growth.forks.currentValue,
  );
  const starsPerDayGrowth = candidate.growth.rankingGrowthAvailable
    ? candidate.growth.stars.perDayDelta
    : null;
  const validationFlags: readonly "future_activity_timestamp"[] =
    futureActivity
      ? Object.freeze(["future_activity_timestamp"])
      : Object.freeze([]);

  return Object.freeze({
    repository: candidate.repository,
    classification: category,
    growth: candidate.growth,
    activityAt,
    activityAgeDays,
    activityNormalized,
    validationFlags,
    starsTransformed: Math.log1p(stars),
    forksTransformed: Math.log1p(forks),
    growthTransformed:
      starsPerDayGrowth === null
        ? null
        : Math.log1p(starsPerDayGrowth),
  });
}

function normalizedValues(values: readonly number[]) {
  if (values.length === 0 || values.some((value) => !Number.isFinite(value))) {
    return invalidInput();
  }

  let minimum = values[0];
  let maximum = values[0];

  for (let index = 1; index < values.length; index += 1) {
    const value = values[index];
    minimum = Math.min(minimum, value);
    maximum = Math.max(maximum, value);
  }

  if (maximum === minimum) {
    return values.map(() => 0.5);
  }

  return values.map((value) => (value - minimum) / (maximum - minimum));
}

function signal(
  baseWeight: number,
  available: boolean,
  rawValue: number | null,
  transformedValue: number | null,
  normalizedValue: number | null,
  availableWeight: number,
): GithubAiRankingSignalBreakdown {
  const weightedValue =
    available && normalizedValue !== null
      ? baseWeight * normalizedValue
      : null;

  return Object.freeze({
    baseWeight,
    available,
    rawValue,
    transformedValue,
    normalizedValue,
    weightedValue,
    effectiveContribution:
      weightedValue === null
        ? null
        : (100 * weightedValue) / availableWeight,
  });
}

function roundHalfUpFourDecimals(value: number) {
  const clamped = Math.min(100, Math.max(0, value));
  return Math.floor(clamped * 10_000 + 0.5) / 10_000;
}

function rankingConfidence(
  sourceCoverage: GithubAiGrowthSourceCoverage,
  growthAvailable: boolean,
  availableWeight: number,
): GithubAiRankingConfidence {
  const coverageComplete = sourceCoverage === "complete";
  const status = coverageComplete
    ? growthAvailable
      ? "complete_evidence"
      : "growth_unavailable"
    : growthAvailable
      ? "partial_coverage"
      : "partial_coverage_and_growth_unavailable";

  return Object.freeze({
    status,
    availableWeight,
    growthAvailable,
    coverageComplete,
  });
}

function scoreCategory(
  prepared: readonly PreparedCategoryCandidate[],
  input: GithubAiRankingEngineInput,
) {
  if (prepared.length === 0) {
    return Object.freeze([]) as readonly ScoredCandidate[];
  }

  const starsNormalized = normalizedValues(
    prepared.map(({ starsTransformed }) => starsTransformed),
  );
  const forksNormalized = normalizedValues(
    prepared.map(({ forksTransformed }) => forksTransformed),
  );
  const growthPopulation = prepared
    .map(({ growthTransformed }) => growthTransformed)
    .filter((value): value is number => value !== null);
  const normalizedGrowthPopulation =
    growthPopulation.length === 0
      ? []
      : normalizedValues(growthPopulation);
  let growthIndex = 0;

  return Object.freeze(
    prepared.map((candidate, index): ScoredCandidate => {
      const growthAvailable = candidate.growthTransformed !== null;
      const growthNormalized = growthAvailable
        ? normalizedGrowthPopulation[growthIndex++]
        : null;
      const availableWeight = growthAvailable ? 1 : 0.7;
      const stars = signal(
        GITHUB_AI_RANKING_V1_WEIGHTS.stars,
        true,
        candidate.growth.stars.currentValue,
        candidate.starsTransformed,
        starsNormalized[index],
        availableWeight,
      );
      const growth = signal(
        GITHUB_AI_RANKING_V1_WEIGHTS.growth,
        growthAvailable,
        candidate.growth.stars.perDayDelta,
        candidate.growthTransformed,
        growthNormalized,
        availableWeight,
      );
      const activity = signal(
        GITHUB_AI_RANKING_V1_WEIGHTS.activity,
        true,
        candidate.activityAgeDays,
        candidate.activityNormalized,
        candidate.activityNormalized,
        availableWeight,
      );
      const forks = signal(
        GITHUB_AI_RANKING_V1_WEIGHTS.forks,
        true,
        candidate.growth.forks.currentValue,
        candidate.forksTransformed,
        forksNormalized[index],
        availableWeight,
      );
      const categoryConfidence = signal(
        GITHUB_AI_RANKING_V1_WEIGHTS.categoryConfidence,
        true,
        candidate.classification.confidence,
        candidate.classification.confidence,
        candidate.classification.confidence,
        availableWeight,
      );
      const weightedSum = [
        stars,
        growth,
        activity,
        forks,
        categoryConfidence,
      ].reduce(
        (sum, breakdown) =>
          breakdown.weightedValue === null
            ? sum
            : sum + breakdown.weightedValue,
        0,
      );
      const unroundedScore = (100 * weightedSum) / availableWeight;
      const persistedScore = roundHalfUpFourDecimals(unroundedScore);
      const confidence = rankingConfidence(
        input.sourceCoverage,
        growthAvailable,
        availableWeight,
      );
      const scoreBreakdown: GithubAiRankingScoreBreakdown = Object.freeze({
        schemaVersion: GITHUB_AI_SCORE_BREAKDOWN_V1_VERSION,
        algorithmVersion: GITHUB_AI_RANKING_V1_VERSION,
        weightVersion: GITHUB_AI_RANKING_V1_VERSION,
        analysisAt: input.analysisAt,
        analysisDate: input.analysisDate,
        activityAt: candidate.activityAt,
        activityAgeDays: candidate.activityAgeDays,
        growthStatus: candidate.growth.status,
        growthCurrentObservationDate:
          candidate.growth.currentObservationDate,
        growthBaselineObservationDate:
          candidate.growth.baselineObservationDate,
        growthIntervalDays: candidate.growth.intervalDays,
        signals: Object.freeze({
          stars,
          growth,
          activity,
          forks,
          categoryConfidence,
        }),
        availableWeight,
        unroundedScore,
        persistedScore,
        rankingConfidence: confidence,
        tieBreak: Object.freeze({
          growthAvailable,
          starsPerDayGrowth: candidate.growth.stars.perDayDelta,
          currentStars: requireNonNegativeSafeInteger(
            candidate.growth.stars.currentValue,
          ),
          githubRepositoryId:
            candidate.repository.githubRepositoryId,
        }),
        validationFlags: candidate.validationFlags,
      });

      return Object.freeze({
        githubRepositoryId: candidate.repository.githubRepositoryId,
        category: candidate.classification.category,
        categoryConfidence: candidate.classification.confidence,
        score: persistedScore,
        rankingConfidence: confidence,
        scoreBreakdown,
      });
    }),
  );
}

function compareScored(left: ScoredCandidate, right: ScoredCandidate) {
  if (left.score !== right.score) {
    return right.score - left.score;
  }

  const leftTieBreak = left.scoreBreakdown.tieBreak;
  const rightTieBreak = right.scoreBreakdown.tieBreak;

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

  return leftTieBreak.githubRepositoryId < rightTieBreak.githubRepositoryId
    ? -1
    : 1;
}

function exclusion(
  githubRepositoryId: number,
  reason: GithubAiRankingExclusionReason,
): GithubAiRankingExclusion {
  return Object.freeze({ githubRepositoryId, reason });
}

export function rankGithubAiRepositories(
  input: GithubAiRankingEngineInput,
): GithubAiRankingEngineResult {
  if (
    typeof input !== "object" ||
    input === null ||
    !Array.isArray(input.candidates) ||
    input.candidates.length > maximumCandidates ||
    (input.sourceCoverage !== "complete" &&
      input.sourceCoverage !== "partial")
  ) {
    return invalidInput();
  }

  const analysisDate = parseAnalysisDate(input.analysisDate);
  const analysisAtEpoch = validateAnalysisAt(
    input.analysisAt,
    analysisDate,
  );
  let registry: GithubAiTaxonomyRegistry;

  try {
    registry = getGithubAiTaxonomyRegistry(input.taxonomyVersion);
  } catch {
    throw new GithubAiRankingEngineError();
  }

  if (
    registry.semanticContractVersion !==
    GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION
  ) {
    invalidInput();
  }

  const candidateIds = new Set<number>();
  const preparedByCategory = new Map<
    GithubAiTaxonomyCategorySlug,
    PreparedCategoryCandidate[]
  >(registry.categories.map(({ slug }) => [slug, []]));
  const exclusions: GithubAiRankingExclusion[] = [];
  let hasPublicationBlockingMissingCurrent = false;

  for (const candidate of input.candidates) {
    if (
      typeof candidate !== "object" ||
      candidate === null ||
      typeof candidate.repository !== "object" ||
      candidate.repository === null ||
      !Number.isSafeInteger(candidate.repository.githubRepositoryId) ||
      candidate.repository.githubRepositoryId <= 0 ||
      candidateIds.has(candidate.repository.githubRepositoryId) ||
      typeof candidate.repository.isArchived !== "boolean" ||
      typeof candidate.repository.isFork !== "boolean"
    ) {
      invalidInput();
    }

    const githubRepositoryId = candidate.repository.githubRepositoryId;
    candidateIds.add(githubRepositoryId);
    validateClassification(candidate.classification, registry, githubRepositoryId);
    const currentAvailable = validateGrowth(
      candidate.growth,
      candidate.classification,
      input,
    );

    if (candidate.classification.unclassified) {
      exclusions.push(exclusion(githubRepositoryId, "unclassified"));
      continue;
    }

    if (candidate.repository.isArchived) {
      exclusions.push(exclusion(githubRepositoryId, "archived"));
      continue;
    }

    if (candidate.repository.isFork) {
      exclusions.push(exclusion(githubRepositoryId, "fork"));
      continue;
    }

    if (!currentAvailable) {
      exclusions.push(
        exclusion(githubRepositoryId, "missing_current_metrics"),
      );
      hasPublicationBlockingMissingCurrent = true;
      continue;
    }

    for (const category of candidate.classification.classifications) {
      preparedByCategory
        .get(category.category)
        ?.push(prepareCandidate(candidate, category, analysisAtEpoch));
    }
  }

  const categories = Object.freeze(
    registry.categories.map(({ slug }): GithubAiCategoryRanking => {
      const scored = scoreCategory(
        preparedByCategory.get(slug) ?? [],
        input,
      );
      const repositories = Object.freeze(
        [...scored]
          .sort(compareScored)
          .map(
            (candidate, index): GithubAiRankedRepository =>
              Object.freeze({
                rank: index + 1,
                githubRepositoryId: candidate.githubRepositoryId,
                category: candidate.category,
                categoryConfidence: candidate.categoryConfidence,
                score: candidate.score,
                rankingConfidence: candidate.rankingConfidence,
                scoreBreakdown: candidate.scoreBreakdown,
              }),
          ),
      );

      return Object.freeze({ category: slug, repositories });
    }),
  );

  return Object.freeze({
    semanticContractVersion:
      GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION,
    taxonomyVersion: registry.version,
    classifierVersion: GITHUB_AI_CLASSIFIER_V1_VERSION,
    algorithmVersion: GITHUB_AI_RANKING_V1_VERSION,
    weightVersion: GITHUB_AI_RANKING_V1_VERSION,
    scoreBreakdownVersion: GITHUB_AI_SCORE_BREAKDOWN_V1_VERSION,
    analysisAt: input.analysisAt,
    analysisDate: input.analysisDate,
    sourceCoverage: input.sourceCoverage,
    analysisMode:
      input.sourceCoverage === "complete"
        ? "complete"
        : "shadow_partial",
    canonicalPublicationEligible:
      input.sourceCoverage === "complete" &&
      !hasPublicationBlockingMissingCurrent,
    categories,
    exclusions: Object.freeze(
      exclusions.sort(
        (left, right) =>
          left.githubRepositoryId < right.githubRepositoryId ? -1 : 1,
      ),
    ),
  });
}
