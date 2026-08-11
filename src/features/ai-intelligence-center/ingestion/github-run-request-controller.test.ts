import { describe, expect, it, vi } from "vitest";

import type { GithubRateLimitMetadata } from "@/features/ai-intelligence-center/ingestion/github-client";
import { GithubMultiProfileAcquisitionService } from "@/features/ai-intelligence-center/ingestion/github-multi-profile-acquisition-service";
import type { NormalizedGithubRepositorySnapshot } from "@/features/ai-intelligence-center/ingestion/github-repository-domain";
import {
  GithubRepositoryFetchError,
  type GithubRepositoryFetchResult,
} from "@/features/ai-intelligence-center/ingestion/github-repository-fetch-service";
import { GithubRepositoryFetchRetryService } from "@/features/ai-intelligence-center/ingestion/github-repository-fetch-retry-service";
import {
  GithubRunRequestController,
  GithubRunRequestStoppedError,
} from "@/features/ai-intelligence-center/ingestion/github-run-request-controller";

vi.mock("server-only", () => ({}));

const now = "2026-08-11T08:00:00.000Z";

function rateLimit(
  overrides: Partial<GithubRateLimitMetadata> = {},
): GithubRateLimitMetadata {
  return {
    limit: 30,
    remaining: 29,
    used: 1,
    resetAt: "2026-08-11T09:00:00.000Z",
    resource: "search",
    retryAfterSeconds: null,
    ...overrides,
  };
}

function snapshot(
  githubRepositoryId: number,
): NormalizedGithubRepositorySnapshot {
  return {
    repository: {
      githubRepositoryId,
      ownerLogin: "owner",
      repositoryName: `repository-${githubRepositoryId}`,
      fullName: `owner/repository-${githubRepositoryId}`,
      htmlUrl: `https://github.com/owner/repository-${githubRepositoryId}`,
      description: null,
      language: null,
      githubTopics: [],
      licenseSpdx: null,
      isArchived: false,
      isFork: false,
      githubCreatedAt: "2025-01-01T00:00:00.000Z",
      githubUpdatedAt: "2026-08-11T07:00:00.000Z",
      githubPushedAt: "2026-08-11T07:00:00.000Z",
    },
    metrics: {
      githubRepositoryId,
      stars: 100,
      forks: 10,
      openIssues: 1,
      observedAt: now,
    },
  };
}

function result(
  responseRateLimit: GithubRateLimitMetadata = rateLimit(),
): GithubRepositoryFetchResult {
  return {
    totalCount: 1,
    incompleteResults: false,
    repositories: [snapshot(1)],
    rateLimit: responseRateLimit,
  };
}

function createController(
  options: ConstructorParameters<typeof GithubRunRequestController>[0] = {},
) {
  const waits: number[] = [];
  const controller = new GithubRunRequestController(options, {
    now: () => new Date(now),
    sleep: async (milliseconds) => {
      waits.push(milliseconds);
    },
  });

  return { controller, waits };
}

async function expectStopped(
  promise: Promise<unknown>,
  expected: Partial<GithubRunRequestStoppedError>,
) {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(GithubRunRequestStoppedError);
    expect(error).toMatchObject(expected);
    return error as GithubRunRequestStoppedError;
  }

  throw new Error("Expected request execution to stop.");
}

