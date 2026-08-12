import "server-only";

import {
  GithubBoundedProfileAcquisitionResultError,
  GithubBoundedProfileAcquisitionService,
} from "@/features/ai-intelligence-center/ingestion/github-bounded-profile-acquisition-service";
import type { GithubRateLimitMetadata } from "@/features/ai-intelligence-center/ingestion/github-client";
import {
  evaluateGithubIngestionRun,
  GithubIngestionRunPolicyError,
  type GithubCoverageIncompleteReason,
  type GithubIngestionRunDecision,
  type GithubIngestionRunStatistics,
} from "@/features/ai-intelligence-center/ingestion/github-ingestion-run-policy";
import type {
  GithubMultiProfileAcquisitionRequest,
  GithubMultiProfileAcquisitionResult,
  GithubProfileAcquisitionResult,
  GithubProfileAcquisitionStopReason,
} from "@/features/ai-intelligence-center/ingestion/github-multi-profile-acquisition-service";
import type {
  NormalizedGithubRepository,
  NormalizedGithubRepositoryMetrics,
} from "@/features/ai-intelligence-center/ingestion/github-repository-domain";
import {
  GithubRepositoryFetchError,
} from "@/features/ai-intelligence-center/ingestion/github-repository-fetch-service";
import {
  GithubRepositoryMergeError,
  GithubRepositoryMergeService,
  type GithubRepositoryMergeResult,
  type GithubRepositoryProfileAttribution,
} from "@/features/ai-intelligence-center/ingestion/github-repository-merge-service";
import {
  GithubRunRequestStoppedError,
  type GithubRunRequestStatistics,
} from "@/features/ai-intelligence-center/ingestion/github-run-request-controller";
import {
  GithubSearchProfileRegistryError,
  resolveGithubSearchProfileAcquisition,
  type GithubAiSearchProfileId,
  type GithubAiSearchProfileRegistryVersion,
  type GithubSearchProfileAcquisitionSelection,
} from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry";

export const GITHUB_AI_SOURCE_ADAPTER_V1_VERSION =
  "github-ai-source-adapter-v1" as const;
export const GITHUB_AI_SOURCE_IDENTIFIER = "github-api" as const;

export type GithubSourceAdapterAnalysisContext = Readonly<{
  scheduledFor: string;
  analysisAt: string;
  analysisDate: string;
}>;

export type GithubSourceAdapterExecutionMetadata = Readonly<{
  executionId: string;
}>;

export type GithubSourceAdapterRequest = Readonly<{
  registryVersion: string;
  profileIds: readonly string[];
  analysisContext: GithubSourceAdapterAnalysisContext;
  executionMetadata: GithubSourceAdapterExecutionMetadata;
}>;

export type GithubSourceAdapterProfileSummary = Readonly<{
  profileId: GithubAiSearchProfileId;
  pagesRequested: number;
  candidatesCount: number;
  coverageIncomplete: boolean;
  stopReason: GithubProfileAcquisitionStopReason;
}>;

export type GithubSourceAdapterCandidate = Readonly<{
  githubRepositoryId: number;
  repository: Readonly<
    Omit<NormalizedGithubRepository, "githubTopics"> & {
      githubTopics: readonly string[];
    }
  >;
  currentMetrics: Readonly<NormalizedGithubRepositoryMetrics>;
  selectedFrom: GithubRepositoryProfileAttribution;
  matchedProfileIds: readonly GithubAiSearchProfileId[];
  attributions: readonly GithubRepositoryProfileAttribution[];
}>;

export type GithubSourceAdapterResult = Readonly<{
  sourceIdentifier: typeof GITHUB_AI_SOURCE_IDENTIFIER;
  sourceAdapterVersion: typeof GITHUB_AI_SOURCE_ADAPTER_V1_VERSION;
  registryVersion: GithubAiSearchProfileRegistryVersion;
  analysisContext: GithubSourceAdapterAnalysisContext;
  executionMetadata: GithubSourceAdapterExecutionMetadata;
  acquisitionSummary: Readonly<{
    outcome: "succeeded" | "partial";
    profilesAttempted: number;
    profilesCompleted: number;
    pagesRequested: number;
    candidatesCount: number;
    uniqueRepositoriesCount: number;
    duplicateRepositoriesCount: number;
  }>;
  coverageStatus: "complete" | "partial";
  coverageIncompleteReasons: readonly GithubCoverageIncompleteReason[];
  profiles: readonly GithubSourceAdapterProfileSummary[];
  repositoryCandidates: readonly GithubSourceAdapterCandidate[];
  rateLimitSnapshot: Readonly<GithubRateLimitMetadata> | null;
  safeStatistics: GithubIngestionRunStatistics;
}>;

