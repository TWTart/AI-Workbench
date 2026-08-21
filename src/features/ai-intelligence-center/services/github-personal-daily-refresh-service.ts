import "server-only";

import { GithubAcquisitionPersistenceService } from "@/features/ai-intelligence-center/ingestion/github-acquisition-persistence-service";
import { GITHUB_AI_SEARCH_PROFILE_REGISTRY_V3 } from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry-v3";
import {
  createGithubIngestionRun,
  markGithubIngestionRunFailed,
  markGithubIngestionRunPartial,
  markGithubIngestionRunSucceeded,
} from "@/features/ai-intelligence-center/repositories/github-ingestion-run-repository";
import { persistGithubAiSourceArtifact } from "@/features/ai-intelligence-center/repositories/github-source-artifact-repository";
import {
  GithubAiDailyPipelineSchedulerRuntime,
  GithubAiSchedulerRuntimeError,
} from "@/features/ai-intelligence-center/services/github-daily-pipeline-scheduler-runtime";
import {
  GithubAiIntelligencePersistenceIntegrationError,
  integrateGithubAiIntelligencePersistence,
} from "@/features/ai-intelligence-center/services/github-intelligence-persistence-integration-service";
import { acquireGithubIntelligenceSource } from "@/features/ai-intelligence-center/sources/github-source-adapter";

export const GITHUB_AI_PERSONAL_DAILY_REFRESH_V1_VERSION =
  "github-ai-personal-daily-refresh-v1" as const;

export type GithubAiPersonalDailyRefreshResult = Readonly<{
  refreshVersion: typeof GITHUB_AI_PERSONAL_DAILY_REFRESH_V1_VERSION;
  disposition: "executed" | "already_completed";
  scheduledFor: string;
  claimId: string;
  executionId: string;
  ingestionRunId: string | null;
  coverageStatus: "complete" | "partial" | null;
  lifecycleStatus: "published" | "shadow_complete" | null;
  snapshotId: string | null;
  snapshotDigest: string | null;
  manifestId: string | null;
}>;

export type GithubAiPersonalDailyRefreshErrorCode =
  | "GITHUB_AI_DAILY_REFRESH_INVALID_INPUT"
  | "GITHUB_AI_DAILY_REFRESH_CLAIM_FAILED"
  | "GITHUB_AI_DAILY_REFRESH_ACQUISITION_FAILED"
  | "GITHUB_AI_DAILY_REFRESH_PERSISTENCE_FAILED"
  | "GITHUB_AI_DAILY_REFRESH_PUBLICATION_FAILED"
  | "GITHUB_AI_DAILY_REFRESH_FINALIZATION_FAILED";

const errorMessages: Record<GithubAiPersonalDailyRefreshErrorCode, string> = {
  GITHUB_AI_DAILY_REFRESH_INVALID_INPUT:
    "GitHub AI daily refresh input is invalid.",
  GITHUB_AI_DAILY_REFRESH_CLAIM_FAILED:
    "GitHub AI daily refresh Claim could not be acquired.",
  GITHUB_AI_DAILY_REFRESH_ACQUISITION_FAILED:
    "GitHub AI daily refresh acquisition failed.",
  GITHUB_AI_DAILY_REFRESH_PERSISTENCE_FAILED:
    "GitHub AI daily refresh persistence failed.",
  GITHUB_AI_DAILY_REFRESH_PUBLICATION_FAILED:
    "GitHub AI daily refresh publication failed.",
  GITHUB_AI_DAILY_REFRESH_FINALIZATION_FAILED:
    "GitHub AI daily refresh finalization requires recovery.",
};

export class GithubAiPersonalDailyRefreshError extends Error {
  readonly code: GithubAiPersonalDailyRefreshErrorCode;
  readonly claimId: string | null;
  readonly runId: string | null;
  readonly manifestId: string | null;
  readonly diagnosticCode: string | null;
  readonly recoveryRequired: boolean;

  constructor(
    code: GithubAiPersonalDailyRefreshErrorCode,
    options: Readonly<{
      claimId?: string;
      runId?: string;
      manifestId?: string;
      diagnosticCode?: string;
      recoveryRequired?: boolean;
    }> = {},
  ) {
    super(errorMessages[code]);
    this.name = "GithubAiPersonalDailyRefreshError";
    this.code = code;
    this.claimId = options.claimId ?? null;
    this.runId = options.runId ?? null;
    this.manifestId = options.manifestId ?? null;
    this.diagnosticCode = options.diagnosticCode ?? null;
    this.recoveryRequired = options.recoveryRequired ?? false;
  }

