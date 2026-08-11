import "server-only";

import {
  findGithubIngestionRunById,
  markGithubIngestionRunFailed,
  type GithubIngestionRunFailureInput,
} from "@/features/ai-intelligence-center/repositories/github-ingestion-run-repository";
import { sanitizeFailureText } from "@/features/ai-intelligence-center/security/credential-sanitizer";

type IngestionRunRecord = {
  id: string;
  status: string;
  finished_at: string | null;
};

type RecoveryDependencies = {
  findRun(runId: string): Promise<IngestionRunRecord | null>;
  markRunFailed(
    runId: string,
    input: GithubIngestionRunFailureInput,
  ): Promise<IngestionRunRecord>;
};

type TerminalRunStatus = "succeeded" | "partial" | "failed";

export type GithubIngestionRunRecoveryRequest = {
  runId: string;
  failureSummary: string;
  finishedAt: string;
};

export type GithubIngestionRunRecoveryResult = {
  runId: string;
  status: TerminalRunStatus;
  finishedAt: string;
  recovered: boolean;
};

export type GithubIngestionRunRecoveryErrorCode =
  | "GITHUB_INGESTION_RECOVERY_CONFIGURATION_ERROR"
  | "GITHUB_INGESTION_RECOVERY_READ_FAILED"
  | "GITHUB_INGESTION_RECOVERY_RUN_NOT_FOUND"
  | "GITHUB_INGESTION_RECOVERY_STATE_INVALID"
  | "GITHUB_INGESTION_RECOVERY_FINALIZATION_FAILED";

const recoveryErrorMessages: Record<
  GithubIngestionRunRecoveryErrorCode,
  string
> = {
  GITHUB_INGESTION_RECOVERY_CONFIGURATION_ERROR:
    "GitHub ingestion recovery configuration is invalid.",
  GITHUB_INGESTION_RECOVERY_READ_FAILED:
    "GitHub ingestion recovery could not read the run.",
  GITHUB_INGESTION_RECOVERY_RUN_NOT_FOUND:
    "GitHub ingestion recovery run was not found.",
  GITHUB_INGESTION_RECOVERY_STATE_INVALID:
    "GitHub ingestion recovery found an invalid run state.",
  GITHUB_INGESTION_RECOVERY_FINALIZATION_FAILED:
    "GitHub ingestion recovery could not finalize the run.",
};

const recoveryFailureCode = "GITHUB_INGESTION_FINALIZATION_RECOVERY";
const maxFailureSummaryLength = 500;
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class GithubIngestionRunRecoveryError extends Error {
  readonly code: GithubIngestionRunRecoveryErrorCode;
  readonly runId: string | null;
  readonly recoveryRequired: boolean;

  constructor(
    code: GithubIngestionRunRecoveryErrorCode,
    options: { runId?: string; recoveryRequired?: boolean } = {},
  ) {
    super(recoveryErrorMessages[code]);
    this.name = "GithubIngestionRunRecoveryError";
    this.code = code;
    this.runId = options.runId ?? null;
    this.recoveryRequired = options.recoveryRequired ?? false;
  }
}

const defaultDependencies: RecoveryDependencies = {
  findRun: findGithubIngestionRunById,
  markRunFailed: markGithubIngestionRunFailed,
};

function normalizeRequest(request: GithubIngestionRunRecoveryRequest) {
  if (
    typeof request !== "object" ||
    request === null ||
    typeof request.runId !== "string" ||
    !uuidPattern.test(request.runId)
  ) {
    throw new GithubIngestionRunRecoveryError(
      "GITHUB_INGESTION_RECOVERY_CONFIGURATION_ERROR",
    );
  }

  const finishedAt =
    typeof request.finishedAt === "string"
      ? new Date(request.finishedAt)
      : new Date(Number.NaN);
  const failureSummary = sanitizeFailureText(
    request.failureSummary,
    maxFailureSummaryLength,
  );

  if (!Number.isFinite(finishedAt.getTime()) || failureSummary === null) {
    throw new GithubIngestionRunRecoveryError(
      "GITHUB_INGESTION_RECOVERY_CONFIGURATION_ERROR",
      { runId: request.runId },
    );
  }

  return {
    runId: request.runId,
    failureSummary,
    finishedAt: finishedAt.toISOString(),
  };
}