export type GithubSourceAdapterErrorCode =
  | "GITHUB_SOURCE_ADAPTER_INVALID_INPUT"
  | "GITHUB_SOURCE_ADAPTER_CONFIGURATION_ERROR"
  | "GITHUB_SOURCE_ADAPTER_AUTHENTICATION_ERROR"
  | "GITHUB_SOURCE_ADAPTER_RATE_LIMITED"
  | "GITHUB_SOURCE_ADAPTER_NETWORK_ERROR"
  | "GITHUB_SOURCE_ADAPTER_ACQUISITION_FAILED"
  | "GITHUB_SOURCE_ADAPTER_MERGE_FAILED";

const sourceAdapterErrorMessages: Record<
  GithubSourceAdapterErrorCode,
  string
> = {
  GITHUB_SOURCE_ADAPTER_INVALID_INPUT:
    "GitHub source adapter input is invalid.",
  GITHUB_SOURCE_ADAPTER_CONFIGURATION_ERROR:
    "GitHub source adapter configuration is invalid.",
  GITHUB_SOURCE_ADAPTER_AUTHENTICATION_ERROR:
    "GitHub source adapter authentication failed.",
  GITHUB_SOURCE_ADAPTER_RATE_LIMITED:
    "GitHub source adapter stopped at the GitHub rate limit.",
  GITHUB_SOURCE_ADAPTER_NETWORK_ERROR:
    "GitHub source adapter stopped after a temporary request failure.",
  GITHUB_SOURCE_ADAPTER_ACQUISITION_FAILED:
    "GitHub source adapter acquisition failed.",
  GITHUB_SOURCE_ADAPTER_MERGE_FAILED:
    "GitHub source adapter repository merge failed.",
};

export class GithubSourceAdapterError extends Error {
  readonly code: GithubSourceAdapterErrorCode;
  readonly stopReason: string | null;
  readonly rateLimitSnapshot: Readonly<GithubRateLimitMetadata> | null;
  readonly safeStatistics: GithubRunRequestStatistics;

  constructor(
    code: GithubSourceAdapterErrorCode,
    options: Readonly<{
      stopReason?: string | null;
      rateLimitSnapshot?: Readonly<GithubRateLimitMetadata> | null;
      safeStatistics?: GithubRunRequestStatistics;
    }> = {},
  ) {
    super(sourceAdapterErrorMessages[code]);
    this.name = "GithubSourceAdapterError";
    this.code = code;
    this.stopReason = options.stopReason ?? null;
    this.rateLimitSnapshot = freezeRateLimit(
      options.rateLimitSnapshot ?? null,
    );
    this.safeStatistics = freezeRequestStatistics(
      options.safeStatistics ?? emptyRequestStatistics(),
    );
  }

  toJSON() {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      stopReason: this.stopReason,
      rateLimitSnapshot: this.rateLimitSnapshot,
      safeStatistics: this.safeStatistics,
    };
  }
}

type GithubSourceAcquisitionSession = Readonly<{
  acquire(
    request: GithubMultiProfileAcquisitionRequest,
  ): Promise<GithubMultiProfileAcquisitionResult>;
  getRequestStatistics(): GithubRunRequestStatistics;
}>;

type GithubSourceAdapterDependencies = Readonly<{
  createAcquisitionSession(): GithubSourceAcquisitionSession;
  resolveProfiles(
    request: GithubMultiProfileAcquisitionRequest,
  ): GithubSearchProfileAcquisitionSelection<
    GithubAiSearchProfileRegistryVersion,
    GithubAiSearchProfileId
  >;
  mergeRepositories(
    result: GithubMultiProfileAcquisitionResult,
  ): GithubRepositoryMergeResult;
  evaluateRun(input: Parameters<typeof evaluateGithubIngestionRun>[0]):
    GithubIngestionRunDecision;
}>;

