import "server-only";

import {
  createGithubAiPublicationManifest,
  type GithubAiPublicationManifest,
} from "@/features/ai-intelligence-center/intelligence/manifest/github-ai-publication-manifest";
import type { GithubAiRankingSnapshot } from "@/features/ai-intelligence-center/intelligence/snapshot/github-ai-ranking-snapshot";
import type {
  NormalizedGithubRepository,
  NormalizedGithubRepositoryMetrics,
} from "@/features/ai-intelligence-center/ingestion/github-repository-domain";
import {
  persistGithubAiSourceArtifact,
  type GithubAiSourceArtifactPersistenceResult,
} from "@/features/ai-intelligence-center/repositories/github-source-artifact-repository";
import {
  GithubAiDailyPipelineSchedulerRuntime,
  GithubAiSchedulerRuntimeError,
  type GithubAiSchedulerClaimedExecutionContext,
  type GithubAiSchedulerCompletedExecutionContext,
  type GithubAiSchedulerRunningExecutionContext,
} from "@/features/ai-intelligence-center/services/github-daily-pipeline-scheduler-runtime";
import {
  acquireGithubIntelligenceSource,
  GithubSourceAdapterError,
  type GithubSourceAdapterRequest,
  type GithubSourceAdapterResult,
} from "@/features/ai-intelligence-center/sources/github-source-adapter";

export const GITHUB_AI_PIPELINE_EXECUTION_V1_VERSION =
  "github-ai-pipeline-execution-v1" as const;
export const GITHUB_AI_PIPELINE_EXECUTION_V2_VERSION =
  "github-ai-pipeline-execution-v2" as const;

export type GithubAiPipelineExecutionStep =
  | "claim_validation"
  | "source_acquisition"
  | "source_artifact_persistence"
  | "normalization_validation"
  | "ranking_preparation"
  | "snapshot_manifest_generation"
  | "claim_finalization";

export type GithubAiPipelineExecutionStepStatus =
  | "pending"
  | "completed"
  | "failed";

export type GithubAiPipelineExecutionStepResult = Readonly<{
  step: GithubAiPipelineExecutionStep;
  status: GithubAiPipelineExecutionStepStatus;
}>;

export type GithubAiPipelineExecutionRequest = Readonly<{
  executionContext: GithubAiSchedulerClaimedExecutionContext;
  registryVersion: string;
  profileIds: readonly string[];
  finishedAt: string;
}>;

export type GithubAiPipelineRankingPreparationCandidate = Readonly<{
  sourceOrder: number;
  githubRepositoryId: number;
  repository: Readonly<
    Omit<NormalizedGithubRepository, "githubTopics"> & {
      githubTopics: readonly string[];
    }
  >;
  currentMetrics: Readonly<NormalizedGithubRepositoryMetrics>;
  matchedProfileIds: readonly string[];
}>;

export type GithubAiPipelineRankingPreparation = Readonly<{
  executionId: string;
  claimId: string;
  fencingGeneration: number;
  attempt: number;
  registryVersion: string;
  analysisAt: string;
  analysisDate: string;
  coverageStatus: "complete" | "partial";
  candidates: readonly GithubAiPipelineRankingPreparationCandidate[];
}>;

export type GithubAiPipelineSnapshotGenerator = Readonly<{
  generateSnapshot(
    preparation: GithubAiPipelineRankingPreparation,
  ): Promise<GithubAiRankingSnapshot>;
}>;

