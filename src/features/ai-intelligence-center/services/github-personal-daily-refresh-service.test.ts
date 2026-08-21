import { describe, expect, it, vi } from "vitest";

import {
  GithubAiPersonalDailyRefreshError,
  GithubAiPersonalDailyRefreshService,
} from "@/features/ai-intelligence-center/services/github-personal-daily-refresh-service";
import { GithubAiSchedulerRuntimeError } from "@/features/ai-intelligence-center/services/github-daily-pipeline-scheduler-runtime";

vi.mock("server-only", () => ({}));

const scheduledFor = "2026-08-21T00:00:00.000Z";
const claimId = "11111111-1111-4111-8111-111111111111";
const runId = "22222222-2222-4222-8222-222222222222";
const snapshotId = "33333333-3333-4333-8333-333333333333";
const manifestId = "44444444-4444-4444-8444-444444444444";
const analysisAt = scheduledFor;
const acquisitionObservedAt = "2026-08-21T03:00:00.000Z";

function clock() {
  let second = 0;
  return () => new Date(`2026-08-21T03:00:${String(second++).padStart(2, "0")}.000Z`);
}

function claimedContext() {
  return {
    runtimeVersion: "github-ai-scheduler-runtime-v1" as const,
    scheduledFor,
    triggeredAt: "2026-08-21T03:00:00.000Z",
    startedAt: "2026-08-21T03:00:00.000Z",
    state: "claimed" as const,
    executionId: claimId,
    claimId,
    fencingGeneration: 1,
    attempt: 1,
    lastObservedAt: "2026-08-21T03:00:00.000Z",
    lifecycle: ["created", "claimed"] as const,
  };
}

function runningContext() {
  return {
    ...claimedContext(),
    state: "running" as const,
    lifecycle: ["created", "claimed", "running"] as const,
  };
}

function source() {
  return {
    sourceIdentifier: "github-api",
    sourceAdapterVersion: "github-ai-source-adapter-v1",
    registryVersion: "github-ai-search-profiles-v3",
    analysisContext: {
      scheduledFor,
      analysisAt,
      analysisDate: "2026-08-21",
    },
    executionMetadata: { executionId: claimId },
    acquisitionSummary: {
      outcome: "succeeded",
      profilesAttempted: 16,
      profilesCompleted: 16,
      pagesRequested: 16,
      candidatesCount: 1,
      uniqueRepositoriesCount: 1,
      duplicateRepositoriesCount: 0,
    },
    coverageStatus: "complete",
    coverageIncompleteReasons: [],
    profiles: [],
    repositoryCandidates: [
      {
        githubRepositoryId: 101,
        repository: {
          githubRepositoryId: 101,
          ownerLogin: "example",
          repositoryName: "agent-runtime",
          fullName: "example/agent-runtime",
          htmlUrl: "https://github.com/example/agent-runtime",
          description: "AI agent runtime",
          language: "TypeScript",
          githubTopics: ["ai-agent"],
          licenseSpdx: "MIT",
          isArchived: false,
          isFork: false,
          githubCreatedAt: "2025-01-01T00:00:00.000Z",
          githubUpdatedAt: "2026-08-20T22:00:00.000Z",
          githubPushedAt: "2026-08-20T22:00:00.000Z",
        },
        currentMetrics: {
          githubRepositoryId: 101,
          stars: 5_000,
          forks: 400,
          openIssues: 20,
          observedAt: acquisitionObservedAt,
        },
        selectedFrom: {
          profileId: "agent-primary-v3",
          registryOrder: 2,
          page: 1,
          itemOrder: 0,
        },
        matchedProfileIds: ["agent-primary-v3"],
        attributions: [],
      },
    ],
    rateLimitSnapshot: {
      limit: 30,
      remaining: 14,
      resetAt: "2026-08-21T03:01:00.000Z",
    },
    safeStatistics: {
      registryVersion: "github-ai-search-profiles-v3",
      profilesAttempted: 16,
      profilesCompleted: 16,
      pagesRequested: 16,
      requestsCount: 16,
      retryCount: 0,
      candidatesCount: 1,
      uniqueRepositoriesCount: 1,
      updatedRepositoriesCount: 0,
      metricsPersistedCount: 0,
      rateLimit: {
        limit: 30,
        remaining: 14,
        resetAt: "2026-08-21T03:01:00.000Z",
      },
    },
  } as never;
}

