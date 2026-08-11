import "server-only";

import type { GithubRateLimitMetadata } from "@/features/ai-intelligence-center/ingestion/github-client";
import type { GithubRequestStopReason } from "@/features/ai-intelligence-center/ingestion/github-run-request-controller";
import type { GithubAiSearchProfileRegistryVersion } from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry";
import type {
  GithubIngestionRunCompletionInput,
  GithubIngestionRunFailureInput,
} from "@/features/ai-intelligence-center/repositories/github-ingestion-run-repository";

export type GithubIngestionRunOutcome =
  | "succeeded"
  | "partial"
  | "failed";

export type GithubCoverageCompleteness = "complete" | "incomplete";

export type GithubCoverageIncompleteReason =
  | "GITHUB_SEARCH_INCOMPLETE_RESULTS"
  | "PROFILE_PAGE_LIMIT_REACHED"
  | "PROFILE_RESULT_LIMIT_REACHED"
  | "GLOBAL_UNIQUE_RESULT_LIMIT_REACHED"
  | "PROFILE_ACQUISITION_FAILED";

export type GithubIngestionFailureClassification =
  | "NETWORK_TRANSIENT"
  | "PROFILE_DEFINITION"
  | "AUTHENTICATION"
  | "CONFIGURATION"
  | "PRIMARY_RATE_LIMIT"
  | "SECONDARY_RATE_LIMIT"
  | "PERSISTENCE"
  | "UNEXPECTED";

export type GithubIngestionFailureStopReason =
  | GithubRequestStopReason
  | "TRUSTED_PROFILE_DEFINITION_INVALID"
  | "AUTHENTICATION_FAILED"
  | "CONFIGURATION_INVALID"
  | "PERSISTENCE_FAILED"
  | "UNEXPECTED_FAILURE";

type PartialEligibility =
  | "COMPLETED_PROFILE"
  | "UNIQUE_REPOSITORY"
  | "NEVER";

export type GithubIngestionFailureMatrixEntry = Readonly<{
  classification: GithubIngestionFailureClassification;
  partialEligibility: PartialEligibility;
  partialOutcome: GithubIngestionRunOutcome;
  noPartialDataOutcome: "failed";
  failureCode: string;
  failureSummary: string;
  allowedStopReasons: readonly GithubIngestionFailureStopReason[];
}>;

function stopReasons(
  ...reasons: GithubIngestionFailureStopReason[]
): readonly GithubIngestionFailureStopReason[] {
  return Object.freeze(reasons);
}

/**
 * Gate B-6 failure matrix. Entries are immutable and are the source of truth
 * for table-driven outcome tests. Raw upstream errors are intentionally absent.
 */