export type GithubAiPipelineExecutionResult = Readonly<{
  pipelineVersion: typeof GITHUB_AI_PIPELINE_EXECUTION_V2_VERSION;
  execution: GithubAiSchedulerCompletedExecutionContext;
  source: Readonly<{
    identifier: GithubSourceAdapterResult["sourceIdentifier"];
    adapterVersion: GithubSourceAdapterResult["sourceAdapterVersion"];
    registryVersion: GithubSourceAdapterResult["registryVersion"];
    coverageStatus: GithubSourceAdapterResult["coverageStatus"];
    acquisitionSummary: GithubSourceAdapterResult["acquisitionSummary"];
    rateLimitSnapshot: GithubSourceAdapterResult["rateLimitSnapshot"];
    safeStatistics: GithubSourceAdapterResult["safeStatistics"];
  }>;
  sourceArtifact: Readonly<{
    id: string;
    artifactVersion: string;
    sourceVersion: string;
    payloadDigest: string;
    collectedAt: string;
    executionContextReference: string;
  }>;
  preparation: GithubAiPipelineRankingPreparation;
  snapshot: GithubAiRankingSnapshot;
  manifest: GithubAiPublicationManifest;
  steps: readonly GithubAiPipelineExecutionStepResult[];
}>;

export type GithubAiPipelineExecutionErrorCode =
  | "GITHUB_AI_PIPELINE_INVALID_INPUT"
  | "GITHUB_AI_PIPELINE_CLAIM_VALIDATION_FAILED"
  | "GITHUB_AI_PIPELINE_SOURCE_ACQUISITION_FAILED"
  | "GITHUB_AI_PIPELINE_SOURCE_ARTIFACT_PERSISTENCE_FAILED"
  | "GITHUB_AI_PIPELINE_NORMALIZATION_FAILED"
  | "GITHUB_AI_PIPELINE_RANKING_PREPARATION_FAILED"
  | "GITHUB_AI_PIPELINE_SNAPSHOT_GENERATION_FAILED"
  | "GITHUB_AI_PIPELINE_MANIFEST_GENERATION_FAILED"
  | "GITHUB_AI_PIPELINE_CLAIM_FINALIZATION_FAILED";

const errorMessages: Record<GithubAiPipelineExecutionErrorCode, string> = {
  GITHUB_AI_PIPELINE_INVALID_INPUT:
    "GitHub AI Pipeline Execution input is invalid.",
  GITHUB_AI_PIPELINE_CLAIM_VALIDATION_FAILED:
    "GitHub AI Pipeline Execution Claim validation failed.",
  GITHUB_AI_PIPELINE_SOURCE_ACQUISITION_FAILED:
    "GitHub AI Pipeline source acquisition failed.",
  GITHUB_AI_PIPELINE_SOURCE_ARTIFACT_PERSISTENCE_FAILED:
    "GitHub AI Pipeline Source Artifact persistence failed.",
  GITHUB_AI_PIPELINE_NORMALIZATION_FAILED:
    "GitHub AI Pipeline normalized source validation failed.",
  GITHUB_AI_PIPELINE_RANKING_PREPARATION_FAILED:
    "GitHub AI Pipeline ranking preparation failed.",
  GITHUB_AI_PIPELINE_SNAPSHOT_GENERATION_FAILED:
    "GitHub AI Pipeline Snapshot generation failed.",
  GITHUB_AI_PIPELINE_MANIFEST_GENERATION_FAILED:
    "GitHub AI Pipeline Manifest generation failed.",
  GITHUB_AI_PIPELINE_CLAIM_FINALIZATION_FAILED:
    "GitHub AI Pipeline Claim finalization failed.",
};

export class GithubAiPipelineExecutionError extends Error {
  readonly code: GithubAiPipelineExecutionErrorCode;
  readonly executionId: string | null;
  readonly claimId: string | null;
  readonly failedStep: GithubAiPipelineExecutionStep;
  readonly sourceErrorCode: string | null;
  readonly recoveryRequired: boolean;
  readonly steps: readonly GithubAiPipelineExecutionStepResult[];