const defaultDependencies: GithubSourceAdapterDependencies = {
  createAcquisitionSession: () =>
    new GithubBoundedProfileAcquisitionService(),
  resolveProfiles: resolveGithubSearchProfileAcquisition,
  mergeRepositories: (result) =>
    new GithubRepositoryMergeService().merge(result),
  evaluateRun: evaluateGithubIngestionRun,
};

const requestFields = new Set([
  "registryVersion",
  "profileIds",
  "analysisContext",
  "executionMetadata",
]);
const analysisContextFields = new Set([
  "scheduledFor",
  "analysisAt",
  "analysisDate",
]);
const executionMetadataFields = new Set(["executionId"]);
const executionIdPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, fields: Set<string>) {
  const keys = Object.keys(value);
  return keys.length === fields.size && keys.every((key) => fields.has(key));
}

function emptyRequestStatistics(): GithubRunRequestStatistics {
  return Object.freeze({
    requestsCount: 0,
    retryCount: 0,
    totalWaitMs: 0,
    rateLimit: null,
  });
}

function freezeRateLimit(
  value: Readonly<GithubRateLimitMetadata> | null,
): Readonly<GithubRateLimitMetadata> | null {
  return value === null ? null : Object.freeze({ ...value });
}

function isNonNegativeInteger(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}

function freezeRequestStatistics(
  value: GithubRunRequestStatistics,
): GithubRunRequestStatistics {
  if (
    !isRecord(value) ||
    !isNonNegativeInteger(value.requestsCount) ||
    !isNonNegativeInteger(value.retryCount) ||
    !isNonNegativeInteger(value.totalWaitMs) ||
    value.retryCount > value.requestsCount ||
    (value.rateLimit !== null && !isRecord(value.rateLimit))
  ) {
    return emptyRequestStatistics();
  }

  return Object.freeze({
    requestsCount: value.requestsCount,
    retryCount: value.retryCount,
    totalWaitMs: value.totalWaitMs,
    rateLimit: freezeRateLimit(value.rateLimit),
  });
}

function invalidInput(): never {
  throw new GithubSourceAdapterError("GITHUB_SOURCE_ADAPTER_INVALID_INPUT");
}

function normalizeTimestamp(value: unknown) {
  if (typeof value !== "string" || value.trim().length === 0) {
    return invalidInput();
  }

  const timestamp = new Date(value);

  if (
    !Number.isFinite(timestamp.getTime()) ||
    timestamp.toISOString() !== value
  ) {
    return invalidInput();
  }

  return value;
}

function normalizeRequest(input: GithubSourceAdapterRequest) {
  if (
    !isRecord(input) ||
    !hasOnlyKeys(input, requestFields) ||
    !Array.isArray(input.profileIds) ||
    input.profileIds.length === 0 ||
    input.profileIds.some(
      (profileId) =>
        typeof profileId !== "string" ||
        profileId.trim().length === 0 ||
        profileId.length > 100,
    ) ||
    typeof input.registryVersion !== "string" ||
    input.registryVersion.trim().length === 0 ||
    input.registryVersion.length > 100 ||
    !isRecord(input.analysisContext) ||
    !hasOnlyKeys(input.analysisContext, analysisContextFields) ||
    !isRecord(input.executionMetadata) ||
    !hasOnlyKeys(input.executionMetadata, executionMetadataFields) ||
    typeof input.executionMetadata.executionId !== "string" ||
    !executionIdPattern.test(input.executionMetadata.executionId)
  ) {
    return invalidInput();
  }

  const scheduledFor = normalizeTimestamp(
    input.analysisContext.scheduledFor,
  );
  const analysisAt = normalizeTimestamp(input.analysisContext.analysisAt);
  const analysisDate = input.analysisContext.analysisDate;

  if (
    scheduledFor !== analysisAt ||
    typeof analysisDate !== "string" ||
    !datePattern.test(analysisDate) ||
    analysisAt.slice(0, 10) !== analysisDate
  ) {
    return invalidInput();
  }

  return Object.freeze({
    registryVersion: input.registryVersion,
    profileIds: Object.freeze([...input.profileIds]),
    analysisContext: Object.freeze({
      scheduledFor,
      analysisAt,
      analysisDate,
    }),
    executionMetadata: Object.freeze({
      executionId: input.executionMetadata.executionId,
    }),
  });
}

