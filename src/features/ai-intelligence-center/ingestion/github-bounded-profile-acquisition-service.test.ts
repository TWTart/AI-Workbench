import { describe, expect, it, vi } from "vitest";

import type { NormalizedGithubRepositorySnapshot } from "@/features/ai-intelligence-center/ingestion/github-repository-domain";
import {
  GithubBoundedProfileAcquisitionService,
} from "@/features/ai-intelligence-center/ingestion/github-bounded-profile-acquisition-service";
import type {
  GithubMultiProfileAcquisitionRequest,
  GithubMultiProfileAcquisitionResult,
} from "@/features/ai-intelligence-center/ingestion/github-multi-profile-acquisition-service";
import {
  GithubRepositoryFetchError,
  type GithubRepositoryFetchRequest,
  type GithubRepositoryFetchResult,
} from "@/features/ai-intelligence-center/ingestion/github-repository-fetch-service";
import {
  GithubRunRequestController,
  GithubRunRequestStoppedError,
} from "@/features/ai-intelligence-center/ingestion/github-run-request-controller";
import type { GithubAiSearchProfileId } from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry";

vi.mock("server-only", () => ({}));

const registryVersion = "github-ai-search-profiles-v1" as const;
const scheduledFor = "2026-08-11T08:30:00.000Z";
const rateLimit = {
  limit: 30,
  remaining: 29,
  used: 1,
  resetAt: "2026-08-11T09:00:00.000Z",
  resource: "search",
  retryAfterSeconds: null,
};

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
      githubUpdatedAt: "2026-08-11T08:00:00.000Z",
      githubPushedAt: "2026-08-11T08:00:00.000Z",
    },
    metrics: {
      githubRepositoryId,
      stars: 100,
      forks: 10,
      openIssues: 1,
      observedAt: scheduledFor,
    },
  };
}

function profileResult(
  profileId: GithubAiSearchProfileId,
  githubRepositoryId: number,
): GithubMultiProfileAcquisitionResult {
  const repository = snapshot(githubRepositoryId);
  const candidate = {
    profileId,
    page: 1,
    itemOrder: 1,
    snapshot: repository,
  } as const;

  return {
    registryVersion,
    scheduledFor,
    profilesAttempted: 1,
    pagesRequested: 1,
    candidatesCount: 1,
    coverageIncomplete: false,
    profiles: [
      {
        profileId,
        pagesRequested: 1,
        candidatesCount: 1,
        coverageIncomplete: false,
        stopReason: "TRUSTED_TOTAL_COUNT_REACHED",
        pages: [],
        candidates: [candidate],
      },
    ],
    candidates: [candidate],
  };
}

function requestedProfileId(request: GithubMultiProfileAcquisitionRequest) {
  const profileId = request.profileIds?.[0];

  if (profileId !== "ai-llm" && profileId !== "ai-tools") {
    throw new Error("Unexpected profile ID in test.");
  }

  return profileId;
}