  constructor(
    code: GithubAiPipelineExecutionErrorCode,
    options: Readonly<{
      executionId?: string;
      claimId?: string;
      failedStep: GithubAiPipelineExecutionStep;
      sourceErrorCode?: string;
      recoveryRequired?: boolean;
      steps: readonly GithubAiPipelineExecutionStepResult[];
    }>,
  ) {
    super(errorMessages[code]);
    this.name = "GithubAiPipelineExecutionError";
    this.code = code;
    this.executionId = options.executionId ?? null;
    this.claimId = options.claimId ?? null;
    this.failedStep = options.failedStep;
    this.sourceErrorCode = options.sourceErrorCode ?? null;
    this.recoveryRequired = options.recoveryRequired ?? false;
    this.steps = freezeSteps(options.steps);
  }

  toJSON() {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      executionId: this.executionId,
      claimId: this.claimId,
      failedStep: this.failedStep,
      sourceErrorCode: this.sourceErrorCode,
      recoveryRequired: this.recoveryRequired,
      steps: this.steps,
    };
  }
}

type SchedulerRuntimePort = Readonly<{
  startExecution(
    context: GithubAiSchedulerClaimedExecutionContext,
  ): Promise<GithubAiSchedulerRunningExecutionContext>;
  completeExecution(
    context: GithubAiSchedulerRunningExecutionContext,
    input: Readonly<{
      outcome: "succeeded" | "partial";
      finishedAt: string;
      failureCode?: string;
      failureSummary?: string;
    }>,
  ): Promise<GithubAiSchedulerCompletedExecutionContext>;
  failExecution(
    context: GithubAiSchedulerRunningExecutionContext,
    input: Readonly<{
      finishedAt: string;
      failureCode: string;
      failureSummary: string;
    }>,
  ): Promise<unknown>;
}>;

type PipelineExecutionDependencies = Readonly<{
  runtime: SchedulerRuntimePort;
  acquireSource(
    request: GithubSourceAdapterRequest,
  ): Promise<GithubSourceAdapterResult>;
  persistSourceArtifact(
    source: GithubSourceAdapterResult,
  ): Promise<GithubAiSourceArtifactPersistenceResult>;
  createManifest(
    snapshot: GithubAiRankingSnapshot,
  ): GithubAiPublicationManifest;
}>;

const orderedSteps: readonly GithubAiPipelineExecutionStep[] = Object.freeze([
  "claim_validation",
  "source_acquisition",
  "source_artifact_persistence",
  "normalization_validation",
  "ranking_preparation",
  "snapshot_manifest_generation",
  "claim_finalization",
]);
const requestFields = new Set([
  "executionContext",
  "registryVersion",
  "profileIds",
  "finishedAt",
]);
const digestPattern = /^[a-f0-9]{64}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasExactFields(value: Record<string, unknown>, fields: Set<string>) {
  const keys = Object.keys(value);
  return keys.length === fields.size && keys.every((key) => fields.has(key));
}

function normalizedTimestamp(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }

  const epoch = Date.parse(value);
  return Number.isFinite(epoch) && new Date(epoch).toISOString() === value
    ? value
    : null;
}

function createSteps(): GithubAiPipelineExecutionStepResult[] {
  return orderedSteps.map((step) => ({ step, status: "pending" }));
}

function freezeSteps(
  steps: readonly GithubAiPipelineExecutionStepResult[],
) {
  return Object.freeze(
    steps.map((step) => Object.freeze({ ...step })),
  );
}

function updateStep(
  steps: GithubAiPipelineExecutionStepResult[],
  step: GithubAiPipelineExecutionStep,
  status: GithubAiPipelineExecutionStepStatus,
) {
  const index = steps.findIndex((candidate) => candidate.step === step);

  if (index >= 0) {
    steps[index] = { step, status };
  }
}

function invalidInput(steps: readonly GithubAiPipelineExecutionStepResult[]): never {
  throw new GithubAiPipelineExecutionError(
    "GITHUB_AI_PIPELINE_INVALID_INPUT",
    { failedStep: "claim_validation", steps },
  );
}