export const GITHUB_INGESTION_FAILURE_MATRIX = Object.freeze([
  Object.freeze({
    classification: "NETWORK_TRANSIENT",
    partialEligibility: "COMPLETED_PROFILE",
    partialOutcome: "partial",
    noPartialDataOutcome: "failed",
    failureCode: "GITHUB_INGESTION_NETWORK_TRANSIENT_EXHAUSTED",
    failureSummary: "GitHub ingestion stopped after a transient request failure.",
    allowedStopReasons: stopReasons(
      "HTTP_ATTEMPT_BUDGET_EXHAUSTED",
      "RETRY_BUDGET_EXHAUSTED",
      "WAIT_BUDGET_EXHAUSTED",
      "WAIT_INTERRUPTED",
    ),
  }),
  Object.freeze({
    classification: "PROFILE_DEFINITION",
    partialEligibility: "NEVER",
    partialOutcome: "failed",
    noPartialDataOutcome: "failed",
    failureCode: "GITHUB_INGESTION_PROFILE_DEFINITION_ERROR",
    failureSummary: "A trusted GitHub search profile is invalid.",
    allowedStopReasons: stopReasons(
      "TRUSTED_PROFILE_DEFINITION_INVALID",
    ),
  }),
  Object.freeze({
    classification: "AUTHENTICATION",
    partialEligibility: "NEVER",
    partialOutcome: "failed",
    noPartialDataOutcome: "failed",
    failureCode: "GITHUB_INGESTION_AUTHENTICATION_FAILED",
    failureSummary: "GitHub ingestion authentication failed.",
    allowedStopReasons: stopReasons("AUTHENTICATION_FAILED"),
  }),
  Object.freeze({
    classification: "CONFIGURATION",
    partialEligibility: "NEVER",
    partialOutcome: "failed",
    noPartialDataOutcome: "failed",
    failureCode: "GITHUB_INGESTION_CONFIGURATION_ERROR",
    failureSummary: "GitHub ingestion configuration is invalid.",
    allowedStopReasons: stopReasons("CONFIGURATION_INVALID"),
  }),
  Object.freeze({
    classification: "PRIMARY_RATE_LIMIT",
    partialEligibility: "UNIQUE_REPOSITORY",
    partialOutcome: "partial",
    noPartialDataOutcome: "failed",
    failureCode: "GITHUB_INGESTION_PRIMARY_RATE_LIMIT_STOPPED",
    failureSummary: "GitHub ingestion stopped at the primary rate limit.",
    allowedStopReasons: stopReasons(
      "PRIMARY_RATE_LIMIT_RESET_UNAVAILABLE",
      "PRIMARY_RATE_LIMIT_WAIT_BUDGET_EXCEEDED",
    ),
  }),
  Object.freeze({
    classification: "SECONDARY_RATE_LIMIT",
    partialEligibility: "UNIQUE_REPOSITORY",
    partialOutcome: "partial",
    noPartialDataOutcome: "failed",
    failureCode: "GITHUB_INGESTION_SECONDARY_RATE_LIMIT_STOPPED",
    failureSummary: "GitHub ingestion stopped at the secondary rate limit.",
    allowedStopReasons: stopReasons(
      "SECONDARY_RATE_LIMIT_RETRY_AFTER_UNAVAILABLE",
      "SECONDARY_RATE_LIMIT_WAIT_BUDGET_EXCEEDED",
    ),
  }),
  Object.freeze({
    classification: "PERSISTENCE",
    partialEligibility: "NEVER",
    partialOutcome: "failed",
    noPartialDataOutcome: "failed",
    failureCode: "GITHUB_INGESTION_PERSISTENCE_FAILED",
    failureSummary: "GitHub ingestion persistence failed.",
    allowedStopReasons: stopReasons("PERSISTENCE_FAILED"),
  }),
  Object.freeze({
    classification: "UNEXPECTED",
    partialEligibility: "NEVER",
    partialOutcome: "failed",
    noPartialDataOutcome: "failed",
    failureCode: "GITHUB_INGESTION_UNEXPECTED_FAILED",
    failureSummary: "GitHub ingestion failed.",
    allowedStopReasons: stopReasons("UNEXPECTED_FAILURE"),
  }),
] satisfies readonly GithubIngestionFailureMatrixEntry[]);

export type GithubIngestionRunStatisticsInput = Readonly<{
  registryVersion: GithubAiSearchProfileRegistryVersion;
  profilesAttempted: number;
  profilesCompleted: number;
  pagesRequested: number;
  requestsCount: number;
  retryCount: number;
  candidatesCount: number;
  uniqueRepositoriesCount: number;
  updatedRepositoriesCount: number;
  metricsPersistedCount: number;
  rateLimit: Readonly<GithubRateLimitMetadata> | null;
}>;

export type GithubIngestionRunStatistics = Readonly<{
  registryVersion: GithubAiSearchProfileRegistryVersion;
  profilesAttempted: number;
  profilesCompleted: number;
  pagesRequested: number;
  requestsCount: number;
  retryCount: number;
  candidatesCount: number;
  uniqueRepositoriesCount: number;
  duplicateRepositoriesCount: number;
  updatedRepositoriesCount: number;
  metricsPersistedCount: number;
  rankedRepositoriesCount: 0;
  rateLimit: Readonly<GithubRateLimitMetadata> | null;
}>;