function harness() {
  const claimed = claimedContext();
  const running = runningContext();
  const runtime = {
    createExecutionContext: vi.fn(() => ({
      runtimeVersion: "github-ai-scheduler-runtime-v1" as const,
      scheduledFor,
      triggeredAt: "2026-08-21T03:00:00.000Z",
      startedAt: "2026-08-21T03:00:00.000Z",
      state: "created" as const,
      lifecycle: ["created"] as const,
    })),
    claimExecution: vi.fn().mockResolvedValue({
      acquired: true,
      disposition: "acquired",
      context: claimed,
      existing: null,
    }),
    startExecution: vi.fn().mockResolvedValue(running),
    completeExecution: vi.fn().mockResolvedValue({
      ...running,
      state: "completed",
      outcome: "succeeded",
      finishedAt: "2026-08-21T03:00:03.000Z",
      lifecycle: ["created", "claimed", "running", "completed"],
    }),
    failExecution: vi.fn().mockResolvedValue({
      ...running,
      state: "failed",
      finishedAt: "2026-08-21T03:00:02.000Z",
    }),
  };
  const dependencies = {
    runtime,
    acquireSource: vi.fn().mockResolvedValue(source()),
    persistSourceArtifact: vi.fn().mockResolvedValue({}),
    persistAcquisition: vi.fn().mockResolvedValue({
      snapshotsReceived: 1,
      repositoriesPersisted: 1,
      metricsPersisted: 1,
    }),
    createRun: vi.fn().mockResolvedValue({
      id: runId,
      status: "running",
      finished_at: null,
    }),
    markRunSucceeded: vi.fn().mockResolvedValue({
      id: runId,
      status: "succeeded",
      finished_at: "2026-08-21T03:00:01.000Z",
    }),
    markRunPartial: vi.fn(),
    markRunFailed: vi.fn().mockResolvedValue({
      id: runId,
      status: "failed",
      finished_at: "2026-08-21T03:00:02.000Z",
    }),
    integratePersistence: vi.fn().mockResolvedValue({
      sourceIngestionRunId: runId,
      analysisAt,
      analysisDate: "2026-08-21",
      coverageStatus: "complete",
      publicationStatus: "eligible",
      lifecycleStatus: "published",
      snapshotId,
      snapshotDigest: "a".repeat(64),
      inputDigest: "b".repeat(64),
      manifestId,
      lastKnownGood: { manifestId, snapshotId, snapshotDigest: "a".repeat(64) },
    }),
    now: clock(),
  };

  return { dependencies, runtime };
}