function normalizeRequest(
  request: GithubAiPipelineExecutionRequest,
  steps: readonly GithubAiPipelineExecutionStepResult[],
) {
  if (
    !isRecord(request) ||
    !hasExactFields(request, requestFields) ||
    !isRecord(request.executionContext) ||
    request.executionContext.state !== "claimed" ||
    request.executionContext.executionId !== request.executionContext.claimId ||
    typeof request.registryVersion !== "string" ||
    request.registryVersion.length === 0 ||
    request.registryVersion.length > 100 ||
    !Array.isArray(request.profileIds) ||
    request.profileIds.length === 0 ||
    new Set(request.profileIds).size !== request.profileIds.length ||
    request.profileIds.some(
      (profileId) =>
        typeof profileId !== "string" ||
        profileId.length === 0 ||
        profileId.length > 100,
    )
  ) {
    return invalidInput(steps);
  }

  const finishedAt = normalizedTimestamp(request.finishedAt);

  if (
    finishedAt === null ||
    Date.parse(finishedAt) < Date.parse(request.executionContext.startedAt)
  ) {
    return invalidInput(steps);
  }

  return Object.freeze({
    executionContext: request.executionContext,
    registryVersion: request.registryVersion,
    profileIds: Object.freeze([...request.profileIds]),
    finishedAt,
  });
}

function pipelineError(
  code: GithubAiPipelineExecutionErrorCode,
  context: Readonly<{ executionId: string; claimId: string }>,
  failedStep: GithubAiPipelineExecutionStep,
  steps: GithubAiPipelineExecutionStepResult[],
  options: Readonly<{
    sourceErrorCode?: string;
    recoveryRequired?: boolean;
  }> = {},
) {
  updateStep(steps, failedStep, "failed");
  return new GithubAiPipelineExecutionError(code, {
    executionId: context.executionId,
    claimId: context.claimId,
    failedStep,
    sourceErrorCode: options.sourceErrorCode,
    recoveryRequired: options.recoveryRequired,
    steps,
  });
}

function normalizeCandidates(
  source: GithubSourceAdapterResult,
  registryVersion: string,
  requestedProfileIds: readonly string[],
  context: GithubAiSchedulerRunningExecutionContext,
) {
  if (
    source.registryVersion !== registryVersion ||
    source.executionMetadata.executionId !== context.executionId ||
    source.analysisContext.scheduledFor !== context.scheduledFor ||
    source.analysisContext.analysisAt !== context.scheduledFor ||
    source.analysisContext.analysisDate !== context.scheduledFor.slice(0, 10)
  ) {
    throw new Error("SOURCE_CONTEXT_MISMATCH");
  }

  const requestedProfiles = new Set(requestedProfileIds);
  const repositoryIds = new Set<number>();

  return Object.freeze(
    source.repositoryCandidates.map((candidate, sourceOrder) => {
      if (
        !Number.isSafeInteger(candidate.githubRepositoryId) ||
        candidate.githubRepositoryId <= 0 ||
        candidate.githubRepositoryId !== candidate.repository.githubRepositoryId ||
        candidate.githubRepositoryId !== candidate.currentMetrics.githubRepositoryId ||
        candidate.currentMetrics.observedAt !== context.scheduledFor ||
        repositoryIds.has(candidate.githubRepositoryId) ||
        !Array.isArray(candidate.matchedProfileIds) ||
        candidate.matchedProfileIds.length === 0 ||
        new Set(candidate.matchedProfileIds).size !==
          candidate.matchedProfileIds.length ||
        candidate.matchedProfileIds.some(
          (profileId) => !requestedProfiles.has(profileId),
        )
      ) {
        throw new Error("SOURCE_CANDIDATE_INVALID");
      }

      repositoryIds.add(candidate.githubRepositoryId);
      return Object.freeze({
        sourceOrder,
        githubRepositoryId: candidate.githubRepositoryId,
        repository: Object.freeze({
          ...candidate.repository,
          githubTopics: Object.freeze([...candidate.repository.githubTopics]),
        }),
        currentMetrics: Object.freeze({ ...candidate.currentMetrics }),
        matchedProfileIds: Object.freeze([...candidate.matchedProfileIds]),
      });
    }),
  );
}

