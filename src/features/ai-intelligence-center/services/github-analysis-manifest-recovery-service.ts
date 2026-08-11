import "server-only";

import {
  recoverGithubAiAnalysisManifestRecord,
  type GithubAiManifestRecoveryPersistenceInput,
} from "@/features/ai-intelligence-center/repositories/github-analysis-manifest-lifecycle-repository";
import { findGithubAiAnalysisManifestById } from "@/features/ai-intelligence-center/repositories/github-analysis-manifest-repository";
import { sanitizeFailureText } from "@/features/ai-intelligence-center/security/credential-sanitizer";
import type { Database } from "@/lib/supabase/database.types";

type ManifestRow =
  Database["public"]["Tables"]["github_ai_analysis_manifests"]["Row"];

type RecoveryDependencies = Readonly<{
  findManifest(manifestId: string): Promise<ManifestRow | null>;
  recoverManifest(
    input: GithubAiManifestRecoveryPersistenceInput,
  ): Promise<ManifestRow>;
}>;

export type GithubAiAnalysisManifestRecoveryRequest = Readonly<{
  manifestId: string;
  failureSummary: string;
  finishedAt: string;
}>;

export type GithubAiAnalysisManifestRecoveryResult = Readonly<{
  manifestId: string;
  status: "shadow_complete" | "published" | "failed";
  finishedAt: string;
  recovered: boolean;
}>;

export type GithubAiAnalysisManifestRecoveryErrorCode =
  | "GITHUB_AI_MANIFEST_RECOVERY_CONFIGURATION_ERROR"
  | "GITHUB_AI_MANIFEST_RECOVERY_READ_FAILED"
  | "GITHUB_AI_MANIFEST_RECOVERY_NOT_FOUND"
  | "GITHUB_AI_MANIFEST_RECOVERY_STATE_INVALID"
  | "GITHUB_AI_MANIFEST_RECOVERY_FINALIZATION_FAILED";

const recoveryMessages: Record<
  GithubAiAnalysisManifestRecoveryErrorCode,
  string
> = {
  GITHUB_AI_MANIFEST_RECOVERY_CONFIGURATION_ERROR:
    "GitHub AI Manifest recovery configuration is invalid.",
  GITHUB_AI_MANIFEST_RECOVERY_READ_FAILED:
    "GitHub AI Manifest recovery could not read the Manifest.",
  GITHUB_AI_MANIFEST_RECOVERY_NOT_FOUND:
    "GitHub AI Manifest recovery target was not found.",
  GITHUB_AI_MANIFEST_RECOVERY_STATE_INVALID:
    "GitHub AI Manifest recovery found an invalid lifecycle state.",
  GITHUB_AI_MANIFEST_RECOVERY_FINALIZATION_FAILED:
    "GitHub AI Manifest recovery could not confirm finalization.",
};

export class GithubAiAnalysisManifestRecoveryError extends Error {
  readonly code: GithubAiAnalysisManifestRecoveryErrorCode;
  readonly manifestId: string | null;
  readonly recoveryRequired: boolean;

  constructor(
    code: GithubAiAnalysisManifestRecoveryErrorCode,
    options: Readonly<{
      manifestId?: string;
      recoveryRequired?: boolean;
    }> = {},
  ) {
    super(recoveryMessages[code]);
    this.name = "GithubAiAnalysisManifestRecoveryError";
    this.code = code;
    this.manifestId = options.manifestId ?? null;
    this.recoveryRequired = options.recoveryRequired ?? false;
  }
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const recoveryMaxAttempts = 2;

const defaultDependencies: RecoveryDependencies = {
  findManifest: findGithubAiAnalysisManifestById,
  recoverManifest: recoverGithubAiAnalysisManifestRecord,
};

function normalizeRequest(request: GithubAiAnalysisManifestRecoveryRequest) {
  if (
    typeof request !== "object" ||
    request === null ||
    typeof request.manifestId !== "string" ||
    !uuidPattern.test(request.manifestId)
  ) {
    throw new GithubAiAnalysisManifestRecoveryError(
      "GITHUB_AI_MANIFEST_RECOVERY_CONFIGURATION_ERROR",
    );
  }

  const finishedAtEpoch = Date.parse(request.finishedAt);
  const failureSummary = sanitizeFailureText(request.failureSummary, 500);

  if (
    !Number.isFinite(finishedAtEpoch) ||
    new Date(finishedAtEpoch).toISOString() !== request.finishedAt ||
    failureSummary === null
  ) {
    throw new GithubAiAnalysisManifestRecoveryError(
      "GITHUB_AI_MANIFEST_RECOVERY_CONFIGURATION_ERROR",
      { manifestId: request.manifestId },
    );
  }

  return {
    manifestId: request.manifestId.toLowerCase(),
    failureSummary,
    finishedAt: request.finishedAt,
  };
}

function terminalResult(
  manifest: ManifestRow,
  manifestId: string,
  recovered: boolean,
): GithubAiAnalysisManifestRecoveryResult | null {
  if (
    manifest.id !== manifestId ||
    manifest.finished_at === null ||
    !Number.isFinite(Date.parse(manifest.finished_at))
  ) {
    return null;
  }

  const legalFailed =
    manifest.lifecycle_status === "failed" &&
    manifest.published_at === null &&
    manifest.failure_code !== null &&
    manifest.failure_summary !== null;
  const legalShadow =
    manifest.lifecycle_status === "shadow_complete" &&
    manifest.mode === "shadow" &&
    manifest.snapshot_id !== null &&
    manifest.manifest_payload !== null &&
    manifest.published_at === null;
  const legalPublished =
    manifest.lifecycle_status === "published" &&
    manifest.mode === "publish" &&
    manifest.snapshot_id !== null &&
    manifest.manifest_payload !== null &&
    manifest.coverage_status === "complete" &&
    manifest.publication_status === "eligible" &&
    manifest.published_at !== null;

  if (!legalFailed && !legalShadow && !legalPublished) {
    return null;
  }

  return {
    manifestId,
    status: manifest.lifecycle_status as
      | "shadow_complete"
      | "published"
      | "failed",
    finishedAt: new Date(manifest.finished_at).toISOString(),
    recovered: recovered && legalFailed,
  };
}

function isRecoverableRunning(manifest: ManifestRow, manifestId: string) {
  return (
    manifest.id === manifestId &&
    manifest.lifecycle_status === "running" &&
    manifest.snapshot_id === null &&
    manifest.manifest_payload === null &&
    manifest.input_digest === null &&
    manifest.snapshot_digest === null &&
    manifest.finished_at === null &&
    manifest.published_at === null
  );
}

export class GithubAiAnalysisManifestRecoveryService {
  private readonly dependencies: RecoveryDependencies;

