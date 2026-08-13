import { readFileSync } from "node:fs";

import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  GithubAiPublicationManifest,
} from "@/features/ai-intelligence-center/intelligence/manifest/github-ai-publication-manifest";
import type { GithubAiRankingSnapshot } from "@/features/ai-intelligence-center/intelligence/snapshot/github-ai-ranking-snapshot";
import type {
  GithubAiSchedulerClaimedExecutionContext,
  GithubAiSchedulerCompletedExecutionContext,
  GithubAiSchedulerRunningExecutionContext,
} from "@/features/ai-intelligence-center/services/github-daily-pipeline-scheduler-runtime";
import { GithubAiSchedulerRuntimeError } from "@/features/ai-intelligence-center/services/github-daily-pipeline-scheduler-runtime";
import type { GithubAiSourceArtifactPersistenceResult } from "@/features/ai-intelligence-center/repositories/github-source-artifact-repository";
import {
  GithubAiPipelineExecutionError,
  GithubAiPipelineExecutionService,
  type GithubAiPipelineRankingPreparation,
} from "@/features/ai-intelligence-center/services/github-pipeline-execution-service";
import {
  GITHUB_AI_SOURCE_ADAPTER_V1_VERSION,
  GITHUB_AI_SOURCE_IDENTIFIER,
  GithubSourceAdapterError,
  type GithubSourceAdapterResult,
} from "@/features/ai-intelligence-center/sources/github-source-adapter";

vi.mock("server-only", () => ({}));

const registryVersion = "github-ai-search-profiles-v1" as const;
const claimId = "cccccccc-cccc-4ccc-8ccc-000000000001";
const slot = "2026-08-13T00:00:00.000Z";
const triggeredAt = "2026-08-13T00:00:01.000Z";
const startedAt = "2026-08-13T00:00:02.000Z";
const finishedAt = "2026-08-13T00:10:00.000Z";
const snapshotDigest = "a".repeat(64);
const inputDigest = "b".repeat(64);
const sourceArtifactId = "eeeeeeee-eeee-4eee-8eee-000000000001";
const sourceArtifactDigest = "d".repeat(64);

function claimed(): GithubAiSchedulerClaimedExecutionContext {
  return Object.freeze({
    runtimeVersion: "github-ai-scheduler-runtime-v1",
    executionId: claimId,
    claimId,
    scheduledFor: slot,
    triggeredAt,
    startedAt,
    state: "claimed",
    fencingGeneration: 1,
    attempt: 1,
    lastObservedAt: startedAt,
    lifecycle: Object.freeze(["created", "claimed"] as const),
  });
}

function running(): GithubAiSchedulerRunningExecutionContext {
  return Object.freeze({
    ...claimed(),
    state: "running",
    lifecycle: Object.freeze(["created", "claimed", "running"] as const),
  });
}

function completed(
  outcome: "succeeded" | "partial",
): GithubAiSchedulerCompletedExecutionContext {
  return Object.freeze({
    ...running(),
    state: "completed",
    outcome,
    finishedAt,
    lifecycle: Object.freeze([
      "created",
      "claimed",
      "running",
      "completed",
    ] as const),
  });
}