function safeSessionStatistics(
  session: GithubSourceAcquisitionSession | null,
) {
  if (session === null) {
    return emptyRequestStatistics();
  }

  try {
    return freezeRequestStatistics(session.getRequestStatistics());
  } catch {
    return emptyRequestStatistics();
  }
}

function isAuthenticationSourceCode(sourceCode: string | null) {
  return sourceCode === "GITHUB_REPOSITORY_FETCH_AUTHENTICATION_ERROR";
}

function mapAcquisitionError(
  error: unknown,
  statistics: GithubRunRequestStatistics,
): GithubSourceAdapterError {
  if (error instanceof GithubRunRequestStoppedError) {
    if (isAuthenticationSourceCode(error.sourceCode)) {
      return new GithubSourceAdapterError(
        "GITHUB_SOURCE_ADAPTER_AUTHENTICATION_ERROR",
        { stopReason: error.stopReason, safeStatistics: statistics },
      );
    }

    if (
      error.classification === "PRIMARY_RATE_LIMIT" ||
      error.classification === "SECONDARY_RATE_LIMIT"
    ) {
      return new GithubSourceAdapterError(
        "GITHUB_SOURCE_ADAPTER_RATE_LIMITED",
        {
          stopReason: error.stopReason,
          rateLimitSnapshot: statistics.rateLimit,
          safeStatistics: statistics,
        },
      );
    }

    if (
      error.classification === "ATTEMPT_BUDGET_EXHAUSTED" ||
      error.classification === "RETRY_EXHAUSTED" ||
      error.classification === "WAIT_BUDGET_EXHAUSTED"
    ) {
      return new GithubSourceAdapterError(
        "GITHUB_SOURCE_ADAPTER_NETWORK_ERROR",
        { stopReason: error.stopReason, safeStatistics: statistics },
      );
    }
  }

  if (error instanceof GithubRepositoryFetchError) {
    if (error.code === "GITHUB_REPOSITORY_FETCH_AUTHENTICATION_ERROR") {
      return new GithubSourceAdapterError(
        "GITHUB_SOURCE_ADAPTER_AUTHENTICATION_ERROR",
        { safeStatistics: statistics },
      );
    }

    if (error.code === "GITHUB_REPOSITORY_FETCH_RATE_LIMITED") {
      return new GithubSourceAdapterError(
        "GITHUB_SOURCE_ADAPTER_RATE_LIMITED",
        {
          rateLimitSnapshot: error.rateLimit,
          safeStatistics: statistics,
        },
      );
    }

    if (error.retryable) {
      return new GithubSourceAdapterError(
        "GITHUB_SOURCE_ADAPTER_NETWORK_ERROR",
        { safeStatistics: statistics },
      );
    }
  }

  return new GithubSourceAdapterError(
    "GITHUB_SOURCE_ADAPTER_ACQUISITION_FAILED",
    { safeStatistics: statistics },
  );
}

function validateAcquisitionResult(
  result: GithubMultiProfileAcquisitionResult,
  selection: GithubSearchProfileAcquisitionSelection<
    GithubAiSearchProfileRegistryVersion,
    GithubAiSearchProfileId
  >,
) {
  const expectedProfileIds = selection.profiles.map(({ id }) => id);
  const actualProfileIds = result.profiles.map(({ profileId }) => profileId);

  if (
    result.registryVersion !== selection.registryVersion ||
    result.scheduledFor !== selection.scheduledFor ||
    result.profilesAttempted !== expectedProfileIds.length ||
    result.profiles.length !== expectedProfileIds.length ||
    result.pagesRequested !==
      result.profiles.reduce(
        (total, profile) => total + profile.pagesRequested,
        0,
      ) ||
    result.candidatesCount !== result.candidates.length ||
    expectedProfileIds.some(
      (profileId, index) => actualProfileIds[index] !== profileId,
    ) ||
    result.profiles.some(
      (profile) =>
        profile.pagesRequested !== profile.pages.length ||
        profile.candidatesCount !== profile.candidates.length,
    ) ||
    result.candidates.some(
      (candidate) => !expectedProfileIds.includes(candidate.profileId),
    )
  ) {
    throw new GithubBoundedProfileAcquisitionResultError();
  }
}