describe("GitHub AI Personal daily refresh", () => {
  it("runs Registry v3 through the existing Claim, persistence, and H-5 boundaries", async () => {
    const { dependencies, runtime } = harness();
    const service = new GithubAiPersonalDailyRefreshService(dependencies);

    const result = await service.execute({ scheduledFor });

    expect(result).toMatchObject({
      disposition: "executed",
      coverageStatus: "complete",
      lifecycleStatus: "published",
      snapshotId,
      manifestId,
    });
    expect(dependencies.acquireSource).toHaveBeenCalledWith(
      expect.objectContaining({
        registryVersion: "github-ai-search-profiles-v3",
        profileIds: expect.arrayContaining([
          "agent-primary-v3",
          "ai-developer-tools-supplement-v3",
        ]),
      }),
    );
    expect(dependencies.integratePersistence).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceIngestionRunId: runId,
        sourceCoverage: "complete",
        candidates: [
          expect.objectContaining({
            metricsHistory: [
              expect.objectContaining({ observedAt: analysisAt }),
            ],
          }),
        ],
      }),
    );
    expect(dependencies.persistSourceArtifact).toHaveBeenCalledWith(
      expect.objectContaining({
        repositoryCandidates: [
          expect.objectContaining({
            currentMetrics: expect.objectContaining({
              observedAt: analysisAt,
            }),
          }),
        ],
      }),
    );
    expect(dependencies.persistAcquisition).toHaveBeenCalledWith([
      expect.objectContaining({
        metrics: expect.objectContaining({ observedAt: analysisAt }),
      }),
    ]);
    expect(runtime.completeExecution).toHaveBeenCalledOnce();
    expect(runtime.failExecution).not.toHaveBeenCalled();
  });

  it("returns the completed daily Claim without starting a duplicate run", async () => {
    const { dependencies, runtime } = harness();
    runtime.claimExecution.mockResolvedValueOnce({
      acquired: false,
      disposition: "already_completed",
      context: null,
      existing: {
        executionId: claimId,
        claimId,
        scheduledFor,
        state: "completed",
        outcome: "succeeded",
        fencingGeneration: 1,
        attempt: 1,
      },
    });
    const service = new GithubAiPersonalDailyRefreshService(dependencies);

    await expect(service.execute({ scheduledFor })).resolves.toMatchObject({
      disposition: "already_completed",
      claimId,
    });
    expect(dependencies.acquireSource).not.toHaveBeenCalled();
    expect(dependencies.createRun).not.toHaveBeenCalled();
  });

  it("preserves only the safe Scheduler diagnostic code when Claim acquisition fails", async () => {
    const { dependencies, runtime } = harness();
    runtime.claimExecution.mockRejectedValueOnce(
      new GithubAiSchedulerRuntimeError(
        "GITHUB_AI_SCHEDULER_OWNER_MISMATCH",
      ),
    );
    const service = new GithubAiPersonalDailyRefreshService(dependencies);

    await expect(service.execute({ scheduledFor })).rejects.toMatchObject({
      code: "GITHUB_AI_DAILY_REFRESH_CLAIM_FAILED",
      diagnosticCode: "GITHUB_AI_SCHEDULER_OWNER_MISMATCH",
      claimId: null,
      recoveryRequired: false,
    });
  });

  it("preserves only a safe Artifact diagnostic code on persistence failure", async () => {
    const { dependencies } = harness();
    dependencies.persistSourceArtifact.mockRejectedValueOnce(
      Object.assign(new Error("database password=secret"), {
        code: "GITHUB_AI_SOURCE_ARTIFACT_INVALID_INPUT",
      }),
    );
    const service = new GithubAiPersonalDailyRefreshService(dependencies);

    let thrown: unknown;
    try {
      await service.execute({ scheduledFor });
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toMatchObject({
      code: "GITHUB_AI_DAILY_REFRESH_PERSISTENCE_FAILED",
      diagnosticCode: "GITHUB_AI_SOURCE_ARTIFACT_INVALID_INPUT",
    });
    expect(JSON.stringify(thrown)).not.toContain("password");
    expect(JSON.stringify(thrown)).not.toContain("secret");
  });

  it("fails the Claim and sanitizes an upstream acquisition error", async () => {
    const { dependencies, runtime } = harness();
    dependencies.acquireSource.mockRejectedValueOnce(
      new Error("Authorization: github_pat_secret database password=secret"),
    );
    const service = new GithubAiPersonalDailyRefreshService(dependencies);

    let thrown: unknown;
    try {
      await service.execute({ scheduledFor });
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(GithubAiPersonalDailyRefreshError);
    expect(JSON.stringify(thrown)).not.toContain("github_pat_secret");
    expect(JSON.stringify(thrown)).not.toContain("password");
    expect(dependencies.markRunFailed).toHaveBeenCalledOnce();
    expect(runtime.failExecution).toHaveBeenCalledOnce();
  });
});