function source(
  options: Readonly<{
    coverage?: "complete" | "partial";
    executionId?: string;
    metricRepositoryId?: number;
  }> = {},
): GithubSourceAdapterResult {
  const coverage = options.coverage ?? "complete";
  const outcome = coverage === "complete" ? "succeeded" : "partial";
  return Object.freeze({
    sourceIdentifier: GITHUB_AI_SOURCE_IDENTIFIER,
    sourceAdapterVersion: GITHUB_AI_SOURCE_ADAPTER_V1_VERSION,
    registryVersion,
    analysisContext: Object.freeze({
      scheduledFor: slot,
      analysisAt: slot,
      analysisDate: "2026-08-13",
    }),
    executionMetadata: Object.freeze({
      executionId: options.executionId ?? claimId,
    }),
    acquisitionSummary: Object.freeze({
      outcome,
      profilesAttempted: 1,
      profilesCompleted: 1,
      pagesRequested: 1,
      candidatesCount: 1,
      uniqueRepositoriesCount: 1,
      duplicateRepositoriesCount: 0,
    }),
    coverageStatus: coverage,
    coverageIncompleteReasons: Object.freeze(
      coverage === "partial"
        ? (["GITHUB_SEARCH_INCOMPLETE_RESULTS"] as const)
        : [],
    ),
    profiles: Object.freeze([
      Object.freeze({
        profileId: "ai-tools" as const,
        pagesRequested: 1,
        candidatesCount: 1,
        coverageIncomplete: coverage === "partial",
        stopReason:
          coverage === "partial"
            ? ("PROFILE_PAGE_LIMIT_REACHED" as const)
            : ("TRUSTED_TOTAL_COUNT_REACHED" as const),
      }),
    ]),
    repositoryCandidates: Object.freeze([
      Object.freeze({
        githubRepositoryId: 101,
        repository: Object.freeze({
          githubRepositoryId: 101,
          ownerLogin: "trusted-owner",
          repositoryName: "trusted-repository",
          fullName: "trusted-owner/trusted-repository",
          htmlUrl: "https://github.com/trusted-owner/trusted-repository",
          description: "Trusted AI repository",
          language: "TypeScript",
          githubTopics: Object.freeze(["ai", "tooling"]),
          licenseSpdx: "MIT",
          isArchived: false,
          isFork: false,
          githubCreatedAt: "2025-01-01T00:00:00.000Z",
          githubUpdatedAt: "2026-08-12T23:00:00.000Z",
          githubPushedAt: "2026-08-12T23:00:00.000Z",
        }),
        currentMetrics: Object.freeze({
          githubRepositoryId: options.metricRepositoryId ?? 101,
          stars: 1000,
          forks: 100,
          openIssues: 10,
          observedAt: slot,
        }),
        selectedFrom: Object.freeze({
          profileId: "ai-tools" as const,
          page: 1,
          itemOrder: 1,
        }),
        matchedProfileIds: Object.freeze(["ai-tools" as const]),
        attributions: Object.freeze([
          Object.freeze({
            profileId: "ai-tools" as const,
            page: 1,
            itemOrder: 1,
          }),
        ]),
      }),
    ]),
    rateLimitSnapshot: null,
    safeStatistics: Object.freeze({
      registryVersion,
      profilesAttempted: 1,
      profilesCompleted: 1,
      pagesRequested: 1,
      requestsCount: 1,
      retryCount: 0,
      candidatesCount: 1,
      uniqueRepositoriesCount: 1,
      duplicateRepositoriesCount: 0,
      updatedRepositoriesCount: 0,
      metricsPersistedCount: 0,
      rankedRepositoriesCount: 0,
      rateLimit: null,
    }),
  });
}

function snapshot(
  preparation: GithubAiPipelineRankingPreparation,
): GithubAiRankingSnapshot {
  return {
    snapshotVersion: "github-ai-ranking-snapshot-v1",
    semanticContractVersion: "github-ai-intelligence-semantics-v1",
    searchProfileRegistryVersion: registryVersion,
    taxonomyVersion: "github-ai-taxonomy-v1",
    classifierVersion: "github-ai-classifier-v1",
    algorithmVersion: "github-ai-ranking-v1",
    weightVersion: "github-ai-ranking-v1",
    scoreBreakdownVersion: "github-ai-score-breakdown-v1",
    analysisAt: preparation.analysisAt,
    analysisDate: preparation.analysisDate,
    coverageStatus: preparation.coverageStatus,
    publicationEligibility: {
      status:
        preparation.coverageStatus === "partial" ? "shadow_only" : "eligible",
      canonicalPublicationEligible: preparation.coverageStatus === "complete",
      requiresExplicitPublication: true,
      automaticPublicationPerformed: false,
    },
    candidateCount: preparation.candidates.length,
    categories: [],
    exclusions: [],
    inputDigest,
    snapshotDigest,
  } as unknown as GithubAiRankingSnapshot;
}