function coverageReasons(
  profiles: readonly GithubProfileAcquisitionResult[],
  coverageIncomplete: boolean,
) {
  const reasons = new Set<GithubCoverageIncompleteReason>();

  for (const profile of profiles) {
    if (profile.pages.some(({ incompleteResults }) => incompleteResults)) {
      reasons.add("GITHUB_SEARCH_INCOMPLETE_RESULTS");
    }

    if (profile.stopReason === "PROFILE_PAGE_LIMIT_REACHED") {
      reasons.add("PROFILE_PAGE_LIMIT_REACHED");
    }

    if (profile.stopReason === "PROFILE_RESULT_LIMIT_REACHED") {
      reasons.add("PROFILE_RESULT_LIMIT_REACHED");
    }

    if (profile.coverageIncomplete && reasons.size === 0) {
      reasons.add("GITHUB_SEARCH_INCOMPLETE_RESULTS");
    }
  }

  if (coverageIncomplete && reasons.size === 0) {
    reasons.add("GITHUB_SEARCH_INCOMPLETE_RESULTS");
  }

  return Object.freeze([...reasons]);
}

function freezeAttribution(
  attribution: GithubRepositoryProfileAttribution,
) {
  return Object.freeze({ ...attribution });
}

function freezeCandidate(
  repository: GithubRepositoryMergeResult["repositories"][number],
): GithubSourceAdapterCandidate {
  return Object.freeze({
    githubRepositoryId: repository.githubRepositoryId,
    repository: Object.freeze({
      ...repository.snapshot.repository,
      githubTopics: Object.freeze([
        ...repository.snapshot.repository.githubTopics,
      ]),
    }),
    currentMetrics: Object.freeze({ ...repository.snapshot.metrics }),
    selectedFrom: freezeAttribution(repository.selectedFrom),
    matchedProfileIds: Object.freeze([...repository.matchedProfileIds]),
    attributions: Object.freeze(
      repository.attributions.map(freezeAttribution),
    ),
  });
}

function freezeProfileSummary(
  profile: GithubProfileAcquisitionResult,
): GithubSourceAdapterProfileSummary {
  return Object.freeze({
    profileId: profile.profileId,
    pagesRequested: profile.pagesRequested,
    candidatesCount: profile.candidatesCount,
    coverageIncomplete: profile.coverageIncomplete,
    stopReason: profile.stopReason,
  });
}

function buildResult(
  request: ReturnType<typeof normalizeRequest>,
  acquisition: GithubMultiProfileAcquisitionResult,
  merged: GithubRepositoryMergeResult,
  decision: GithubIngestionRunDecision,
): GithubSourceAdapterResult {
  if (
    decision.outcome === "failed" ||
    decision.statistics.registryVersion !== acquisition.registryVersion
  ) {
    throw new GithubSourceAdapterError(
      "GITHUB_SOURCE_ADAPTER_ACQUISITION_FAILED",
    );
  }

  return Object.freeze({
    sourceIdentifier: GITHUB_AI_SOURCE_IDENTIFIER,
    sourceAdapterVersion: GITHUB_AI_SOURCE_ADAPTER_V1_VERSION,
    registryVersion: acquisition.registryVersion,
    analysisContext: request.analysisContext,
    executionMetadata: request.executionMetadata,
    acquisitionSummary: Object.freeze({
      outcome: decision.outcome,
      profilesAttempted: decision.statistics.profilesAttempted,
      profilesCompleted: decision.statistics.profilesCompleted,
      pagesRequested: decision.statistics.pagesRequested,
      candidatesCount: decision.statistics.candidatesCount,
      uniqueRepositoriesCount:
        decision.statistics.uniqueRepositoriesCount,
      duplicateRepositoriesCount:
        decision.statistics.duplicateRepositoriesCount,
    }),
    coverageStatus:
      decision.coverage === "complete" ? "complete" : "partial",
    coverageIncompleteReasons: decision.coverageIncompleteReasons,
    profiles: Object.freeze(acquisition.profiles.map(freezeProfileSummary)),
    repositoryCandidates: Object.freeze(
      merged.repositories.map(freezeCandidate),
    ),
    rateLimitSnapshot: freezeRateLimit(decision.statistics.rateLimit),
    safeStatistics: decision.statistics,
  });
}