describe("GithubRunRequestController", () => {
  it("counts every successful HTTP attempt", async () => {
    const { controller } = createController();
    const attempt = vi.fn().mockResolvedValue(result());

    await controller.execute(attempt);

    expect(controller.getStatistics()).toEqual({
      requestsCount: 1,
      retryCount: 0,
      totalWaitMs: 0,
      rateLimit: rateLimit(),
    });
  });

  it("counts retry attempts in requestsCount and applies bounded backoff", async () => {
    const { controller, waits } = createController();
    const attempt = vi
      .fn()
      .mockRejectedValueOnce(
        new GithubRepositoryFetchError(
          "GITHUB_REPOSITORY_FETCH_REQUEST_ERROR",
          { retryable: true },
        ),
      )
      .mockResolvedValueOnce(result());

    await controller.execute(attempt);

    expect(waits).toEqual([1_000]);
    expect(controller.getStatistics()).toMatchObject({
      requestsCount: 2,
      retryCount: 1,
      totalWaitMs: 1_000,
    });
  });

  it("classifies exhausted transient retries", async () => {
    const { controller, waits } = createController({ maxRetries: 2 });
    const failure = new GithubRepositoryFetchError(
      "GITHUB_REPOSITORY_FETCH_REQUEST_ERROR",
      { retryable: true },
    );
    const attempt = vi.fn().mockRejectedValue(failure);

    const error = await expectStopped(controller.execute(attempt), {
      classification: "RETRY_EXHAUSTED",
      stopReason: "RETRY_BUDGET_EXHAUSTED",
      sourceCode: failure.code,
    });

    expect(attempt).toHaveBeenCalledTimes(3);
    expect(waits).toEqual([1_000, 2_000]);
    expect(error.statistics).toMatchObject({
      requestsCount: 3,
      retryCount: 2,
      totalWaitMs: 3_000,
    });
  });

  it("stops at the shared HTTP attempt budget before another retry", async () => {
    const { controller, waits } = createController({
      maxAttempts: 1,
      maxRetries: 5,
    });
    const attempt = vi.fn().mockRejectedValue(
      new GithubRepositoryFetchError(
        "GITHUB_REPOSITORY_FETCH_REQUEST_ERROR",
        { retryable: true },
      ),
    );

    const error = await expectStopped(controller.execute(attempt), {
      classification: "ATTEMPT_BUDGET_EXHAUSTED",
      stopReason: "HTTP_ATTEMPT_BUDGET_EXHAUSTED",
    });

    expect(attempt).toHaveBeenCalledOnce();
    expect(waits).toEqual([]);
    expect(error.statistics.requestsCount).toBe(1);
  });

  it("shares the HTTP attempt budget across separate page requests", async () => {
    const { controller, waits } = createController({ maxAttempts: 2 });
    const blockedAttempt = vi.fn().mockResolvedValue(result());
    const exhausted = rateLimit({
      remaining: 0,
      resetAt: "2026-08-11T08:00:02.000Z",
    });

    await controller.execute(() => Promise.resolve(result()));
    await controller.execute(() => Promise.resolve(result(exhausted)));
    const error = await expectStopped(controller.execute(blockedAttempt), {
      classification: "ATTEMPT_BUDGET_EXHAUSTED",
      stopReason: "HTTP_ATTEMPT_BUDGET_EXHAUSTED",
    });

    expect(blockedAttempt).not.toHaveBeenCalled();
    expect(waits).toEqual([]);
    expect(error.statistics.requestsCount).toBe(2);
  });

  it("stops when bounded retry backoff exceeds total wait budget", async () => {
    const { controller, waits } = createController({
      baseBackoffMs: 1_000,
      maxSingleWaitMs: 1_000,
      maxTotalWaitMs: 500,
    });

    const error = await expectStopped(
      controller.execute(() =>
        Promise.reject(
          new GithubRepositoryFetchError(
            "GITHUB_REPOSITORY_FETCH_REQUEST_ERROR",
            { retryable: true },
          ),
        ),
      ),
      {
        classification: "WAIT_BUDGET_EXHAUSTED",
        stopReason: "WAIT_BUDGET_EXHAUSTED",
      },
    );

    expect(waits).toEqual([]);
    expect(error.statistics.requestsCount).toBe(1);
    expect(error.statistics.retryCount).toBe(0);
  });

  it("waits for a primary rate limit reset within budget", async () => {
    const { controller, waits } = createController({
      maxSingleWaitMs: 5_000,
      maxTotalWaitMs: 5_000,
    });
    const primaryRateLimit = rateLimit({
      remaining: 0,
      resetAt: "2026-08-11T08:00:02.000Z",
    });
    const attempt = vi
      .fn()
      .mockRejectedValueOnce(
        new GithubRepositoryFetchError(
          "GITHUB_REPOSITORY_FETCH_RATE_LIMITED",
          { status: 403, rateLimit: primaryRateLimit, retryable: true },
        ),
      )
      .mockResolvedValueOnce(result(rateLimit({ remaining: 29 })));

    await controller.execute(attempt);

    expect(waits).toEqual([2_000]);
    expect(controller.getStatistics()).toMatchObject({
      requestsCount: 2,
      retryCount: 1,
      totalWaitMs: 2_000,
    });
  });

  it("stops when a primary reset exceeds the wait budget", async () => {
    const { controller } = createController({
      maxSingleWaitMs: 1_000,
      maxTotalWaitMs: 1_000,
    });
    const primaryRateLimit = rateLimit({
      remaining: 0,
      resetAt: "2026-08-11T08:00:02.000Z",
    });

    const error = await expectStopped(
      controller.execute(() =>
        Promise.reject(
          new GithubRepositoryFetchError(
            "GITHUB_REPOSITORY_FETCH_RATE_LIMITED",
            { status: 403, rateLimit: primaryRateLimit, retryable: true },
          ),
        ),
      ),
      {
        classification: "PRIMARY_RATE_LIMIT",
        stopReason: "PRIMARY_RATE_LIMIT_WAIT_BUDGET_EXCEEDED",
      },
    );

    expect(error.statistics.rateLimit).toEqual(primaryRateLimit);
  });

  it("classifies an exhausted primary limit without reset metadata", async () => {
    const { controller } = createController();
    const primaryRateLimit = rateLimit({ remaining: 0, resetAt: null });

    await expectStopped(
      controller.execute(() =>
        Promise.reject(
          new GithubRepositoryFetchError(
            "GITHUB_REPOSITORY_FETCH_RATE_LIMITED",
            { status: 403, rateLimit: primaryRateLimit, retryable: true },
          ),
        ),
      ),
      {
        classification: "PRIMARY_RATE_LIMIT",
        stopReason: "PRIMARY_RATE_LIMIT_RESET_UNAVAILABLE",
      },
    );
  });

  it("gates the next request after a healthy response consumes the primary limit", async () => {
    const { controller, waits } = createController({
      maxSingleWaitMs: 5_000,
      maxTotalWaitMs: 5_000,
    });
    const exhausted = rateLimit({
      remaining: 0,
      resetAt: "2026-08-11T08:00:02.000Z",
    });

    await controller.execute(() => Promise.resolve(result(exhausted)));
    await controller.execute(() => Promise.resolve(result()));

    expect(waits).toEqual([2_000]);
    expect(controller.getStatistics().requestsCount).toBe(2);
  });

  it("stops before the next request when a primary reset is unavailable", async () => {
    const { controller } = createController();
    const exhausted = rateLimit({ remaining: 0, resetAt: null });
    const nextAttempt = vi.fn().mockResolvedValue(result());

    await controller.execute(() => Promise.resolve(result(exhausted)));
    const error = await expectStopped(controller.execute(nextAttempt), {
      classification: "PRIMARY_RATE_LIMIT",
      stopReason: "PRIMARY_RATE_LIMIT_RESET_UNAVAILABLE",
    });

    expect(nextAttempt).not.toHaveBeenCalled();
    expect(error.statistics.requestsCount).toBe(1);
  });

  it("honors Retry-After for a secondary rate limit", async () => {
    const { controller, waits } = createController({
      maxSingleWaitMs: 5_000,
      maxTotalWaitMs: 5_000,
    });
    const secondaryRateLimit = rateLimit({
      remaining: 10,
      retryAfterSeconds: 2,
    });
    const attempt = vi
      .fn()
      .mockRejectedValueOnce(
        new GithubRepositoryFetchError(
          "GITHUB_REPOSITORY_FETCH_RATE_LIMITED",
          { status: 403, rateLimit: secondaryRateLimit, retryable: true },
        ),
      )
      .mockResolvedValueOnce(result());

    await controller.execute(attempt);

    expect(waits).toEqual([2_000]);
    expect(attempt).toHaveBeenCalledTimes(2);
  });

  it("stops a secondary rate limit without Retry-After", async () => {
    const { controller, waits } = createController();
    const secondaryRateLimit = rateLimit({
      remaining: 10,
      retryAfterSeconds: null,
    });

    const error = await expectStopped(
      controller.execute(() =>
        Promise.reject(
          new GithubRepositoryFetchError(
            "GITHUB_REPOSITORY_FETCH_RATE_LIMITED",
            { status: 403, rateLimit: secondaryRateLimit, retryable: true },
          ),
        ),
      ),
      {
        classification: "SECONDARY_RATE_LIMIT",
        stopReason: "SECONDARY_RATE_LIMIT_RETRY_AFTER_UNAVAILABLE",
      },
    );

    expect(waits).toEqual([]);
    expect(error.statistics.requestsCount).toBe(1);

    const blockedAttempt = vi.fn().mockResolvedValue(result());
    await expectStopped(controller.execute(blockedAttempt), {
      classification: "SECONDARY_RATE_LIMIT",
      stopReason: "SECONDARY_RATE_LIMIT_RETRY_AFTER_UNAVAILABLE",
    });
    expect(blockedAttempt).not.toHaveBeenCalled();
  });

  it("stops when secondary Retry-After exceeds the wait budget", async () => {
    const { controller } = createController({
      maxSingleWaitMs: 1_000,
      maxTotalWaitMs: 1_000,
    });
    const secondaryRateLimit = rateLimit({ retryAfterSeconds: 2 });

    await expectStopped(
      controller.execute(() =>
        Promise.reject(
          new GithubRepositoryFetchError(
            "GITHUB_REPOSITORY_FETCH_RATE_LIMITED",
            { status: 429, rateLimit: secondaryRateLimit, retryable: true },
          ),
        ),
      ),
      {
        classification: "SECONDARY_RATE_LIMIT",
        stopReason: "SECONDARY_RATE_LIMIT_WAIT_BUDGET_EXCEEDED",
      },
    );
  });

  it("does not retry a non-retryable failure", async () => {
    const { controller, waits } = createController();
    const failure = new GithubRepositoryFetchError(
      "GITHUB_REPOSITORY_FETCH_AUTHENTICATION_ERROR",
      { status: 401 },
    );
    const attempt = vi.fn().mockRejectedValue(failure);

    const error = await expectStopped(controller.execute(attempt), {
      classification: "NON_RETRYABLE",
      stopReason: "NON_RETRYABLE_FAILURE",
      sourceCode: failure.code,
      sourceStatus: 401,
    });

    expect(attempt).toHaveBeenCalledOnce();
    expect(waits).toEqual([]);
    expect(error.statistics.retryCount).toBe(0);
  });

  it("preserves a safe upstream status for later failure classification", async () => {
    const { controller } = createController();

    const error = await expectStopped(
      controller.execute(() =>
        Promise.reject(
          new GithubRepositoryFetchError(
            "GITHUB_REPOSITORY_FETCH_REQUEST_ERROR",
            { status: 422 },
          ),
        ),
      ),
      {
        classification: "NON_RETRYABLE",
        stopReason: "NON_RETRYABLE_FAILURE",
        sourceStatus: 422,
      },
    );

    expect(error.statistics.requestsCount).toBe(1);
  });

  it("keeps a coherent rate limit snapshot from one response", async () => {
    const { controller } = createController();
    const first = rateLimit({
      limit: 30,
      remaining: 10,
      used: 20,
      resetAt: "2026-08-11T09:00:00.000Z",
    });
    const lowest = rateLimit({
      limit: 60,
      remaining: 5,
      used: 55,
      resetAt: "2026-08-11T10:00:00.000Z",
    });
    const latestTie = rateLimit({
      limit: 90,
      remaining: 5,
      used: 85,
      resetAt: "2026-08-11T11:00:00.000Z",
    });

    await controller.execute(() => Promise.resolve(result(first)));
    await controller.execute(() => Promise.resolve(result(lowest)));
    await controller.execute(() => Promise.resolve(result(latestTie)));

    expect(controller.getStatistics().rateLimit).toEqual(latestTie);
  });

  it("emits bounded credential-safe failure statistics", async () => {
    const upstreamSecret = "github_pat_request_controller_secret";
    const { controller } = createController();

    const error = await expectStopped(
      controller.execute(() =>
        Promise.reject(new Error(`upstream leaked ${upstreamSecret}`)),
      ),
      {
        classification: "NON_RETRYABLE",
        stopReason: "NON_RETRYABLE_FAILURE",
      },
    );

    expect(error.statistics).toEqual({
      requestsCount: 1,
      retryCount: 0,
      totalWaitMs: 0,
      rateLimit: null,
    });
    expect(JSON.stringify(error)).not.toContain(upstreamSecret);
    expect(error.message).not.toContain(upstreamSecret);
  });

  it("preserves the existing fetch result contract through the retry wrapper", async () => {
    const { controller } = createController();
    const expected = result();
    const fetchRepositories = vi.fn().mockResolvedValue(expected);
    const service = new GithubRepositoryFetchRetryService(
      { fetchRepositories },
      controller,
    );

    const actual = await service.fetchRepositories({
      query: "trusted-query",
      page: 1,
      perPage: 100,
    });

    expect(actual).toBe(expected);
    expect(service.getStatistics().requestsCount).toBe(1);
  });

  it("preserves the B-2 acquisition result contract", async () => {
    const { controller } = createController();
    const fetchRepositories = vi.fn().mockResolvedValue(result());
    const retryService = new GithubRepositoryFetchRetryService(
      { fetchRepositories },
      controller,
    );
    const acquisitionService = new GithubMultiProfileAcquisitionService(
      retryService,
    );

    const acquisition = await acquisitionService.acquire({
      scheduledFor: now,
      profileIds: ["ai-llm"],
    });

    expect(acquisition).toMatchObject({
      registryVersion: "github-ai-search-profiles-v1",
      scheduledFor: now,
      profilesAttempted: 1,
      pagesRequested: 1,
      candidatesCount: 1,
      coverageIncomplete: false,
    });
    expect(retryService.getStatistics()).toMatchObject({
      requestsCount: 1,
      retryCount: 0,
    });
  });
});
