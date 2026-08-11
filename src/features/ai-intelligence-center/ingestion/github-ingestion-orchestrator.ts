import "server-only";

import {
  GithubAcquisitionPersistenceError,
  GithubAcquisitionPersistenceService,
  type GithubAcquisitionPersistenceResult,
} from "@/features/ai-intelligence-center/ingestion/github-acquisition-persistence-service";
import {
  GithubRepositoryFetchError,
  GithubRepositoryFetchService,
  type GithubRepositoryFetchRequest,
  type GithubRepositoryFetchResult,
} from "@/features/ai-intelligence-center/ingestion/github-repository-fetch-service";
import {
  createGithubIngestionRun,
  findGithubIngestionRunById,
  markGithubIngestionRunFailed,
  markGithubIngestionRunSucceeded,
  type GithubIngestionRunCompletionInput,
  type GithubIngestionRunCreateInput,
  type GithubIngestionRunFailureInput,
} from "@/features/ai-intelligence-center/repositories/github-ingestion-run-repository";
import { sanitizeFailureText } from "@/features/ai-intelligence-center/security/credential-sanitizer";

type IngestionRunRecord = {
  id: string;
  status: string;
  finished_at: string | null;
};

type IngestionDependencies = {
  createRun(input: GithubIngestionRunCreateInput): Promise<IngestionRunRecord>;
  markRunSucceeded(
    runId: string,
    input: GithubIngestionRunCompletionInput,
  ): Promise<IngestionRunRecord>;
  markRunFailed(
    runId: string,
    input: GithubIngestionRunFailureInput,
  ): Promise<IngestionRunRecord>;
  findRun(runId: string): Promise<IngestionRunRecord | null>;
  fetchService: Pick<GithubRepositoryFetchService, "fetchRepositories">;
  persistenceService: Pick<GithubAcquisitionPersistenceService, "persist">;
  now(): Date;
};

type IngestionStage =
  | "fetch"
  | "persistence"
  | "success-finalization";

type IngestionProgress = {
  requestsCount: number;
  candidatesCount: number;
  uniqueRepositoriesCount: number;
  updatedRepositoriesCount: number;
  rateLimitRemaining: number | null;
  rateLimitResetAt: string | null;
};

type ClassifiedFailure = {
  code: GithubIngestionErrorCode;
  sourceCode: string;
  summary: string;
};

export type GithubIngestionRequest = {
  scheduledFor: string;
  repositorySearch: GithubRepositoryFetchRequest;
};

export type GithubIngestionSuccess = {
  runId: string;
  status: "succeeded";
  scheduledFor: string;
  startedAt: string;
  finishedAt: string;
  requestsCount: number;
  candidatesCount: number;
  uniqueRepositoriesCount: number;
  updatedRepositoriesCount: number;
  metricsPersistedCount: number;
  rateLimitRemaining: number | null;
  rateLimitResetAt: string | null;
};

export type GithubIngestionErrorCode =
  | "GITHUB_INGESTION_CONFIGURATION_ERROR"
  | "GITHUB_INGESTION_RUN_CREATION_FAILED"
  | "GITHUB_INGESTION_RUN_NOT_STARTABLE"
  | "GITHUB_INGESTION_FETCH_FAILED"
  | "GITHUB_INGESTION_PERSISTENCE_FAILED"
  | "GITHUB_INGESTION_RUN_FINALIZATION_FAILED"
  | "GITHUB_INGESTION_UNEXPECTED_FAILED";

const ingestionErrorMessages: Record<GithubIngestionErrorCode, string> = {
  GITHUB_INGESTION_CONFIGURATION_ERROR:
    "GitHub ingestion configuration is invalid.",
  GITHUB_INGESTION_RUN_CREATION_FAILED:
    "GitHub ingestion run could not be created.",
  GITHUB_INGESTION_RUN_NOT_STARTABLE:
    "GitHub ingestion run cannot be started.",
  GITHUB_INGESTION_FETCH_FAILED: "GitHub ingestion fetch failed.",
  GITHUB_INGESTION_PERSISTENCE_FAILED:
    "GitHub ingestion persistence failed.",
  GITHUB_INGESTION_RUN_FINALIZATION_FAILED:
    "GitHub ingestion run could not be finalized.",
  GITHUB_INGESTION_UNEXPECTED_FAILED: "GitHub ingestion failed.",
};

const failedFinalizationMaxAttempts = 3;

export class GithubIngestionError extends Error {
  readonly code: GithubIngestionErrorCode;
  readonly runId: string | null;
  readonly sourceCode: string | null;
  readonly recoveryRequired: boolean;

  constructor(
    code: GithubIngestionErrorCode,
    options: {
      runId?: string;
      sourceCode?: string;
      recoveryRequired?: boolean;
    } = {},
  ) {
    super(ingestionErrorMessages[code]);
    this.name = "GithubIngestionError";
    this.code = code;
    this.runId = options.runId ?? null;
    this.sourceCode = options.sourceCode ?? null;
    this.recoveryRequired = options.recoveryRequired ?? false;
  }
}