export type GithubIngestionFailure = Readonly<{
  classification: GithubIngestionFailureClassification;
  stopReason: GithubIngestionFailureStopReason;
}>;

export type GithubIngestionRunEvaluationInput = Readonly<{
  statistics: GithubIngestionRunStatisticsInput;
  coverageIncompleteReasons?: readonly GithubCoverageIncompleteReason[];
  failure?: GithubIngestionFailure | null;
}>;

export type GithubIngestionRunDecision = Readonly<{
  outcome: GithubIngestionRunOutcome;
  coverage: GithubCoverageCompleteness;
  coverageIncompleteReasons: readonly GithubCoverageIncompleteReason[];
  failureClassification: GithubIngestionFailureClassification | null;
  stopReason: GithubIngestionFailureStopReason | null;
  failureCode: string | null;
  failureSummary: string | null;
  statistics: GithubIngestionRunStatistics;
}>;

export type GithubIngestionRunTerminalInput =
  | Readonly<{
      status: "succeeded";
      input: GithubIngestionRunCompletionInput;
    }>
  | Readonly<{
      status: "partial" | "failed";
      input: GithubIngestionRunFailureInput;
    }>;

export class GithubIngestionRunPolicyError extends Error {
  readonly code = "GITHUB_INGESTION_RUN_POLICY_INVALID_INPUT" as const;

  constructor() {
    super("GitHub ingestion run policy input is invalid.");
    this.name = "GithubIngestionRunPolicyError";
  }
}

function invalidInput(): never {
  throw new GithubIngestionRunPolicyError();
}

function requireNonNegativeInteger(value: number) {
  if (!Number.isSafeInteger(value) || value < 0) {
    invalidInput();
  }
}

function freezeRateLimit(
  rateLimit: Readonly<GithubRateLimitMetadata> | null,
) {
  if (rateLimit === null) {
    return null;
  }

  if (
    (rateLimit.limit !== null &&
      (!Number.isSafeInteger(rateLimit.limit) || rateLimit.limit < 0)) ||
    (rateLimit.remaining !== null &&
      (!Number.isSafeInteger(rateLimit.remaining) ||
        rateLimit.remaining < 0)) ||
    (rateLimit.used !== null &&
      (!Number.isSafeInteger(rateLimit.used) || rateLimit.used < 0)) ||
    (rateLimit.retryAfterSeconds !== null &&
      (!Number.isSafeInteger(rateLimit.retryAfterSeconds) ||
        rateLimit.retryAfterSeconds < 0)) ||
    (rateLimit.resetAt !== null &&
      !Number.isFinite(Date.parse(rateLimit.resetAt)))
  ) {
    invalidInput();
  }

  return Object.freeze({ ...rateLimit });
}

function buildStatistics(
  input: GithubIngestionRunStatisticsInput,
): GithubIngestionRunStatistics {
  const counts = [
    input.profilesAttempted,
    input.profilesCompleted,
    input.pagesRequested,
    input.requestsCount,
    input.retryCount,
    input.candidatesCount,
    input.uniqueRepositoriesCount,
    input.updatedRepositoriesCount,
    input.metricsPersistedCount,
  ];

  counts.forEach(requireNonNegativeInteger);

  if (
    typeof input.registryVersion !== "string" ||
    input.registryVersion.trim().length === 0 ||
    input.profilesAttempted === 0 ||
    input.profilesCompleted > input.profilesAttempted ||
    input.retryCount > input.requestsCount ||
    input.pagesRequested > input.requestsCount ||
    input.uniqueRepositoriesCount > input.candidatesCount ||
    input.updatedRepositoriesCount > input.uniqueRepositoriesCount ||
    input.metricsPersistedCount > input.updatedRepositoriesCount
  ) {
    invalidInput();
  }

  return Object.freeze({
    ...input,
    duplicateRepositoriesCount:
      input.candidatesCount - input.uniqueRepositoriesCount,
    rankedRepositoriesCount: 0,
    rateLimit: freezeRateLimit(input.rateLimit),
  });
}

