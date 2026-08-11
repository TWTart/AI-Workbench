import { describe, expect, it, vi } from "vitest";

import {
  GithubAcquisitionPersistenceError,
  type GithubAcquisitionPersistenceResult,
} from "@/features/ai-intelligence-center/ingestion/github-acquisition-persistence-service";
import {
  GithubIngestionError,
  GithubIngestionOrchestrator,
} from "@/features/ai-intelligence-center/ingestion/github-ingestion-orchestrator";
import type { NormalizedGithubRepositorySnapshot } from "@/features/ai-intelligence-center/ingestion/github-repository-domain";
import {
  GithubRepositoryFetchError,
  type GithubRepositoryFetchResult,
} from "@/features/ai-intelligence-center/ingestion/github-repository-fetch-service";

vi.mock("server-only", () => ({}));

const scheduledFor = "2026-08-12T00:00:00.000Z";
const startedAt = "2026-08-12T00:00:01.000Z";
const finishedAt = "2026-08-12T00:00:02.000Z";
const runId = "ingestion-run-uuid";
const rateLimit = {
  limit: 30,
  remaining: 27,
  used: 3,
  resetAt: "2026-08-12T00:01:00.000Z",
  resource: "search",
  retryAfterSeconds: null,
};

function repositorySnapshot(
  githubRepositoryId = 123456789,
): NormalizedGithubRepositorySnapshot {
  return {
    repository: {
      githubRepositoryId,
      ownerLogin: "openai",
      repositoryName: `repository-${githubRepositoryId}`,
      fullName: `openai/repository-${githubRepositoryId}`,
      htmlUrl: `https://github.com/openai/repository-${githubRepositoryId}`,
      description: "AI repository",
      language: "TypeScript",
      githubTopics: ["ai"],
      licenseSpdx: "MIT",
      isArchived: false,
      isFork: false,
      githubCreatedAt: "2025-01-01T00:00:00.000Z",
      githubUpdatedAt: "2026-08-11T23:00:00.000Z",
      githubPushedAt: "2026-08-11T22:00:00.000Z",
    },
    metrics: {
      githubRepositoryId,
      stars: 100,
      forks: 10,
      openIssues: 1,
      observedAt: startedAt,
    },
  };
}

function fetchedResult(): GithubRepositoryFetchResult {
  return {
    totalCount: 2,
    incompleteResults: false,
    repositories: [repositorySnapshot(), repositorySnapshot(987654321)],
    rateLimit,
  };
}

function persistedResult(): GithubAcquisitionPersistenceResult {
  return {
    snapshotsReceived: 2,
    repositoriesPersisted: 2,
    metricsPersisted: 2,
  };
}

function sequentialClock(...timestamps: string[]) {
  const dates = timestamps.map((timestamp) => new Date(timestamp));
  const fallback = timestamps.at(-1) ?? "1970-01-01T00:00:00.000Z";
  return vi.fn(() => dates.shift() ?? new Date(fallback));
}

function dependencies() {
  return {
    createRun: vi.fn().mockResolvedValue({
      id: runId,
      status: "running" as const,
      finished_at: null,
    }),
    markRunSucceeded: vi.fn().mockImplementation((_runId, input) =>
      Promise.resolve({
        id: runId,
        status: "succeeded" as const,
        finished_at: input.finished_at,
      }),
    ),
    markRunFailed: vi.fn().mockImplementation((_runId, input) =>
      Promise.resolve({
        id: runId,
        status: "failed" as const,
        finished_at: input.finished_at,
      }),
    ),
    findRun: vi.fn().mockResolvedValue(null),
    fetchService: {
      fetchRepositories: vi.fn().mockResolvedValue(fetchedResult()),
    },
    persistenceService: {
      persist: vi.fn().mockResolvedValue(persistedResult()),
    },
    now: sequentialClock(startedAt, finishedAt),
  };
}

async function expectIngestionError(
  promise: Promise<unknown>,
  code: GithubIngestionError["code"],
) {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(GithubIngestionError);
    expect(error).toMatchObject({ code });
    return error as GithubIngestionError;
  }

  throw new Error("Expected a GithubIngestionError.");
}