function toTerminalResult(
  run: IngestionRunRecord,
  expectedRunId: string,
  recovered: boolean,
): GithubIngestionRunRecoveryResult | null {
  if (
    run.id !== expectedRunId ||
    (run.status !== "succeeded" &&
      run.status !== "partial" &&
      run.status !== "failed") ||
    typeof run.finished_at !== "string" ||
    run.finished_at.trim().length === 0 ||
    !Number.isFinite(Date.parse(run.finished_at))
  ) {
    return null;
  }

  return {
    runId: run.id,
    status: run.status,
    finishedAt: new Date(run.finished_at).toISOString(),
    recovered,
  };
}

function isRecoverableRunningRun(run: IngestionRunRecord, runId: string) {
  return run.id === runId && run.status === "running" && run.finished_at === null;
}

export class GithubIngestionRunRecoveryService {
  private readonly dependencies: RecoveryDependencies;

  constructor(dependencies: RecoveryDependencies = defaultDependencies) {
    this.dependencies = dependencies;
  }

  async recover(
    request: GithubIngestionRunRecoveryRequest,
  ): Promise<GithubIngestionRunRecoveryResult> {
    const normalized = normalizeRequest(request);
    let initialRun: IngestionRunRecord | null;

    try {
      initialRun = await this.dependencies.findRun(normalized.runId);
    } catch {
      throw new GithubIngestionRunRecoveryError(
        "GITHUB_INGESTION_RECOVERY_READ_FAILED",
        { runId: normalized.runId, recoveryRequired: true },
      );
    }

    if (initialRun === null) {
      throw new GithubIngestionRunRecoveryError(
        "GITHUB_INGESTION_RECOVERY_RUN_NOT_FOUND",
        { runId: normalized.runId },
      );
    }

    const existingTerminal = toTerminalResult(
      initialRun,
      normalized.runId,
      false,
    );

    if (existingTerminal !== null) {
      return existingTerminal;
    }

    if (!isRecoverableRunningRun(initialRun, normalized.runId)) {
      throw new GithubIngestionRunRecoveryError(
        "GITHUB_INGESTION_RECOVERY_STATE_INVALID",
        { runId: normalized.runId, recoveryRequired: true },
      );
    }

    try {
      await this.dependencies.markRunFailed(normalized.runId, {
        finished_at: normalized.finishedAt,
        failure_code: recoveryFailureCode,
        failure_summary: normalized.failureSummary,
      });
    } catch {
      // The transition may have committed before its response failed.
    }

    let confirmedRun: IngestionRunRecord | null;

    try {
      confirmedRun = await this.dependencies.findRun(normalized.runId);
    } catch {
      throw new GithubIngestionRunRecoveryError(
        "GITHUB_INGESTION_RECOVERY_READ_FAILED",
        { runId: normalized.runId, recoveryRequired: true },
      );
    }

    if (confirmedRun !== null) {
      const confirmedTerminal = toTerminalResult(
        confirmedRun,
        normalized.runId,
        confirmedRun.status === "failed",
      );

      if (confirmedTerminal !== null) {
        return confirmedTerminal;
      }
    }

    throw new GithubIngestionRunRecoveryError(
      "GITHUB_INGESTION_RECOVERY_FINALIZATION_FAILED",
      { runId: normalized.runId, recoveryRequired: true },
    );
  }
}

export async function recoverGithubIngestionRunFinalization(
  request: GithubIngestionRunRecoveryRequest,
) {
  return new GithubIngestionRunRecoveryService().recover(request);
}