export class GithubSourceAdapter {
  private readonly dependencies: GithubSourceAdapterDependencies;

  constructor(
    dependencies: Partial<GithubSourceAdapterDependencies> = {},
  ) {
    this.dependencies = { ...defaultDependencies, ...dependencies };
  }

  async acquire(
    input: GithubSourceAdapterRequest,
  ): Promise<GithubSourceAdapterResult> {
    const request = normalizeRequest(input);
    let selection: ReturnType<
      GithubSourceAdapterDependencies["resolveProfiles"]
    >;

    try {
      selection = this.dependencies.resolveProfiles({
        scheduledFor: request.analysisContext.scheduledFor,
        registryVersion: request.registryVersion,
        profileIds: request.profileIds,
      });
    } catch (error) {
      if (error instanceof GithubSearchProfileRegistryError) {
        throw new GithubSourceAdapterError(
          "GITHUB_SOURCE_ADAPTER_CONFIGURATION_ERROR",
        );
      }

      throw new GithubSourceAdapterError(
        "GITHUB_SOURCE_ADAPTER_CONFIGURATION_ERROR",
      );
    }

    let session: GithubSourceAcquisitionSession | null = null;
    let acquisition: GithubMultiProfileAcquisitionResult;

    try {
      session = this.dependencies.createAcquisitionSession();
      acquisition = await session.acquire({
        scheduledFor: selection.scheduledFor,
        registryVersion: selection.registryVersion,
        profileIds: selection.profiles.map(({ id }) => id),
      });
      validateAcquisitionResult(acquisition, selection);
    } catch (error) {
      if (error instanceof GithubSourceAdapterError) {
        throw error;
      }

      throw mapAcquisitionError(error, safeSessionStatistics(session));
    }

    const requestStatistics = safeSessionStatistics(session);
    let merged: GithubRepositoryMergeResult;

    try {
      merged = this.dependencies.mergeRepositories(acquisition);
    } catch (error) {
      if (error instanceof GithubRepositoryMergeError) {
        throw new GithubSourceAdapterError(
          "GITHUB_SOURCE_ADAPTER_MERGE_FAILED",
          { safeStatistics: requestStatistics },
        );
      }

      throw new GithubSourceAdapterError(
        "GITHUB_SOURCE_ADAPTER_MERGE_FAILED",
        { safeStatistics: requestStatistics },
      );
    }

    const reasons = coverageReasons(
      acquisition.profiles,
      acquisition.coverageIncomplete,
    );
    let decision: GithubIngestionRunDecision;

    try {
      decision = this.dependencies.evaluateRun({
        statistics: {
          registryVersion: acquisition.registryVersion,
          profilesAttempted: acquisition.profilesAttempted,
          profilesCompleted: acquisition.profiles.length,
          pagesRequested: acquisition.pagesRequested,
          requestsCount: requestStatistics.requestsCount,
          retryCount: requestStatistics.retryCount,
          candidatesCount: merged.candidatesCount,
          uniqueRepositoriesCount: merged.uniqueRepositoriesCount,
          updatedRepositoriesCount: 0,
          metricsPersistedCount: 0,
          rateLimit: requestStatistics.rateLimit,
        },
        coverageIncompleteReasons: reasons,
      });
    } catch (error) {
      if (error instanceof GithubIngestionRunPolicyError) {
        throw new GithubSourceAdapterError(
          "GITHUB_SOURCE_ADAPTER_ACQUISITION_FAILED",
          { safeStatistics: requestStatistics },
        );
      }

      throw new GithubSourceAdapterError(
        "GITHUB_SOURCE_ADAPTER_ACQUISITION_FAILED",
        { safeStatistics: requestStatistics },
      );
    }

    return buildResult(request, acquisition, merged, decision);
  }
}

export async function acquireGithubIntelligenceSource(
  request: GithubSourceAdapterRequest,
) {
  return new GithubSourceAdapter().acquire(request);
}
