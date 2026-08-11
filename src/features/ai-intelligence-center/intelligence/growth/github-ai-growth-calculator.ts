import "server-only";

import {
  GITHUB_AI_CLASSIFIER_V1_VERSION,
  type GithubAiClassificationResult,
} from "@/features/ai-intelligence-center/intelligence/classification/github-ai-classifier";
import {
  getGithubAiTaxonomyRegistry,
  type GithubAiTaxonomyCategorySlug,
  type GithubAiTaxonomyVersion,
} from "@/features/ai-intelligence-center/intelligence/taxonomy/github-ai-taxonomy-registry";
import type { NormalizedGithubRepositoryMetrics } from "@/features/ai-intelligence-center/ingestion/github-repository-domain";

export const GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION =
  "github-ai-intelligence-semantics-v1" as const;

export type GithubAiGrowthStatus =
  | "available"
  | "first_observation"
  | "missing_current"
  | "missing_baseline"
  | "counter_decrease"
  | "partial_coverage";

export type GithubAiGrowthSourceCoverage = "complete" | "partial";

export type GithubAiCounterDirection =
  | "increase"
  | "unchanged"
  | "decrease"
  | "unknown";

export type GithubAiCounterGrowth = Readonly<{
  currentValue: number | null;
  baselineValue: number | null;
  delta: number | null;
  perDayDelta: number | null;
  direction: GithubAiCounterDirection;
}>;

export type GithubAiGrowthCalculationInput = Readonly<{
  classification: GithubAiClassificationResult;
  analysisDate: string;
  repositoryFirstSeenAt: string;
  sourceCoverage: GithubAiGrowthSourceCoverage;
  metricsHistory: readonly NormalizedGithubRepositoryMetrics[];
}>;

export type GithubAiRepositoryGrowthResult = Readonly<{
  githubRepositoryId: number;
  semanticContractVersion: typeof GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION;
  classifierVersion: typeof GITHUB_AI_CLASSIFIER_V1_VERSION;
  taxonomyVersion: GithubAiTaxonomyVersion;
  primaryCategory: GithubAiTaxonomyCategorySlug | null;
  analysisDate: string;
  sourceCoverage: GithubAiGrowthSourceCoverage;
  status: GithubAiGrowthStatus;
  currentObservationDate: string | null;
  baselineObservationDate: string | null;
  intervalDays: number | null;
  stars: GithubAiCounterGrowth;
  forks: GithubAiCounterGrowth;
  currentOpenIssues: number | null;
  rankingGrowthAvailable: boolean;
}>;

export class GithubAiGrowthCalculatorError extends Error {
  readonly code = "GITHUB_AI_GROWTH_INVALID_INPUT" as const;

  constructor() {
    super("GitHub AI growth calculation input is invalid.");
    this.name = "GithubAiGrowthCalculatorError";
  }
}

type ValidatedObservation = Readonly<{
  metrics: NormalizedGithubRepositoryMetrics;
  observationDate: string;
  observedAtEpoch: number;
}>;

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const millisecondsPerDay = 86_400_000;
const maximumMetricsHistoryLength = 10_000;

function invalidInput(): never {
  throw new GithubAiGrowthCalculatorError();
}