describe("GithubBoundedProfileAcquisitionService", () => {
  it("uses production concurrency one and preserves registry order", async () => {
    const calls: GithubAiSearchProfileId[] = [];
    const profileAcquirer = {
      acquire: vi.fn(async (request: GithubMultiProfileAcquisitionRequest) => {
        const profileId = requestedProfileId(request);
        calls.push(profileId);
        return profileResult(profileId, calls.length);
      }),
    };
    const service = new GithubBoundedProfileAcquisitionService(
      {},
      { profileAcquirer },
    );

    const result = await service.acquire({
      scheduledFor,
      profileIds: ["ai-tools", "ai-llm"],
    });

    expect(service.concurrency).toBe(1);
    expect(calls).toEqual(["ai-llm", "ai-tools"]);
    expect(result.profiles.map(({ profileId }) => profileId)).toEqual([
      "ai-llm",
      "ai-tools",
    ]);
    expect(result.candidates.map(({ profileId }) => profileId)).toEqual([
      "ai-llm",
      "ai-tools",
    ]);
  });

  it("keeps profile output deterministic at concurrency two", async () => {
    let completeFirst: (
      result: GithubMultiProfileAcquisitionResult,
    ) => void = () => undefined;
    let completeSecond: (
      result: GithubMultiProfileAcquisitionResult,
    ) => void = () => undefined;
    const first = new Promise<GithubMultiProfileAcquisitionResult>((resolve) => {
      completeFirst = resolve;
    });
    const second = new Promise<GithubMultiProfileAcquisitionResult>((resolve) => {
      completeSecond = resolve;
    });
    const profileAcquirer = {
      acquire: vi.fn((request: GithubMultiProfileAcquisitionRequest) =>
        requestedProfileId(request) === "ai-llm" ? first : second,
      ),
    };
    const service = new GithubBoundedProfileAcquisitionService(
      { concurrency: 2 },
      { profileAcquirer },
    );
    const acquisition = service.acquire({
      scheduledFor,
      profileIds: ["ai-llm", "ai-tools"],
    });

    completeSecond(profileResult("ai-tools", 2));
    completeFirst(profileResult("ai-llm", 1));

    const result = await acquisition;
    expect(result.profiles.map(({ profileId }) => profileId)).toEqual([
      "ai-llm",
      "ai-tools",
    ]);
  });

  it("uses one shared controller so concurrent workers cannot duplicate retries", async () => {
    const controller = new GithubRunRequestController(
      {
        maxAttempts: 5,
        maxRetries: 1,
        baseBackoffMs: 1,
        maxSingleWaitMs: 1,
        maxTotalWaitMs: 1,
      },
      { sleep: async () => undefined },
    );
    const transientFailure = new GithubRepositoryFetchError(
      "GITHUB_REPOSITORY_FETCH_REQUEST_ERROR",
      { status: 503, retryable: true },
    );
    const attemptsByQuery = new Map<string, number>();
    const fetcher = {
      fetchRepositories: vi
        .fn<
          (request: GithubRepositoryFetchRequest) =>
            Promise<GithubRepositoryFetchResult>
        >()
        .mockImplementation(async (request) => {
          const attempts = (attemptsByQuery.get(request.query) ?? 0) + 1;
          attemptsByQuery.set(request.query, attempts);

          if (attempts === 1) {
            throw transientFailure;
          }

          return {
          totalCount: 1,
          incompleteResults: false,
          repositories: [snapshot(1)],
          rateLimit,
          };
        }),
    };
    const service = new GithubBoundedProfileAcquisitionService(
      { concurrency: 2 },
      { controller, fetcher },
    );

    await expect(
      service.acquire({
        scheduledFor,
        profileIds: ["ai-llm", "ai-tools"],
      }),
    ).rejects.toMatchObject({
      classification: "RETRY_EXHAUSTED",
      stopReason: "RETRY_BUDGET_EXHAUSTED",
      statistics: {
        requestsCount: 3,
        retryCount: 1,
      },
    });
    expect(fetcher.fetchRepositories).toHaveBeenCalledTimes(3);
  });

  it("does not let another worker bypass a stopped rate limit controller", async () => {
    const controller = new GithubRunRequestController();
    const secondaryRateLimit = {
      ...rateLimit,
      remaining: 10,
      retryAfterSeconds: null,
    };
    const fetcher = {
      fetchRepositories: vi
        .fn()
        .mockRejectedValue(
          new GithubRepositoryFetchError(
            "GITHUB_REPOSITORY_FETCH_RATE_LIMITED",
            {
              status: 429,
              rateLimit: secondaryRateLimit,
              retryable: true,
            },
          ),
        ),
    };
    const service = new GithubBoundedProfileAcquisitionService(
      { concurrency: 2 },
      { controller, fetcher },
    );

    try {
      await service.acquire({
        scheduledFor,
        profileIds: ["ai-llm", "ai-tools"],
      });
    } catch (error) {
      expect(error).toBeInstanceOf(GithubRunRequestStoppedError);
      expect(error).toMatchObject({
        classification: "SECONDARY_RATE_LIMIT",
        stopReason: "SECONDARY_RATE_LIMIT_RETRY_AFTER_UNAVAILABLE",
      });
      expect(fetcher.fetchRepositories).toHaveBeenCalledOnce();
      return;
    }

    throw new Error("Expected the shared controller to stop acquisition.");
  });

  it("rethrows an existing failure without changing its classification", async () => {
    const stableFailure = new GithubRunRequestStoppedError({
      classification: "NON_RETRYABLE",
      stopReason: "NON_RETRYABLE_FAILURE",
      sourceCode: "GITHUB_REPOSITORY_FETCH_AUTHENTICATION_ERROR",
      sourceStatus: 401,
      statistics: {
        requestsCount: 1,
        retryCount: 0,
        totalWaitMs: 0,
        rateLimit: null,
      },
    });
    const profileAcquirer = {
      acquire: vi.fn().mockRejectedValue(stableFailure),
    };
    const service = new GithubBoundedProfileAcquisitionService(
      { concurrency: 2 },
      { profileAcquirer },
    );

    await expect(
      service.acquire({
        scheduledFor,
        profileIds: ["ai-llm", "ai-tools"],
      }),
    ).rejects.toBe(stableFailure);
  });
});