function createPreparation(
  source: GithubSourceAdapterResult,
  context: GithubAiSchedulerRunningExecutionContext,
  candidates: readonly GithubAiPipelineRankingPreparationCandidate[],
): GithubAiPipelineRankingPreparation {
  if (
    source.registryVersion.length === 0 ||
    source.acquisitionSummary.uniqueRepositoriesCount !== candidates.length ||
    source.coverageStatus !== "complete" && source.coverageStatus !== "partial"
  ) {
    throw new Error("RANKING_PREPARATION_INVALID");
  }

  return Object.freeze({
    executionId: context.executionId,
    claimId: context.claimId,
    fencingGeneration: context.fencingGeneration,
    attempt: context.attempt,
    registryVersion: source.registryVersion,
    analysisAt: source.analysisContext.analysisAt,
    analysisDate: source.analysisContext.analysisDate,
    coverageStatus: source.coverageStatus,
    candidates,
  });
}

function validateSnapshot(
  snapshot: GithubAiRankingSnapshot,
  preparation: GithubAiPipelineRankingPreparation,
) {
  if (
    !isRecord(snapshot) ||
    snapshot.searchProfileRegistryVersion !== preparation.registryVersion ||
    snapshot.analysisAt !== preparation.analysisAt ||
    snapshot.analysisDate !== preparation.analysisDate ||
    snapshot.coverageStatus !== preparation.coverageStatus ||
    snapshot.candidateCount !== preparation.candidates.length ||
    !digestPattern.test(snapshot.snapshotDigest) ||
    !digestPattern.test(snapshot.inputDigest)
  ) {
    throw new Error("SNAPSHOT_MISMATCH");
  }
}

function validateManifest(
  manifest: GithubAiPublicationManifest,
  snapshot: GithubAiRankingSnapshot,
) {
  if (
    manifest.snapshotDigest !== snapshot.snapshotDigest ||
    manifest.inputDigest !== snapshot.inputDigest ||
    manifest.snapshotVersion !== snapshot.snapshotVersion ||
    manifest.searchProfileRegistryVersion !==
      snapshot.searchProfileRegistryVersion ||
    manifest.analysisAt !== snapshot.analysisAt ||
    manifest.analysisDate !== snapshot.analysisDate ||
    manifest.coverageStatus !== snapshot.coverageStatus ||
    manifest.publicationStatus !== snapshot.publicationEligibility.status ||
    (snapshot.coverageStatus === "partial" &&
      manifest.publicationStatus !== "shadow_only")
  ) {
    throw new Error("MANIFEST_MISMATCH");
  }
}

function sourceSummary(source: GithubSourceAdapterResult) {
  return Object.freeze({
    identifier: source.sourceIdentifier,
    adapterVersion: source.sourceAdapterVersion,
    registryVersion: source.registryVersion,
    coverageStatus: source.coverageStatus,
    acquisitionSummary: source.acquisitionSummary,
    rateLimitSnapshot: source.rateLimitSnapshot,
    safeStatistics: source.safeStatistics,
  });
}

function failureCodeForStep(step: GithubAiPipelineExecutionStep) {
  return `PIPELINE_${step.toUpperCase()}_FAILED`;
}

export class GithubAiPipelineExecutionService {
  private readonly snapshotGenerator: GithubAiPipelineSnapshotGenerator;
  private readonly dependencies: PipelineExecutionDependencies;