  toJSON() {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      claimId: this.claimId,
      runId: this.runId,
      manifestId: this.manifestId,
      diagnosticCode: this.diagnosticCode,
      recoveryRequired: this.recoveryRequired,
    };
  }
}

type Runtime = Pick<
  GithubAiDailyPipelineSchedulerRuntime,
  | "createExecutionContext"
  | "claimExecution"
  | "startExecution"
  | "completeExecution"
  | "failExecution"
>;

type DailyRefreshDependencies = Readonly<{
  runtime: Runtime;
  acquireSource: typeof acquireGithubIntelligenceSource;
  persistSourceArtifact: typeof persistGithubAiSourceArtifact;
  persistAcquisition: GithubAcquisitionPersistenceService["persist"];
  createRun: typeof createGithubIngestionRun;
  markRunSucceeded: typeof markGithubIngestionRunSucceeded;
  markRunPartial: typeof markGithubIngestionRunPartial;
  markRunFailed: typeof markGithubIngestionRunFailed;
  integratePersistence: typeof integrateGithubAiIntelligencePersistence;
  now(): Date;
}>;

const defaultDependencies = (): DailyRefreshDependencies => {
  const persistence = new GithubAcquisitionPersistenceService();

  return {
    runtime: new GithubAiDailyPipelineSchedulerRuntime(),
    acquireSource: acquireGithubIntelligenceSource,
    persistSourceArtifact: persistGithubAiSourceArtifact,
    persistAcquisition: persistence.persist.bind(persistence),
    createRun: createGithubIngestionRun,
    markRunSucceeded: markGithubIngestionRunSucceeded,
    markRunPartial: markGithubIngestionRunPartial,
    markRunFailed: markGithubIngestionRunFailed,
    integratePersistence: integrateGithubAiIntelligencePersistence,
    now: () => new Date(),
  };
};

const dailySlotPattern = /^\d{4}-\d{2}-\d{2}T00:00:00\.000Z$/;

function requireDailySlot(value: unknown) {
  if (
    typeof value !== "string" ||
    !dailySlotPattern.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString() !== value
  ) {
    throw new GithubAiPersonalDailyRefreshError(
      "GITHUB_AI_DAILY_REFRESH_INVALID_INPUT",
    );
  }

  return value;
}

function now(dependencies: DailyRefreshDependencies) {
  let value: Date;

  try {
    value = dependencies.now();
  } catch {
    throw new GithubAiPersonalDailyRefreshError(
      "GITHUB_AI_DAILY_REFRESH_INVALID_INPUT",
    );
  }

  if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
    throw new GithubAiPersonalDailyRefreshError(
      "GITHUB_AI_DAILY_REFRESH_INVALID_INPUT",
    );
  }

  return value.toISOString();
}

function safeDiagnosticCode(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string" &&
    /^GITHUB_AI_[A-Z0-9_]+$/.test(error.code)
  ) {
    return error.code;
  }

  return undefined;
}

function completionInput(
  source: Awaited<ReturnType<typeof acquireGithubIntelligenceSource>>,
  repositoriesPersisted: number,
  finishedAt: string,
) {
  return {
    finished_at: finishedAt,
    requests_count: source.safeStatistics.requestsCount,
    candidates_count: source.acquisitionSummary.candidatesCount,
    unique_repositories_count:
      source.acquisitionSummary.uniqueRepositoriesCount,
    updated_repositories_count: repositoriesPersisted,
    ranked_repositories_count: 0,
    rate_limit_remaining: source.rateLimitSnapshot?.remaining ?? null,
    rate_limit_reset_at: source.rateLimitSnapshot?.resetAt ?? null,
  };
}

function normalizeDailyObservationTime(
  source: Awaited<ReturnType<typeof acquireGithubIntelligenceSource>>,
) {
  const observedAt = source.analysisContext.analysisAt;

  return Object.freeze({
    ...source,
    repositoryCandidates: Object.freeze(
      source.repositoryCandidates.map((candidate) =>
        Object.freeze({
          ...candidate,
          currentMetrics: Object.freeze({
            ...candidate.currentMetrics,
            observedAt,
          }),
        }),
      ),
    ),
  });
}