  constructor(dependencies: RecoveryDependencies = defaultDependencies) {
    this.dependencies = dependencies;
  }

  async recover(
    request: GithubAiAnalysisManifestRecoveryRequest,
  ): Promise<GithubAiAnalysisManifestRecoveryResult> {
    const normalized = normalizeRequest(request);
    let initial: ManifestRow | null;

    try {
      initial = await this.dependencies.findManifest(normalized.manifestId);
    } catch {
      throw new GithubAiAnalysisManifestRecoveryError(
        "GITHUB_AI_MANIFEST_RECOVERY_READ_FAILED",
        { manifestId: normalized.manifestId, recoveryRequired: true },
      );
    }

    if (initial === null) {
      throw new GithubAiAnalysisManifestRecoveryError(
        "GITHUB_AI_MANIFEST_RECOVERY_NOT_FOUND",
        { manifestId: normalized.manifestId },
      );
    }

    const existingTerminal = terminalResult(initial, normalized.manifestId, false);

    if (existingTerminal) {
      return existingTerminal;
    }

    if (!isRecoverableRunning(initial, normalized.manifestId)) {
      throw new GithubAiAnalysisManifestRecoveryError(
        "GITHUB_AI_MANIFEST_RECOVERY_STATE_INVALID",
        { manifestId: normalized.manifestId, recoveryRequired: true },
      );
    }

    for (let attempt = 0; attempt < recoveryMaxAttempts; attempt += 1) {
      try {
        const transitioned = await this.dependencies.recoverManifest(normalized);
        const result = terminalResult(
          transitioned,
          normalized.manifestId,
          true,
        );

        if (result) {
          return result;
        }
      } catch {
        // A failed response can follow a committed transaction; readback decides.
      }

      let confirmed: ManifestRow | null;

      try {
        confirmed = await this.dependencies.findManifest(normalized.manifestId);
      } catch {
        if (attempt + 1 === recoveryMaxAttempts) {
          throw new GithubAiAnalysisManifestRecoveryError(
            "GITHUB_AI_MANIFEST_RECOVERY_READ_FAILED",
            { manifestId: normalized.manifestId, recoveryRequired: true },
          );
        }

        continue;
      }

      if (confirmed) {
        const result = terminalResult(
          confirmed,
          normalized.manifestId,
          confirmed.lifecycle_status === "failed",
        );

        if (result) {
          return result;
        }

        if (!isRecoverableRunning(confirmed, normalized.manifestId)) {
          throw new GithubAiAnalysisManifestRecoveryError(
            "GITHUB_AI_MANIFEST_RECOVERY_STATE_INVALID",
            { manifestId: normalized.manifestId, recoveryRequired: true },
          );
        }
      }
    }

    throw new GithubAiAnalysisManifestRecoveryError(
      "GITHUB_AI_MANIFEST_RECOVERY_FINALIZATION_FAILED",
      { manifestId: normalized.manifestId, recoveryRequired: true },
    );
  }
}

export async function recoverGithubAiAnalysisManifestFinalization(
  request: GithubAiAnalysisManifestRecoveryRequest,
) {
  return new GithubAiAnalysisManifestRecoveryService().recover(request);
}