  constructor(
    snapshotGenerator: GithubAiPipelineSnapshotGenerator,
    dependencies: Partial<PipelineExecutionDependencies> = {},
  ) {
    const runtime = new GithubAiDailyPipelineSchedulerRuntime();
    this.snapshotGenerator = snapshotGenerator;
    this.dependencies = {
      runtime,
      acquireSource: acquireGithubIntelligenceSource,
      persistSourceArtifact: persistGithubAiSourceArtifact,
      createManifest: createGithubAiPublicationManifest,
      ...dependencies,
    };
  }

  private async finalizeFailure(
    context: GithubAiSchedulerRunningExecutionContext,
    finishedAt: string,
    failedStep: GithubAiPipelineExecutionStep,
    steps: GithubAiPipelineExecutionStepResult[],
    sourceErrorCode?: string,
    errorCode?: GithubAiPipelineExecutionErrorCode,
  ): Promise<never> {
    const manifestFailure =
      errorCode === "GITHUB_AI_PIPELINE_MANIFEST_GENERATION_FAILED";

    try {
      await this.dependencies.runtime.failExecution(context, {
        finishedAt,
        failureCode: manifestFailure
          ? "PIPELINE_MANIFEST_GENERATION_FAILED"
          : failureCodeForStep(failedStep),
        failureSummary: manifestFailure
          ? "GitHub AI Pipeline Manifest generation failed."
          : `GitHub AI Pipeline ${failedStep} failed.`,
      });
    } catch (error) {
      updateStep(steps, "claim_finalization", "failed");
      const recoveryRequired =
        error instanceof GithubAiSchedulerRuntimeError &&
        error.recoveryRequired;
      throw pipelineError(
        "GITHUB_AI_PIPELINE_CLAIM_FINALIZATION_FAILED",
        context,
        "claim_finalization",
        steps,
        { sourceErrorCode, recoveryRequired },
      );
    }

    updateStep(steps, "claim_finalization", "completed");
    throw pipelineError(
      errorCode ??
        (failedStep === "source_acquisition"
          ? "GITHUB_AI_PIPELINE_SOURCE_ACQUISITION_FAILED"
          : failedStep === "source_artifact_persistence"
            ? "GITHUB_AI_PIPELINE_SOURCE_ARTIFACT_PERSISTENCE_FAILED"
            : failedStep === "normalization_validation"
              ? "GITHUB_AI_PIPELINE_NORMALIZATION_FAILED"
              : failedStep === "ranking_preparation"
                ? "GITHUB_AI_PIPELINE_RANKING_PREPARATION_FAILED"
                : failedStep === "snapshot_manifest_generation"
                  ? "GITHUB_AI_PIPELINE_SNAPSHOT_GENERATION_FAILED"
                  : "GITHUB_AI_PIPELINE_CLAIM_FINALIZATION_FAILED"),
      context,
      failedStep,
      steps,
      { sourceErrorCode },
    );
  }