describe("GithubIngestionOrchestrator", () => {
  it("completes a successful ingestion run with a non-null finished_at", async () => {
    const lifecycle = dependencies();
    const orchestrator = new GithubIngestionOrchestrator(lifecycle);

    const result = await orchestrator.ingest({
      scheduledFor,
      repositorySearch: { query: "ai stars:>=50" },
    });

    expect(lifecycle.createRun).toHaveBeenCalledWith({
      scheduled_for: scheduledFor,
      started_at: startedAt,
    });
    expect(lifecycle.fetchService.fetchRepositories).toHaveBeenCalledWith({
      query: "ai stars:>=50",
    });
    expect(lifecycle.persistenceService.persist).toHaveBeenCalledWith(
      fetchedResult().repositories,
    );
    expect(lifecycle.markRunSucceeded).toHaveBeenCalledWith(runId, {
      finished_at: finishedAt,
      requests_count: 1,
      candidates_count: 2,
      unique_repositories_count: 2,
      updated_repositories_count: 2,
      ranked_repositories_count: 0,
      rate_limit_remaining: 27,
      rate_limit_reset_at: "2026-08-12T00:01:00.000Z",
    });
    expect(lifecycle.markRunFailed).not.toHaveBeenCalled();
    expect(lifecycle.createRun.mock.invocationCallOrder[0]).toBeLessThan(
      lifecycle.fetchService.fetchRepositories.mock.invocationCallOrder[0],
    );
    expect(
      lifecycle.fetchService.fetchRepositories.mock.invocationCallOrder[0],
    ).toBeLessThan(
      lifecycle.persistenceService.persist.mock.invocationCallOrder[0],
    );
    expect(
      lifecycle.persistenceService.persist.mock.invocationCallOrder[0],
    ).toBeLessThan(lifecycle.markRunSucceeded.mock.invocationCallOrder[0]);
    expect(result).toEqual({
      runId,
      status: "succeeded",
      scheduledFor,
      startedAt,
      finishedAt,
      requestsCount: 1,
      candidatesCount: 2,
      uniqueRepositoriesCount: 2,
      updatedRepositoriesCount: 2,
      metricsPersistedCount: 2,
      rateLimitRemaining: 27,
      rateLimitResetAt: "2026-08-12T00:01:00.000Z",
    });
  });

  it("marks the run failed when repository fetch fails", async () => {
    const lifecycle = dependencies();
    lifecycle.fetchService.fetchRepositories.mockRejectedValue(
      new GithubRepositoryFetchError(
        "GITHUB_REPOSITORY_FETCH_RATE_LIMITED",
        {
          status: 403,
          rateLimit: { ...rateLimit, remaining: 0 },
          retryable: true,
        },
      ),
    );
    const orchestrator = new GithubIngestionOrchestrator(lifecycle);

    const error = await expectIngestionError(
      orchestrator.ingest({
        scheduledFor,
        repositorySearch: { query: "ai" },
      }),
      "GITHUB_INGESTION_FETCH_FAILED",
    );

    expect(error).toMatchObject({
      runId,
      sourceCode: "GITHUB_REPOSITORY_FETCH_RATE_LIMITED",
    });
    expect(lifecycle.persistenceService.persist).not.toHaveBeenCalled();
    expect(lifecycle.markRunFailed).toHaveBeenCalledWith(
      runId,
      expect.objectContaining({
        finished_at: finishedAt,
        requests_count: 1,
        candidates_count: 0,
        unique_repositories_count: 0,
        updated_repositories_count: 0,
        ranked_repositories_count: 0,
        rate_limit_remaining: 0,
        rate_limit_reset_at: "2026-08-12T00:01:00.000Z",
        failure_code: "GITHUB_REPOSITORY_FETCH_RATE_LIMITED",
        failure_summary: "GitHub repository fetch rate limit was reached.",
      }),
    );
    expect(lifecycle.markRunFailed).toHaveBeenCalledOnce();
    expect(lifecycle.findRun).not.toHaveBeenCalled();
  });

  it("marks the run failed with classified progress when persistence fails", async () => {
    const lifecycle = dependencies();
    lifecycle.persistenceService.persist.mockRejectedValue(
      new GithubAcquisitionPersistenceError(
        "GITHUB_ACQUISITION_METRICS_WRITE_FAILED",
        2,
      ),
    );
    const orchestrator = new GithubIngestionOrchestrator(lifecycle);

    const error = await expectIngestionError(
      orchestrator.ingest({
        scheduledFor,
        repositorySearch: { query: "ai" },
      }),
      "GITHUB_INGESTION_PERSISTENCE_FAILED",
    );

    expect(error.sourceCode).toBe(
      "GITHUB_ACQUISITION_METRICS_WRITE_FAILED",
    );
    expect(lifecycle.markRunFailed).toHaveBeenCalledWith(
      runId,
      expect.objectContaining({
        finished_at: finishedAt,
        candidates_count: 2,
        unique_repositories_count: 2,
        updated_repositories_count: 2,
        failure_code: "GITHUB_ACQUISITION_METRICS_WRITE_FAILED",
        failure_summary: "GitHub metrics persistence integration failed.",
      }),
    );
  });

  it("sanitizes an unexpected error before failing the run", async () => {
    const lifecycle = dependencies();
    const token = "github_pat_unexpected_ingestion_secret";
    lifecycle.fetchService.fetchRepositories.mockRejectedValue(
      new Error(`Authorization: Bearer ${token}`),
    );
    const orchestrator = new GithubIngestionOrchestrator(lifecycle);

    const error = await expectIngestionError(
      orchestrator.ingest({
        scheduledFor,
        repositorySearch: { query: "ai" },
      }),
      "GITHUB_INGESTION_UNEXPECTED_FAILED",
    );

    const failedInput = lifecycle.markRunFailed.mock.calls[0][1];
    expect(failedInput).toMatchObject({
      finished_at: finishedAt,
      failure_code: "GITHUB_INGESTION_UNEXPECTED_FAILED",
      failure_summary: "GitHub ingestion failed.",
    });
    expect(JSON.stringify(failedInput)).not.toContain(token);
    expect(error.message).not.toContain(token);
    expect(JSON.stringify(error)).not.toContain(token);
  });

  it("converts a success-finalization exception into a failed terminal run", async () => {
    const lifecycle = dependencies();
    lifecycle.markRunSucceeded.mockRejectedValue(
      new Error("database finalization failed"),
    );
    const orchestrator = new GithubIngestionOrchestrator(lifecycle);

    const error = await expectIngestionError(
      orchestrator.ingest({
        scheduledFor,
        repositorySearch: { query: "ai" },
      }),
      "GITHUB_INGESTION_RUN_FINALIZATION_FAILED",
    );

    expect(lifecycle.markRunFailed).toHaveBeenCalledWith(
      runId,
      expect.objectContaining({
        finished_at: finishedAt,
        failure_code: "GITHUB_INGESTION_SUCCESS_FINALIZATION_FAILED",
      }),
    );
    expect(error.sourceCode).toBe(
      "GITHUB_INGESTION_SUCCESS_FINALIZATION_FAILED",
    );
  });

  it("recovers when the first failed terminal transition is rejected", async () => {
    const lifecycle = dependencies();
    lifecycle.fetchService.fetchRepositories.mockRejectedValue(
      new GithubRepositoryFetchError(
        "GITHUB_REPOSITORY_FETCH_REQUEST_ERROR",
      ),
    );
    lifecycle.markRunFailed
      .mockRejectedValueOnce(new Error("transient finalization failure"))
      .mockImplementationOnce((_runId, input) =>
        Promise.resolve({
          id: runId,
          status: "failed" as const,
          finished_at: input.finished_at,
        }),
      );
    lifecycle.findRun.mockResolvedValueOnce({
      id: runId,
      status: "running",
      finished_at: null,
    });
    const orchestrator = new GithubIngestionOrchestrator(lifecycle);

    await expectIngestionError(
      orchestrator.ingest({
        scheduledFor,
        repositorySearch: { query: "ai" },
      }),
      "GITHUB_INGESTION_FETCH_FAILED",
    );

    expect(lifecycle.markRunFailed).toHaveBeenCalledTimes(2);
    expect(lifecycle.findRun).toHaveBeenCalledOnce();
    expect(lifecycle.markRunFailed.mock.calls[0][1].finished_at).toBe(
      finishedAt,
    );
    expect(lifecycle.markRunFailed.mock.calls[1][1].finished_at).toBe(
      finishedAt,
    );
  });

  it("confirms a failed terminal state after an ambiguous write error", async () => {
    const lifecycle = dependencies();
    lifecycle.fetchService.fetchRepositories.mockRejectedValue(
      new GithubRepositoryFetchError(
        "GITHUB_REPOSITORY_FETCH_REQUEST_ERROR",
      ),
    );
    lifecycle.markRunFailed.mockRejectedValue(
      new Error("finalization response was lost"),
    );
    lifecycle.findRun.mockResolvedValue({
      id: runId,
      status: "failed",
      finished_at: finishedAt,
    });
    const orchestrator = new GithubIngestionOrchestrator(lifecycle);

    await expectIngestionError(
      orchestrator.ingest({
        scheduledFor,
        repositorySearch: { query: "ai" },
      }),
      "GITHUB_INGESTION_FETCH_FAILED",
    );

    expect(lifecycle.markRunFailed).toHaveBeenCalledOnce();
    expect(lifecycle.findRun).toHaveBeenCalledWith(runId);
  });

  it("fails closed when the failed terminal transition cannot be persisted", async () => {
    const lifecycle = dependencies();
    const databaseSecret = "service-role-finalization-secret";
    lifecycle.fetchService.fetchRepositories.mockRejectedValue(
      new GithubRepositoryFetchError(
        "GITHUB_REPOSITORY_FETCH_REQUEST_ERROR",
      ),
    );
    lifecycle.markRunFailed.mockRejectedValue(
      new Error(`Database failed with ${databaseSecret}`),
    );
    lifecycle.findRun.mockRejectedValue(
      new Error(`Database read failed with ${databaseSecret}`),
    );
    const orchestrator = new GithubIngestionOrchestrator(lifecycle);

    const error = await expectIngestionError(
      orchestrator.ingest({
        scheduledFor,
        repositorySearch: { query: "ai" },
      }),
      "GITHUB_INGESTION_RUN_FINALIZATION_FAILED",
    );

    expect(error).toMatchObject({
      runId,
      sourceCode: "GITHUB_REPOSITORY_FETCH_REQUEST_ERROR",
      recoveryRequired: true,
    });
    expect(error.message).not.toContain(databaseSecret);
    expect(JSON.stringify(error)).not.toContain(databaseSecret);
    expect(JSON.stringify(error)).toContain(runId);
    expect(JSON.stringify(error)).toContain('"recoveryRequired":true');
    expect(lifecycle.markRunFailed).toHaveBeenCalledTimes(3);
    expect(lifecycle.findRun).toHaveBeenCalledTimes(3);
  });

  it("does not execute acquisition for an existing terminal run", async () => {
    const lifecycle = dependencies();
    lifecycle.createRun.mockResolvedValue({
      id: runId,
      status: "succeeded",
      finished_at: finishedAt,
    });
    const orchestrator = new GithubIngestionOrchestrator(lifecycle);

    await expectIngestionError(
      orchestrator.ingest({
        scheduledFor,
        repositorySearch: { query: "ai" },
      }),
      "GITHUB_INGESTION_RUN_NOT_STARTABLE",
    );
    expect(lifecycle.fetchService.fetchRepositories).not.toHaveBeenCalled();
    expect(lifecycle.persistenceService.persist).not.toHaveBeenCalled();
    expect(lifecycle.markRunSucceeded).not.toHaveBeenCalled();
    expect(lifecycle.markRunFailed).not.toHaveBeenCalled();
  });

  it("reports run creation failure without exposing database details", async () => {
    const lifecycle = dependencies();
    const databaseSecret = "run-creation-database-secret";
    lifecycle.createRun.mockRejectedValue(
      new Error(`Database failed with ${databaseSecret}`),
    );
    const orchestrator = new GithubIngestionOrchestrator(lifecycle);

    const error = await expectIngestionError(
      orchestrator.ingest({
        scheduledFor,
        repositorySearch: { query: "ai" },
      }),
      "GITHUB_INGESTION_RUN_CREATION_FAILED",
    );

    expect(error.runId).toBeNull();
    expect(error.message).not.toContain(databaseSecret);
    expect(JSON.stringify(error)).not.toContain(databaseSecret);
    expect(lifecycle.fetchService.fetchRepositories).not.toHaveBeenCalled();
  });
});