function defaultDependencies(): IngestionDependencies {
  return {
    createRun: createGithubIngestionRun,
    markRunSucceeded: markGithubIngestionRunSucceeded,
    markRunFailed: markGithubIngestionRunFailed,
    findRun: findGithubIngestionRunById,
    fetchService: new GithubRepositoryFetchService(),
    persistenceService: new GithubAcquisitionPersistenceService(),
    now: () => new Date(),
  };
}

function normalizeTimestamp(value: unknown, errorCode: GithubIngestionErrorCode) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new GithubIngestionError(errorCode);
  }

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    throw new GithubIngestionError(errorCode);
  }

  return date.toISOString();
}

function currentTimestamp(
  now: () => Date,
  errorCode: GithubIngestionErrorCode,
) {
  let value: Date;

  try {
    value = now();
  } catch {
    throw new GithubIngestionError(errorCode);
  }

  if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
    throw new GithubIngestionError(errorCode);
  }

  return value.toISOString();
}

function terminalTimestamp(now: () => Date, startedAt: string) {
  try {
    return currentTimestamp(now, "GITHUB_INGESTION_UNEXPECTED_FAILED");
  } catch {
    return startedAt;
  }
}

function isValidRunId(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isCompletedRun(
  run: IngestionRunRecord,
  status: "succeeded" | "failed",
): run is IngestionRunRecord & {
  status: "succeeded" | "failed";
  finished_at: string;
} {
  return (
    isValidRunId(run.id) &&
    run.status === status &&
    typeof run.finished_at === "string" &&
    run.finished_at.trim().length > 0 &&
    Number.isFinite(Date.parse(run.finished_at))
  );
}

function isTerminalRun(run: IngestionRunRecord): run is IngestionRunRecord & {
  status: "succeeded" | "partial" | "failed";
  finished_at: string;
} {
  return (
    isValidRunId(run.id) &&
    (run.status === "succeeded" ||
      run.status === "partial" ||
      run.status === "failed") &&
    typeof run.finished_at === "string" &&
    run.finished_at.trim().length > 0 &&
    Number.isFinite(Date.parse(run.finished_at))
  );
}

function createProgress(): IngestionProgress {
  return {
    requestsCount: 0,
    candidatesCount: 0,
    uniqueRepositoriesCount: 0,
    updatedRepositoriesCount: 0,
    rateLimitRemaining: null,
    rateLimitResetAt: null,
  };
}

function applyFetchProgress(
  progress: IngestionProgress,
  result: GithubRepositoryFetchResult,
) {
  progress.candidatesCount = result.repositories.length;
  progress.uniqueRepositoriesCount = new Set(
    result.repositories.map(
      ({ repository }) => repository.githubRepositoryId,
    ),
  ).size;
  progress.rateLimitRemaining = result.rateLimit.remaining;
  progress.rateLimitResetAt = result.rateLimit.resetAt;
}

function applyPersistenceProgress(
  progress: IngestionProgress,
  result: GithubAcquisitionPersistenceResult,
) {
  progress.updatedRepositoriesCount = result.repositoriesPersisted;
}

function completionInput(
  progress: IngestionProgress,
  finishedAt: string,
): GithubIngestionRunCompletionInput {
  return {
    finished_at: finishedAt,
    requests_count: progress.requestsCount,
    candidates_count: progress.candidatesCount,
    unique_repositories_count: progress.uniqueRepositoriesCount,
    updated_repositories_count: progress.updatedRepositoriesCount,
    ranked_repositories_count: 0,
    rate_limit_remaining: progress.rateLimitRemaining,
    rate_limit_reset_at: progress.rateLimitResetAt,
  };
}

function classifyFailure(
  error: unknown,
  stage: IngestionStage,
  progress: IngestionProgress,
): ClassifiedFailure {
  if (stage === "fetch" && error instanceof GithubRepositoryFetchError) {
    progress.rateLimitRemaining = error.rateLimit?.remaining ?? null;
    progress.rateLimitResetAt = error.rateLimit?.resetAt ?? null;

    return {
      code: "GITHUB_INGESTION_FETCH_FAILED",
      sourceCode: error.code,
      summary: error.message,
    };
  }

  if (
    stage === "persistence" &&
    error instanceof GithubAcquisitionPersistenceError
  ) {
    progress.updatedRepositoriesCount = error.repositoriesPersisted;

    return {
      code: "GITHUB_INGESTION_PERSISTENCE_FAILED",
      sourceCode: error.code,
      summary: error.message,
    };
  }

  if (stage === "success-finalization") {
    return {
      code: "GITHUB_INGESTION_RUN_FINALIZATION_FAILED",
      sourceCode: "GITHUB_INGESTION_SUCCESS_FINALIZATION_FAILED",
      summary: ingestionErrorMessages.GITHUB_INGESTION_RUN_FINALIZATION_FAILED,
    };
  }

  return {
    code: "GITHUB_INGESTION_UNEXPECTED_FAILED",
    sourceCode: "GITHUB_INGESTION_UNEXPECTED_FAILED",
    summary: ingestionErrorMessages.GITHUB_INGESTION_UNEXPECTED_FAILED,
  };
}

function failureInput(
  progress: IngestionProgress,
  finishedAt: string,
  failure: ClassifiedFailure,
): GithubIngestionRunFailureInput {
  return {
    ...completionInput(progress, finishedAt),
    failure_code: failure.sourceCode,
    failure_summary:
      sanitizeFailureText(failure.summary, 500) ??
      ingestionErrorMessages.GITHUB_INGESTION_UNEXPECTED_FAILED,
  };
}

async function readTerminalRun(
  dependencies: IngestionDependencies,
  runId: string,
) {
  try {
    const run = await dependencies.findRun(runId);
    return run !== null && isTerminalRun(run) ? run : null;
  } catch {
    return null;
  }
}

async function finalizeRunAsFailed(
  dependencies: IngestionDependencies,
  runId: string,
  input: GithubIngestionRunFailureInput,
) {
  for (let attempt = 0; attempt < failedFinalizationMaxAttempts; attempt += 1) {
    try {
      const failedRun = await dependencies.markRunFailed(runId, input);

      if (isTerminalRun(failedRun)) {
        return failedRun;
      }
    } catch {
      // A rejected write can still have committed, so terminal state is read back.
    }

    const confirmedRun = await readTerminalRun(dependencies, runId);

    if (confirmedRun !== null) {
      return confirmedRun;
    }
  }

  return null;
}

export class GithubIngestionOrchestrator {
  private readonly dependencies: IngestionDependencies;

  constructor(dependencies: IngestionDependencies = defaultDependencies()) {
    this.dependencies = dependencies;
  }

  async ingest(request: GithubIngestionRequest): Promise<GithubIngestionSuccess> {
    const scheduledFor = normalizeTimestamp(
      request.scheduledFor,
      "GITHUB_INGESTION_CONFIGURATION_ERROR",
    );
    const startedAt = currentTimestamp(
      this.dependencies.now,
      "GITHUB_INGESTION_CONFIGURATION_ERROR",
    );
    let run: IngestionRunRecord;

    try {
      run = await this.dependencies.createRun({
        scheduled_for: scheduledFor,
        started_at: startedAt,
      });
    } catch {
      throw new GithubIngestionError(
        "GITHUB_INGESTION_RUN_CREATION_FAILED",
      );
    }

    if (
      !isValidRunId(run.id) ||
      run.status !== "running" ||
      run.finished_at !== null
    ) {
      throw new GithubIngestionError("GITHUB_INGESTION_RUN_NOT_STARTABLE", {
        runId: isValidRunId(run.id) ? run.id : undefined,
      });
    }

    const progress = createProgress();
    let stage: IngestionStage = "fetch";
    let metricsPersistedCount = 0;

    try {
      progress.requestsCount = 1;
      const fetched = await this.dependencies.fetchService.fetchRepositories(
        request.repositorySearch,
      );
      applyFetchProgress(progress, fetched);

      stage = "persistence";
      const persisted = await this.dependencies.persistenceService.persist(
        fetched.repositories,
      );
      applyPersistenceProgress(progress, persisted);
      metricsPersistedCount = persisted.metricsPersisted;

      stage = "success-finalization";
      const finishedAt = terminalTimestamp(this.dependencies.now, startedAt);
      const completedRun = await this.dependencies.markRunSucceeded(
        run.id,
        completionInput(progress, finishedAt),
      );

      if (!isCompletedRun(completedRun, "succeeded")) {
        throw new GithubIngestionError(
          "GITHUB_INGESTION_RUN_FINALIZATION_FAILED",
          { runId: run.id },
        );
      }

      return {
        runId: run.id,
        status: "succeeded",
        scheduledFor,
        startedAt,
        finishedAt: completedRun.finished_at,
        requestsCount: progress.requestsCount,
        candidatesCount: progress.candidatesCount,
        uniqueRepositoriesCount: progress.uniqueRepositoriesCount,
        updatedRepositoriesCount: progress.updatedRepositoriesCount,
        metricsPersistedCount,
        rateLimitRemaining: progress.rateLimitRemaining,
        rateLimitResetAt: progress.rateLimitResetAt,
      };
    } catch (error) {
      const failure = classifyFailure(error, stage, progress);
      const finishedAt = terminalTimestamp(this.dependencies.now, startedAt);
      const failedRun = await finalizeRunAsFailed(
        this.dependencies,
        run.id,
        failureInput(progress, finishedAt, failure),
      );

      if (failedRun === null) {
        throw new GithubIngestionError(
          "GITHUB_INGESTION_RUN_FINALIZATION_FAILED",
          {
            runId: run.id,
            sourceCode: failure.sourceCode,
            recoveryRequired: true,
          },
        );
      }

      if (!isCompletedRun(failedRun, "failed")) {
        throw new GithubIngestionError(
          "GITHUB_INGESTION_RUN_FINALIZATION_FAILED",
          { runId: run.id, sourceCode: failure.sourceCode },
        );
      }

      throw new GithubIngestionError(failure.code, {
        runId: run.id,
        sourceCode: failure.sourceCode,
      });
    }
  }
}