function parseUtcDate(value: unknown) {
  if (typeof value !== "string" || !datePattern.test(value)) {
    return invalidInput();
  }

  const epoch = Date.parse(`${value}T00:00:00.000Z`);

  if (!Number.isFinite(epoch) || new Date(epoch).toISOString().slice(0, 10) !== value) {
    return invalidInput();
  }

  return epoch;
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

function utcDate(epoch: number) {
  return new Date(epoch).toISOString().slice(0, 10);
}

function validateClassification(classification: GithubAiClassificationResult) {
  if (
    typeof classification !== "object" ||
    classification === null ||
    classification.classifierVersion !== GITHUB_AI_CLASSIFIER_V1_VERSION ||
    !Number.isSafeInteger(classification.githubRepositoryId) ||
    classification.githubRepositoryId <= 0
  ) {
    invalidInput();
  }

  try {
    const registry = getGithubAiTaxonomyRegistry(
      classification.taxonomyVersion,
    );

    if (
      registry.semanticContractVersion !==
      GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION ||
      (classification.primaryCategory !== null &&
        !registry.categories.some(
          ({ slug }) => slug === classification.primaryCategory,
        ))
    ) {
      invalidInput();
    }
  } catch {
    throw new GithubAiGrowthCalculatorError();
  }
}

function validateCounter(value: unknown) {
  if (!Number.isSafeInteger(value) || (value as number) < 0) {
    invalidInput();
  }

  return value as number;
}

function validateObservations(
  metricsHistory: readonly NormalizedGithubRepositoryMetrics[],
  githubRepositoryId: number,
) {
  if (
    !Array.isArray(metricsHistory) ||
    metricsHistory.length > maximumMetricsHistoryLength
  ) {
    return invalidInput();
  }

  const observedAtValues = new Set<string>();

  return metricsHistory.map((metrics): ValidatedObservation => {
    if (
      typeof metrics !== "object" ||
      metrics === null ||
      metrics.githubRepositoryId !== githubRepositoryId ||
      typeof metrics.observedAt !== "string" ||
      observedAtValues.has(metrics.observedAt)
    ) {
      invalidInput();
    }

    const observedAtEpoch = parseTimestamp(metrics.observedAt);
    observedAtValues.add(metrics.observedAt);

    return Object.freeze({
      metrics: Object.freeze({
        githubRepositoryId,
        stars: validateCounter(metrics.stars),
        forks: validateCounter(metrics.forks),
        openIssues: validateCounter(metrics.openIssues),
        observedAt: metrics.observedAt,
      }),
      observationDate: utcDate(observedAtEpoch),
      observedAtEpoch,
    });
  });
}

function latestObservation(
  observations: readonly ValidatedObservation[],
  predicate: (observation: ValidatedObservation) => boolean,
) {
  return (
    observations
      .filter(predicate)
      .sort(
        (left, right) =>
          right.observationDate.localeCompare(left.observationDate) ||
          right.observedAtEpoch - left.observedAtEpoch,
      )[0] ?? null
  );
}

function unknownCounter(
  currentValue: number | null,
  baselineValue: number | null,
): GithubAiCounterGrowth {
  return Object.freeze({
    currentValue,
    baselineValue,
    delta: null,
    perDayDelta: null,
    direction: "unknown",
  });
}

function calculatedCounter(
  currentValue: number,
  baselineValue: number,
  intervalDays: number,
): GithubAiCounterGrowth {
  const delta = currentValue - baselineValue;

  return Object.freeze({
    currentValue,
    baselineValue,
    delta,
    perDayDelta: delta / intervalDays,
    direction:
      delta > 0 ? "increase" : delta < 0 ? "decrease" : "unchanged",
  });
}

function result(
  input: GithubAiGrowthCalculationInput,
  status: GithubAiGrowthStatus,
  current: ValidatedObservation | null,
  baseline: ValidatedObservation | null,
  intervalDays: number | null,
  stars: GithubAiCounterGrowth,
  forks: GithubAiCounterGrowth,
): GithubAiRepositoryGrowthResult {
  return Object.freeze({
    githubRepositoryId: input.classification.githubRepositoryId,
    semanticContractVersion:
      GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION,
    classifierVersion: GITHUB_AI_CLASSIFIER_V1_VERSION,
    taxonomyVersion: input.classification.taxonomyVersion,
    primaryCategory: input.classification.primaryCategory,
    analysisDate: input.analysisDate,
    sourceCoverage: input.sourceCoverage,
    status,
    currentObservationDate: current?.observationDate ?? null,
    baselineObservationDate: baseline?.observationDate ?? null,
    intervalDays,
    stars,
    forks,
    currentOpenIssues: current?.metrics.openIssues ?? null,
    rankingGrowthAvailable: status === "available",
  });
}

export function calculateGithubAiRepositoryGrowth(
  input: GithubAiGrowthCalculationInput,
): GithubAiRepositoryGrowthResult {
  if (typeof input !== "object" || input === null) {
    return invalidInput();
  }

  validateClassification(input.classification);

  const analysisDateEpoch = parseUtcDate(input.analysisDate);
  const firstSeenAtEpoch = parseTimestamp(input.repositoryFirstSeenAt);
  const firstSeenDate = utcDate(firstSeenAtEpoch);

  if (
    (input.sourceCoverage !== "complete" &&
      input.sourceCoverage !== "partial") ||
    firstSeenDate > input.analysisDate
  ) {
    invalidInput();
  }

  const observations = validateObservations(
    input.metricsHistory,
    input.classification.githubRepositoryId,
  );
  const current = latestObservation(
    observations,
    ({ observationDate }) => observationDate === input.analysisDate,
  );
  const baseline = latestObservation(
    observations,
    ({ observationDate }) => observationDate < input.analysisDate,
  );

  if (current === null) {
    return result(
      input,
      input.sourceCoverage === "partial"
        ? "partial_coverage"
        : "missing_current",
      null,
      baseline,
      null,
      unknownCounter(null, baseline?.metrics.stars ?? null),
      unknownCounter(null, baseline?.metrics.forks ?? null),
    );
  }

  if (baseline === null) {
    return result(
      input,
      firstSeenDate === input.analysisDate
        ? "first_observation"
        : "missing_baseline",
      current,
      null,
      null,
      unknownCounter(current.metrics.stars, null),
      unknownCounter(current.metrics.forks, null),
    );
  }

  const baselineDateEpoch = parseUtcDate(baseline.observationDate);
  const intervalDays =
    (analysisDateEpoch - baselineDateEpoch) / millisecondsPerDay;

  if (!Number.isSafeInteger(intervalDays) || intervalDays <= 0) {
    invalidInput();
  }

  const stars = calculatedCounter(
    current.metrics.stars,
    baseline.metrics.stars,
    intervalDays,
  );
  const forks = calculatedCounter(
    current.metrics.forks,
    baseline.metrics.forks,
    intervalDays,
  );
  const status =
    stars.direction === "decrease" || forks.direction === "decrease"
      ? "counter_decrease"
      : "available";

  return result(
    input,
    status,
    current,
    baseline,
    intervalDays,
    stars,
    forks,
  );
}