  async execute(
    input: GithubAiPipelineExecutionRequest,
  ): Promise<GithubAiPipelineExecutionResult> {
    const steps = createSteps();
    const request = normalizeRequest(input, steps);
    let active: GithubAiSchedulerRunningExecutionContext;

    try {
      active = await this.dependencies.runtime.startExecution(
        request.executionContext,
      );
      updateStep(steps, "claim_validation", "completed");
    } catch (error) {
      throw pipelineError(
        "GITHUB_AI_PIPELINE_CLAIM_VALIDATION_FAILED",
        request.executionContext,
        "claim_validation",
        steps,
        {
          recoveryRequired:
            error instanceof GithubAiSchedulerRuntimeError &&
            error.recoveryRequired,
        },
      );
    }

    let source: GithubSourceAdapterResult;

    try {
      source = await this.dependencies.acquireSource({
        registryVersion: request.registryVersion,
        profileIds: request.profileIds,
        analysisContext: {
          scheduledFor: active.scheduledFor,
          analysisAt: active.scheduledFor,
          analysisDate: active.scheduledFor.slice(0, 10),
        },
        executionMetadata: { executionId: active.executionId },
      });
      updateStep(steps, "source_acquisition", "completed");
    } catch (error) {
      return this.finalizeFailure(
        active,
        request.finishedAt,
        "source_acquisition",
        steps,
        error instanceof GithubSourceAdapterError ? error.code : undefined,
      );
    }

    let sourceArtifact: GithubAiSourceArtifactPersistenceResult;

    try {
      sourceArtifact = await this.dependencies.persistSourceArtifact(source);
      updateStep(steps, "source_artifact_persistence", "completed");
    } catch {
      return this.finalizeFailure(
        active,
        request.finishedAt,
        "source_artifact_persistence",
        steps,
      );
    }

    let candidates: readonly GithubAiPipelineRankingPreparationCandidate[];

    try {
      candidates = normalizeCandidates(
        source,
        request.registryVersion,
        request.profileIds,
        active,
      );
      updateStep(steps, "normalization_validation", "completed");
    } catch {
      return this.finalizeFailure(
        active,
        request.finishedAt,
        "normalization_validation",
        steps,
      );
    }

    let preparation: GithubAiPipelineRankingPreparation;

    try {
      preparation = createPreparation(source, active, candidates);
      updateStep(steps, "ranking_preparation", "completed");
    } catch {
      return this.finalizeFailure(
        active,
        request.finishedAt,
        "ranking_preparation",
        steps,
      );
    }

    let snapshot: GithubAiRankingSnapshot;
    let manifest: GithubAiPublicationManifest;

    try {
      snapshot = await this.snapshotGenerator.generateSnapshot(preparation);
      validateSnapshot(snapshot, preparation);
    } catch {
      return this.finalizeFailure(
        active,
        request.finishedAt,
        "snapshot_manifest_generation",
        steps,
      );
    }

    try {
      manifest = this.dependencies.createManifest(snapshot);
      validateManifest(manifest, snapshot);
      updateStep(steps, "snapshot_manifest_generation", "completed");
    } catch {
      return this.finalizeFailure(
        active,
        request.finishedAt,
        "snapshot_manifest_generation",
        steps,
        undefined,
        "GITHUB_AI_PIPELINE_MANIFEST_GENERATION_FAILED",
      );
    }

    let completed: GithubAiSchedulerCompletedExecutionContext;

    try {
      completed = await this.dependencies.runtime.completeExecution(active, {
        outcome: source.acquisitionSummary.outcome,
        finishedAt: request.finishedAt,
        ...(source.acquisitionSummary.outcome === "partial"
          ? {
              failureCode: "PIPELINE_PARTIAL_COVERAGE",
              failureSummary:
                "GitHub AI Pipeline completed with partial coverage.",
            }
          : {}),
      });
      updateStep(steps, "claim_finalization", "completed");
    } catch (error) {
      throw pipelineError(
        "GITHUB_AI_PIPELINE_CLAIM_FINALIZATION_FAILED",
        active,
        "claim_finalization",
        steps,
        {
          recoveryRequired:
            error instanceof GithubAiSchedulerRuntimeError &&
            error.recoveryRequired,
        },
      );
    }

    return Object.freeze({
      pipelineVersion: GITHUB_AI_PIPELINE_EXECUTION_V2_VERSION,
      execution: completed,
      source: sourceSummary(source),
      sourceArtifact: Object.freeze({
        id: sourceArtifact.record.id,
        artifactVersion: sourceArtifact.artifact.artifactVersion,
        sourceVersion: sourceArtifact.artifact.sourceVersion,
        payloadDigest: sourceArtifact.artifact.payloadDigest,
        collectedAt: sourceArtifact.artifact.collectedAt,
        executionContextReference:
          sourceArtifact.artifact.executionContextReference,
      }),
      preparation,
      snapshot,
      manifest,
      steps: freezeSteps(steps),
    });
  }
}