function manifest(value: GithubAiRankingSnapshot): GithubAiPublicationManifest {
  return {
    manifestVersion: "github-ai-publication-manifest-v1",
    semanticContractVersion: value.semanticContractVersion,
    searchProfileRegistryVersion: value.searchProfileRegistryVersion,
    snapshotVersion: value.snapshotVersion,
    classifierVersion: value.classifierVersion,
    taxonomyVersion: value.taxonomyVersion,
    algorithmVersion: value.algorithmVersion,
    rankingVersion: value.algorithmVersion,
    weightVersion: value.weightVersion,
    scoreBreakdownVersion: value.scoreBreakdownVersion,
    snapshotDigest: value.snapshotDigest,
    inputDigest: value.inputDigest,
    analysisAt: value.analysisAt,
    analysisDate: value.analysisDate,
    coverageStatus: value.coverageStatus,
    publicationStatus: value.publicationEligibility.status,
  };
}

function sourceArtifactResult(): GithubAiSourceArtifactPersistenceResult {
  return {
    artifact: {
      artifactVersion: "github-ai-source-artifact-v1",
      sourceIdentifier: "github-api",
      sourceVersion: "github-ai-source-adapter-v1",
      registryVersion,
      collectedAt: slot,
      executionContextReference: claimId,
      coverageStatus: "complete",
      candidateCount: 1,
      payloadDigest: sourceArtifactDigest,
      acquisitionMetadata: {},
      artifactPayload: {},
      serializedBytes: 2,
    },
    record: {
      id: sourceArtifactId,
      owner_id: "11111111-1111-4111-8111-111111111111",
      execution_claim_id: claimId,
      artifact_version: "github-ai-source-artifact-v1",
      source_identifier: "github-api",
      source_version: "github-ai-source-adapter-v1",
      registry_version: registryVersion,
      collected_at: slot,
      coverage_status: "complete",
      candidate_count: 1,
      payload_digest: sourceArtifactDigest,
      acquisition_metadata: {},
      artifact_payload: {},
      created_at: startedAt,
    },
  };
}