function dailyResult(
  result: Omit<GithubAiPersonalDailyRefreshResult, "refreshVersion">,
): GithubAiPersonalDailyRefreshResult {
  return Object.freeze({
    refreshVersion: GITHUB_AI_PERSONAL_DAILY_REFRESH_V1_VERSION,
    ...result,
  });
}

export class GithubAiPersonalDailyRefreshService {
  private readonly dependencies: DailyRefreshDependencies;

  constructor(dependencies: Partial<DailyRefreshDependencies> = {}) {
    this.dependencies = { ...defaultDependencies(), ...dependencies };
  }

  async execute(input: Readonly<{ scheduledFor: string }>) {
    const scheduledFor = requireDailySlot(input?.scheduledFor);
    const triggeredAt = now(this.dependencies);
    const created = this.dependencies.runtime.createExecutionContext({
      scheduledFor,
      triggeredAt,
      startedAt: triggeredAt,
    });
    let claim;

    try {
      claim = await this.dependencies.runtime.claimExecution(created);
    } catch (error) {
      throw new GithubAiPersonalDailyRefreshError(
        "GITHUB_AI_DAILY_REFRESH_CLAIM_FAILED",
        {
          diagnosticCode:
            error instanceof GithubAiSchedulerRuntimeError
              ? error.code
              : safeDiagnosticCode(error),
        },
      );
    }

    if (!claim.acquired) {
      if (claim.existing.state !== "completed") {
        throw new GithubAiPersonalDailyRefreshError(
          "GITHUB_AI_DAILY_REFRESH_CLAIM_FAILED",
          {
            claimId: claim.existing.claimId,
            recoveryRequired:
              claim.existing.state === "recovery_required" ||
              claim.existing.state === "running",
          },
        );
      }

      return dailyResult({
        disposition: "already_completed",
        scheduledFor,
        claimId: claim.existing.claimId,
        executionId: claim.existing.executionId,
        ingestionRunId: null,
        coverageStatus: null,
        lifecycleStatus: null,
        snapshotId: null,
        snapshotDigest: null,
        manifestId: null,
      });
    }

    let active;

    try {
      active = await this.dependencies.runtime.startExecution(claim.context);
    } catch {
      throw new GithubAiPersonalDailyRefreshError(
        "GITHUB_AI_DAILY_REFRESH_CLAIM_FAILED",
        { claimId: claim.context.claimId },
      );
    }

    let run: Awaited<ReturnType<typeof createGithubIngestionRun>> | null = null;
    let source: Awaited<ReturnType<typeof acquireGithubIntelligenceSource>> | null = null;
    let repositoriesPersisted = 0;
    let manifestId: string | undefined;
    let failureCode: GithubAiPersonalDailyRefreshErrorCode =
      "GITHUB_AI_DAILY_REFRESH_ACQUISITION_FAILED";

    try {
      run = await this.dependencies.createRun({
        scheduled_for: scheduledFor,
        started_at: active.startedAt,
      });
      source = normalizeDailyObservationTime(
        await this.dependencies.acquireSource({
          registryVersion: GITHUB_AI_SEARCH_PROFILE_REGISTRY_V3.version,
          profileIds: GITHUB_AI_SEARCH_PROFILE_REGISTRY_V3.profiles.map(
            ({ id }) => id,
          ),
          analysisContext: {
            scheduledFor,
            analysisAt: scheduledFor,
            analysisDate: scheduledFor.slice(0, 10),
          },
          executionMetadata: { executionId: active.executionId },
        }),
      );

      failureCode = "GITHUB_AI_DAILY_REFRESH_PERSISTENCE_FAILED";
      await this.dependencies.persistSourceArtifact(source);
      const persisted = await this.dependencies.persistAcquisition(
        source.repositoryCandidates.map(({ repository, currentMetrics }) => ({
          repository: { ...repository, githubTopics: [...repository.githubTopics] },
          metrics: currentMetrics,
        })),
      );
      repositoriesPersisted = persisted.repositoriesPersisted;
      const ingestionFinishedAt = now(this.dependencies);
      const runCompletion = completionInput(
        source,
        repositoriesPersisted,
        ingestionFinishedAt,
      );

      if (run.status === "running") {
        run =
          source.coverageStatus === "complete"
            ? await this.dependencies.markRunSucceeded(run.id, runCompletion)
            : await this.dependencies.markRunPartial(run.id, {
                ...runCompletion,
                failure_code: "PIPELINE_PARTIAL_COVERAGE",
                failure_summary:
                  "GitHub AI daily refresh completed with partial coverage.",
              });
      }

      failureCode = "GITHUB_AI_DAILY_REFRESH_PUBLICATION_FAILED";
      const publication = await this.dependencies.integratePersistence({
        sourceIngestionRunId: run.id,
        sourceCoverage: source.coverageStatus,
        analysisContext: {
          semanticContractVersion: "github-ai-intelligence-semantics-v1",
          searchProfileRegistryVersion: source.registryVersion,
          taxonomyVersion: "github-ai-taxonomy-v1",
          classifierVersion: "github-ai-classifier-v1",
          growthVersion: "github-ai-intelligence-semantics-v1",
          rankingVersion: "github-ai-ranking-v1",
          algorithmVersion: "github-ai-ranking-v1",
          snapshotVersion: "github-ai-ranking-snapshot-v1",
          manifestVersion: "github-ai-publication-manifest-v1",
          analysisAt: source.analysisContext.analysisAt,
          analysisDate: source.analysisContext.analysisDate,
        },
        lifecycle: {
          startedAt: active.startedAt,
          finishedAt: now(this.dependencies),
        },
        candidates: source.repositoryCandidates.map((candidate) => ({
          repository: {
            ...candidate.repository,
            githubTopics: [...candidate.repository.githubTopics],
          },
          matchedProfileIds: candidate.matchedProfileIds,
          repositoryFirstSeenAt: candidate.repository.githubCreatedAt,
          metricsHistory: [candidate.currentMetrics],
        })),
      });
      manifestId = publication.manifestId;

      const completed = await this.dependencies.runtime.completeExecution(
        active,
        {
          outcome: source.acquisitionSummary.outcome,
          finishedAt: now(this.dependencies),
          ...(source.coverageStatus === "partial"
            ? {
                failureCode: "PIPELINE_PARTIAL_COVERAGE",
                failureSummary:
                  "GitHub AI daily refresh completed with partial coverage.",
              }
            : {}),
        },
      );

      return dailyResult({
        disposition: "executed",
        scheduledFor,
        claimId: completed.claimId,
        executionId: completed.executionId,
        ingestionRunId: run.id,
        coverageStatus: publication.coverageStatus,
        lifecycleStatus: publication.lifecycleStatus,
        snapshotId: publication.snapshotId,
        snapshotDigest: publication.snapshotDigest,
        manifestId: publication.manifestId,
      });
    } catch (error) {
      const finishedAt = now(this.dependencies);
      let recoveryRequired =
        error instanceof GithubAiIntelligencePersistenceIntegrationError &&
        error.recoveryRequired;

      if (error instanceof GithubAiIntelligencePersistenceIntegrationError) {
        manifestId = error.manifestId ?? undefined;
      }

      if (run?.status === "running") {
        try {
          await this.dependencies.markRunFailed(run.id, {
            ...(source
              ? completionInput(source, repositoriesPersisted, finishedAt)
              : {
                  finished_at: finishedAt,
                  requests_count: 0,
                  candidates_count: 0,
                  unique_repositories_count: 0,
                  updated_repositories_count: 0,
                  ranked_repositories_count: 0,
                  rate_limit_remaining: null,
                  rate_limit_reset_at: null,
                }),
            failure_code: failureCode,
            failure_summary: errorMessages[failureCode],
          });
        } catch {
          recoveryRequired = true;
        }
      }

      try {
        await this.dependencies.runtime.failExecution(active, {
          finishedAt,
          failureCode,
          failureSummary: errorMessages[failureCode],
        });
      } catch (finalizationError) {
        recoveryRequired = true;
        void finalizationError;
      }

      throw new GithubAiPersonalDailyRefreshError(
        recoveryRequired
          ? "GITHUB_AI_DAILY_REFRESH_FINALIZATION_FAILED"
          : failureCode,
        {
          claimId: active.claimId,
          runId: run?.id,
          manifestId,
          diagnosticCode: safeDiagnosticCode(error),
          recoveryRequired,
        },
      );
    }
  }
}

export function runGithubAiPersonalDailyRefresh(scheduledFor: string) {
  return new GithubAiPersonalDailyRefreshService().execute({ scheduledFor });
}