function freezeCoverageReasons(
  reasons: readonly GithubCoverageIncompleteReason[],
) {
  if (new Set(reasons).size !== reasons.length) {
    invalidInput();
  }

  return Object.freeze([...reasons]);
}

function matrixEntry(
  failure: GithubIngestionFailure,
): GithubIngestionFailureMatrixEntry {
  const entry = GITHUB_INGESTION_FAILURE_MATRIX.find(
    ({ classification }) => classification === failure.classification,
  );

  if (!entry?.allowedStopReasons.includes(failure.stopReason)) {
    return invalidInput();
  }

  return entry;
}

function eligibleForPartial(
  entry: GithubIngestionFailureMatrixEntry,
  statistics: GithubIngestionRunStatistics,
) {
  if (entry.partialEligibility === "COMPLETED_PROFILE") {
    return statistics.profilesCompleted > 0;
  }

  if (entry.partialEligibility === "UNIQUE_REPOSITORY") {
    return statistics.uniqueRepositoriesCount > 0;
  }

  return false;
}

export function evaluateGithubIngestionRun(
  input: GithubIngestionRunEvaluationInput,
): GithubIngestionRunDecision {
  const statistics = buildStatistics(input.statistics);
  const reasons = freezeCoverageReasons(
    input.coverageIncompleteReasons ?? [],
  );
  const failure = input.failure ?? null;
  const structurallyIncomplete =
    statistics.profilesCompleted !== statistics.profilesAttempted;
  const coverage: GithubCoverageCompleteness =
    failure !== null || structurallyIncomplete || reasons.length > 0
      ? "incomplete"
      : "complete";

  if (failure === null) {
    const isPartial = coverage === "incomplete";

    return Object.freeze({
      outcome: isPartial ? "partial" : "succeeded",
      coverage,
      coverageIncompleteReasons: reasons,
      failureClassification: null,
      stopReason: null,
      failureCode: isPartial
        ? "GITHUB_INGESTION_COVERAGE_INCOMPLETE"
        : null,
      failureSummary: isPartial
        ? "GitHub ingestion coverage is incomplete."
        : null,
      statistics,
    });
  }

  const entry = matrixEntry(failure);
  const outcome = eligibleForPartial(entry, statistics)
    ? entry.partialOutcome
    : entry.noPartialDataOutcome;

  return Object.freeze({
    outcome,
    coverage,
    coverageIncompleteReasons: reasons,
    failureClassification: failure.classification,
    stopReason: failure.stopReason,
    failureCode: entry.failureCode,
    failureSummary: entry.failureSummary,
    statistics,
  });
}

function requireFinishedAt(finishedAt: string) {
  if (
    typeof finishedAt !== "string" ||
    finishedAt.trim().length === 0 ||
    !Number.isFinite(Date.parse(finishedAt))
  ) {
    invalidInput();
  }

  return new Date(finishedAt).toISOString();
}

/** Maps the B-6 semantic contract onto the existing frozen Run API. */
export function toGithubIngestionRunTerminalInput(
  decision: GithubIngestionRunDecision,
  finishedAt: string,
): GithubIngestionRunTerminalInput {
  const statistics = decision.statistics;
  const completion: GithubIngestionRunCompletionInput = {
    finished_at: requireFinishedAt(finishedAt),
    requests_count: statistics.requestsCount,
    candidates_count: statistics.candidatesCount,
    unique_repositories_count: statistics.uniqueRepositoriesCount,
    updated_repositories_count: statistics.updatedRepositoriesCount,
    ranked_repositories_count: 0,
    rate_limit_remaining: statistics.rateLimit?.remaining ?? null,
    rate_limit_reset_at: statistics.rateLimit?.resetAt ?? null,
  };

  if (decision.outcome === "succeeded") {
    return Object.freeze({ status: "succeeded", input: completion });
  }

  if (decision.failureCode === null || decision.failureSummary === null) {
    return invalidInput();
  }

  return Object.freeze({
    status: decision.outcome,
    input: {
      ...completion,
      failure_code: decision.failureCode,
      failure_summary: decision.failureSummary,
    },
  });
}