describe("GitHub AI Pipeline Execution Service", () => {
  const startExecution = vi.fn();
  const completeExecution = vi.fn();
  const failExecution = vi.fn();
  const acquireSource = vi.fn();
  const persistSourceArtifact = vi.fn();
  const generateSnapshot = vi.fn();
  const createManifest = vi.fn();
  let service: GithubAiPipelineExecutionService;

  beforeEach(() => {
    vi.clearAllMocks();
    startExecution.mockResolvedValue(running());
    completeExecution.mockImplementation(
      async (_context, input: { outcome: "succeeded" | "partial" }) =>
        completed(input.outcome),
    );
    failExecution.mockResolvedValue({ state: "failed" });
    acquireSource.mockResolvedValue(source());
    persistSourceArtifact.mockResolvedValue(sourceArtifactResult());
    generateSnapshot.mockImplementation(async (preparation) =>
      snapshot(preparation),
    );
    createManifest.mockImplementation(manifest);
    service = new GithubAiPipelineExecutionService(
      { generateSnapshot },
      {
        runtime: { startExecution, completeExecution, failExecution },
        acquireSource,
        persistSourceArtifact,
        createManifest,
      },
    );
  });

  function request() {
    return {
      executionContext: claimed(),
      registryVersion,
      profileIds: ["ai-tools"],
      finishedAt,
    } as const;
  }

  it("executes the authorized in-memory Pipeline in deterministic step order", async () => {
    const result = await service.execute(request());

    expect(result.execution).toMatchObject({
      executionId: claimId,
      state: "completed",
      outcome: "succeeded",
    });
    expect(result.preparation).toMatchObject({
      executionId: claimId,
      claimId,
      fencingGeneration: 1,
      attempt: 1,
      coverageStatus: "complete",
    });
    expect(result.preparation.candidates).toHaveLength(1);
    expect(result.steps.map(({ step, status }) => [step, status])).toEqual([
      ["claim_validation", "completed"],
      ["source_acquisition", "completed"],
      ["source_artifact_persistence", "completed"],
      ["normalization_validation", "completed"],
      ["ranking_preparation", "completed"],
      ["snapshot_manifest_generation", "completed"],
      ["claim_finalization", "completed"],
    ]);
    expect(startExecution).toHaveBeenCalledWith(request().executionContext);
    expect(acquireSource).toHaveBeenCalledWith({
      registryVersion,
      profileIds: ["ai-tools"],
      analysisContext: {
        scheduledFor: slot,
        analysisAt: slot,
        analysisDate: "2026-08-13",
      },
      executionMetadata: { executionId: claimId },
    });
    expect(generateSnapshot).toHaveBeenCalledWith(result.preparation);
    expect(createManifest).toHaveBeenCalledWith(result.snapshot);
    expect(persistSourceArtifact).toHaveBeenCalledWith(source());
    expect(result.sourceArtifact).toEqual({
      id: sourceArtifactId,
      artifactVersion: "github-ai-source-artifact-v1",
      sourceVersion: "github-ai-source-adapter-v1",
      payloadDigest: sourceArtifactDigest,
      collectedAt: slot,
      executionContextReference: claimId,
    });
  });

  it("preserves Partial coverage as shadow-only and completes the Claim as partial", async () => {
    acquireSource.mockResolvedValue(source({ coverage: "partial" }));

    const result = await service.execute(request());

    expect(result.source.coverageStatus).toBe("partial");
    expect(result.manifest.publicationStatus).toBe("shadow_only");
    expect(result.execution.outcome).toBe("partial");
    expect(completeExecution).toHaveBeenCalledWith(
      running(),
      expect.objectContaining({
        outcome: "partial",
        failureCode: "PIPELINE_PARTIAL_COVERAGE",
      }),
    );
  });

  it("does not call Source or finalization when authoritative Claim validation fails", async () => {
    startExecution.mockRejectedValue(
      new GithubAiSchedulerRuntimeError("GITHUB_AI_SCHEDULER_STALE_FENCE"),
    );

    const error = await service.execute(request()).catch((caught) => caught);

    expect(error).toBeInstanceOf(GithubAiPipelineExecutionError);
    expect(error).toMatchObject({
      code: "GITHUB_AI_PIPELINE_CLAIM_VALIDATION_FAILED",
      failedStep: "claim_validation",
    });
    expect(acquireSource).not.toHaveBeenCalled();
    expect(failExecution).not.toHaveBeenCalled();
  });

  it("fails the active Claim with a stable source error classification", async () => {
    acquireSource.mockRejectedValue(
      new GithubSourceAdapterError("GITHUB_SOURCE_ADAPTER_RATE_LIMITED", {
        stopReason: "PRIMARY_RATE_LIMIT_WAIT_BUDGET_EXCEEDED",
      }),
    );

    const error = await service.execute(request()).catch((caught) => caught);

    expect(error).toMatchObject({
      code: "GITHUB_AI_PIPELINE_SOURCE_ACQUISITION_FAILED",
      failedStep: "source_acquisition",
      sourceErrorCode: "GITHUB_SOURCE_ADAPTER_RATE_LIMITED",
      recoveryRequired: false,
    });
    expect(failExecution).toHaveBeenCalledWith(running(), {
      finishedAt,
      failureCode: "PIPELINE_SOURCE_ACQUISITION_FAILED",
      failureSummary: "GitHub AI Pipeline source_acquisition failed.",
    });
    expect(generateSnapshot).not.toHaveBeenCalled();
  });

  it("rejects mismatched normalized candidates before Ranking preparation", async () => {
    acquireSource.mockResolvedValue(source({ metricRepositoryId: 999 }));

    const error = await service.execute(request()).catch((caught) => caught);

    expect(error).toMatchObject({
      code: "GITHUB_AI_PIPELINE_NORMALIZATION_FAILED",
      failedStep: "normalization_validation",
    });
    expect(generateSnapshot).not.toHaveBeenCalled();
    expect(failExecution).toHaveBeenCalledOnce();
  });

  it("stops before normalization when Source Artifact persistence fails", async () => {
    persistSourceArtifact.mockRejectedValue(
      new Error("database failure SUPABASE_SERVICE_ROLE_KEY=secret"),
    );

    const error = await service.execute(request()).catch((caught) => caught);

    expect(error).toMatchObject({
      code: "GITHUB_AI_PIPELINE_SOURCE_ARTIFACT_PERSISTENCE_FAILED",
      failedStep: "source_artifact_persistence",
    });
    expect(generateSnapshot).not.toHaveBeenCalled();
    expect(failExecution).toHaveBeenCalledOnce();
    expect(JSON.stringify(error)).not.toContain("secret");
  });

  it("rejects a Source envelope for another execution identity", async () => {
    acquireSource.mockResolvedValue(
      source({ executionId: "dddddddd-dddd-4ddd-8ddd-000000000002" }),
    );

    await expect(service.execute(request())).rejects.toMatchObject({
      code: "GITHUB_AI_PIPELINE_NORMALIZATION_FAILED",
    });
  });

  it("rejects a Source envelope from another Registry version", async () => {
    acquireSource.mockResolvedValue(
      {
        ...source(),
        registryVersion: "github-ai-search-profiles-v2",
      } as unknown as GithubSourceAdapterResult,
    );

    await expect(service.execute(request())).rejects.toMatchObject({
      code: "GITHUB_AI_PIPELINE_NORMALIZATION_FAILED",
    });
  });

  it("fails closed when the Snapshot interface returns a mismatched artifact", async () => {
    generateSnapshot.mockImplementation(async (preparation) => ({
      ...snapshot(preparation),
      candidateCount: 999,
    }));

    const error = await service.execute(request()).catch((caught) => caught);

    expect(error).toMatchObject({
      code: "GITHUB_AI_PIPELINE_SNAPSHOT_GENERATION_FAILED",
      failedStep: "snapshot_manifest_generation",
    });
    expect(createManifest).not.toHaveBeenCalled();
    expect(failExecution).toHaveBeenCalledOnce();
  });

  it("separates Manifest validation failure from Snapshot generation failure", async () => {
    createManifest.mockImplementation((value) => ({
      ...manifest(value),
      snapshotDigest: "c".repeat(64),
    }));

    const error = await service.execute(request()).catch((caught) => caught);

    expect(error).toMatchObject({
      code: "GITHUB_AI_PIPELINE_MANIFEST_GENERATION_FAILED",
      failedStep: "snapshot_manifest_generation",
    });
    expect(failExecution).toHaveBeenCalledWith(
      running(),
      expect.objectContaining({
        failureCode: "PIPELINE_MANIFEST_GENERATION_FAILED",
      }),
    );
  });

  it("propagates Recovery Required when Claim finalization is uncertain", async () => {
    completeExecution.mockRejectedValue(
      new GithubAiSchedulerRuntimeError(
        "GITHUB_AI_SCHEDULER_RECOVERY_REQUIRED",
        {
          executionId: claimId,
          claimId,
          fencingGeneration: 1,
          attempt: 1,
        },
      ),
    );

    const error = await service.execute(request()).catch((caught) => caught);

    expect(error).toMatchObject({
      code: "GITHUB_AI_PIPELINE_CLAIM_FINALIZATION_FAILED",
      failedStep: "claim_finalization",
      executionId: claimId,
      claimId,
      recoveryRequired: true,
    });
  });

  it("never serializes raw dependency errors or credentials", async () => {
    acquireSource.mockRejectedValue(
      new Error(
        "Authorization: Bearer github-token SUPABASE_SERVICE_ROLE_KEY=db-secret SQL failed",
      ),
    );

    const error = await service.execute(request()).catch((caught) => caught);
    const serialized = JSON.stringify(error);

    expect(serialized).not.toContain("github-token");
    expect(serialized).not.toContain("db-secret");
    expect(serialized).not.toContain("SQL failed");
  });

  it("contains no direct database, trigger, Worker, Queue, or UI boundary", () => {
    const runtimeSource = readFileSync(
      new URL("./github-pipeline-execution-service.ts", import.meta.url),
      "utf8",
    );

    expect(runtimeSource).not.toMatch(/\.from\s*\(/);
    expect(runtimeSource).not.toMatch(/\.rpc\s*\(/);
    expect(runtimeSource).not.toContain("createSupabase");
    expect(runtimeSource).not.toContain("github_ai_daily_pipeline_claims");
    expect(runtimeSource).not.toContain("Cron");
    expect(runtimeSource).not.toContain("Queue");
    expect(runtimeSource).not.toContain("Worker");
    expect(runtimeSource).not.toContain("Dashboard");
  });
});
