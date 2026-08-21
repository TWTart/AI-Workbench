import { describe, expect, it, vi } from "vitest";

import type { NormalizedGithubRepositorySnapshot } from "@/features/ai-intelligence-center/ingestion/github-repository-domain";
import {
  GithubRepositoryFetchError,
  type GithubRepositoryFetchRequest,
  type GithubRepositoryFetchResult,
} from "@/features/ai-intelligence-center/ingestion/github-repository-fetch-service";
import type { GithubSearchProfileAcquisitionSelection } from "@/features/ai-intelligence-center/ingestion/github-search-profile-contract";
import { GithubMultiProfileAcquisitionService } from "@/features/ai-intelligence-center/ingestion/github-multi-profile-acquisition-service";
import type {
  GithubAiSearchProfileId,
  GithubAiSearchProfileRegistryVersion,
} from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry";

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

function page(
  repositories: NormalizedGithubRepositorySnapshot[],
  options: {
    totalCount?: number;
    incompleteResults?: boolean;
  } = {},
): GithubRepositoryFetchResult {
  return {
    totalCount: options.totalCount ?? repositories.length,
    incompleteResults: options.incompleteResults ?? false,
    repositories,
    rateLimit,
  };
}

function selection(
  profiles: Array<{
    id: GithubAiSearchProfileId;
    query?: string;
    perPage?: number;
    pageLimit?: number;
    resultLimit?: number;
  }>,
): GithubSearchProfileAcquisitionSelection<
  GithubAiSearchProfileRegistryVersion,
  GithubAiSearchProfileId
> {
  return {
    registryVersion,
    scheduledFor,
    profiles: profiles.map((profile) => ({
      id: profile.id,
      query: profile.query ?? `${profile.id} trusted-query`,
      sort: "updated",
      order: "desc",
      perPage: profile.perPage ?? 100,
      pageLimit: profile.pageLimit ?? 3,
      resultLimit: profile.resultLimit ?? 300,
    })),
  };
}

function createService(
  fetchRepositories: (
    request: GithubRepositoryFetchRequest,
  ) => Promise<GithubRepositoryFetchResult>,
  resolvedSelection: GithubSearchProfileAcquisitionSelection<
    GithubAiSearchProfileRegistryVersion,
    GithubAiSearchProfileId
  >,
) {
  return new GithubMultiProfileAcquisitionService(
    { fetchRepositories },
    () => resolvedSelection,
  );
}

describe("GithubMultiProfileAcquisitionService", () => {
  it("executes trusted profiles sequentially in registry order", async () => {
    const calls: string[] = [];
    const fetchRepositories = vi
      .fn()
      .mockImplementation(async (request: GithubRepositoryFetchRequest) => {
        calls.push(request.query);
        return page([snapshot(calls.length)], { totalCount: 1 });
      });
    const service = new GithubMultiProfileAcquisitionService({
      fetchRepositories,
    });

    const result = await service.acquire({
      scheduledFor,
      profileIds: ["ai-tools", "ai-llm"],
    });

    expect(result.registryVersion).toBe(registryVersion);
    expect(result.scheduledFor).toBe(scheduledFor);
    expect(result.profiles.map(({ profileId }) => profileId)).toEqual([
      "ai-llm",
      "ai-tools",
    ]);
    expect(calls).toEqual([
      '"large language model" in:name,description,readme stars:>=50 pushed:>=2025-08-11 archived:false fork:false',
      '"ai tools" in:name,description,readme stars:>=50 pushed:>=2025-08-11 archived:false fork:false',
    ]);
    expect(fetchRepositories).toHaveBeenCalledTimes(2);
  });

  it("proves v2 coverage complete only after every selected query exhausts its trusted total", async () => {
    const fetchRepositories = vi
      .fn()
      .mockResolvedValueOnce(page([snapshot(1)], { totalCount: 1 }))
      .mockResolvedValueOnce(page([snapshot(2)], { totalCount: 1 }));
    const service = new GithubMultiProfileAcquisitionService({
      fetchRepositories,
    });

    const result = await service.acquire({
      scheduledFor,
      registryVersion: "github-ai-search-profiles-v2",
      profileIds: ["llm-primary-v2", "llm-topic-supplement-v2"],
    });

    expect(result).toMatchObject({
      registryVersion: "github-ai-search-profiles-v2",
      profilesAttempted: 2,
      pagesRequested: 2,
      candidatesCount: 2,
      coverageIncomplete: false,
      profiles: [
        {
          profileId: "llm-primary-v2",
          stopReason: "TRUSTED_TOTAL_COUNT_REACHED",
          coverageIncomplete: false,
        },
        {
          profileId: "llm-topic-supplement-v2",
          stopReason: "TRUSTED_TOTAL_COUNT_REACHED",
          coverageIncomplete: false,
        },
      ],
    });
    expect(
      fetchRepositories.mock.calls.map(([request]) => request.query),
    ).toEqual([
      '"large language model" in:name,description,readme stars:>=1500 pushed:>=2025-08-11 archived:false fork:false',
      "llm in:name,description,readme stars:>=10000 pushed:>=2025-08-11 archived:false fork:false",
    ]);
  });

  it("proves v3 high-signal coverage complete only from trusted totals", async () => {
    const fetchRepositories = vi
      .fn()
      .mockResolvedValueOnce(page([snapshot(1)], { totalCount: 1 }))
      .mockResolvedValueOnce(page([snapshot(2)], { totalCount: 1 }));
    const service = new GithubMultiProfileAcquisitionService({
      fetchRepositories,
    });

    const result = await service.acquire({
      scheduledFor,
      registryVersion: "github-ai-search-profiles-v3",
      profileIds: ["llm-primary-v3", "llm-topic-supplement-v3"],
    });

    expect(result).toMatchObject({
      registryVersion: "github-ai-search-profiles-v3",
      profilesAttempted: 2,
      pagesRequested: 2,
      candidatesCount: 2,
      coverageIncomplete: false,
      profiles: [
        {
          profileId: "llm-primary-v3",
          stopReason: "TRUSTED_TOTAL_COUNT_REACHED",
          coverageIncomplete: false,
        },
        {
          profileId: "llm-topic-supplement-v3",
          stopReason: "TRUSTED_TOTAL_COUNT_REACHED",
          coverageIncomplete: false,
        },
      ],
    });
    expect(
      fetchRepositories.mock.calls.map(([request]) => request.query),
    ).toEqual([
      '"large language model" in:name,description stars:>=1500 pushed:>=2025-08-11 archived:false fork:false',
      "llm in:name,description stars:>=10000 pushed:>=2025-08-11 archived:false fork:false",
    ]);
  });

  it("does not start the next profile before the current profile completes", async () => {
    let completeFirstRequest: (
      result: GithubRepositoryFetchResult,
    ) => void = () => undefined;
    const firstRequest = new Promise<GithubRepositoryFetchResult>((resolve) => {
      completeFirstRequest = resolve;
    });
    const fetchRepositories = vi
      .fn()
      .mockImplementationOnce(() => firstRequest)
      .mockResolvedValueOnce(page([snapshot(2)], { totalCount: 1 }));
    const service = createService(
      fetchRepositories,
      selection([{ id: "ai-llm" }, { id: "ai-tools" }]),
    );

    const acquisition = service.acquire({ scheduledFor });

    expect(fetchRepositories).toHaveBeenCalledOnce();

    completeFirstRequest(page([snapshot(1)], { totalCount: 1 }));
    await acquisition;

    expect(fetchRepositories).toHaveBeenCalledTimes(2);
  });

  it("continues a short page until a trusted total count is reached", async () => {
    const fetchRepositories = vi
      .fn()
      .mockResolvedValueOnce(page([snapshot(1)], { totalCount: 2 }))
      .mockResolvedValueOnce(page([snapshot(2)], { totalCount: 2 }));
    const service = createService(
      fetchRepositories,
      selection([{ id: "ai-llm" }]),
    );

    const result = await service.acquire({ scheduledFor });

    expect(fetchRepositories.mock.calls.map(([request]) => request.page)).toEqual(
      [1, 2],
    );
    expect(result).toMatchObject({
      registryVersion,
      profilesAttempted: 1,
      pagesRequested: 2,
      candidatesCount: 2,
      coverageIncomplete: false,
      profiles: [
        {
          profileId: "ai-llm",
          pagesRequested: 2,
          candidatesCount: 2,
          coverageIncomplete: false,
          stopReason: "TRUSTED_TOTAL_COUNT_REACHED",
        },
      ],
    });
  });

  it("stops on an empty page and marks credible exhaustion complete", async () => {
    const fetchRepositories = vi.fn().mockResolvedValue(page([], {
      totalCount: 0,
    }));
    const service = createService(
      fetchRepositories,
      selection([{ id: "ai-llm" }]),
    );

    const result = await service.acquire({ scheduledFor });

    expect(fetchRepositories).toHaveBeenCalledOnce();
    expect(result.profiles[0]).toMatchObject({
      stopReason: "EMPTY_PAGE",
      coverageIncomplete: false,
      candidatesCount: 0,
    });
  });

  it("marks an early empty page incomplete when total count is unresolved", async () => {
    const fetchRepositories = vi.fn().mockResolvedValue(page([], {
      totalCount: 5,
    }));
    const service = createService(
      fetchRepositories,
      selection([{ id: "ai-llm" }]),
    );

    const result = await service.acquire({ scheduledFor });

    expect(result.coverageIncomplete).toBe(true);
    expect(result.profiles[0]).toMatchObject({
      stopReason: "EMPTY_PAGE",
      coverageIncomplete: true,
    });
  });

  it("enforces the profile page limit without implementing unbounded pagination", async () => {
    const fetchRepositories = vi
      .fn()
      .mockResolvedValue(page([snapshot(1)], { totalCount: 10 }));
    const service = createService(
      fetchRepositories,
      selection([
        { id: "ai-llm", perPage: 1, pageLimit: 3, resultLimit: 10 },
      ]),
    );

    const result = await service.acquire({ scheduledFor });

    expect(fetchRepositories).toHaveBeenCalledTimes(3);
    expect(fetchRepositories.mock.calls.map(([request]) => request.page)).toEqual(
      [1, 2, 3],
    );
    expect(result.profiles[0]).toMatchObject({
      pagesRequested: 3,
      stopReason: "PROFILE_PAGE_LIMIT_REACHED",
      coverageIncomplete: true,
    });
  });

  it("enforces the per-profile result limit", async () => {
    const fetchRepositories = vi.fn().mockResolvedValue(
      page([snapshot(1), snapshot(2)], { totalCount: 10 }),
    );
    const service = createService(
      fetchRepositories,
      selection([
        { id: "ai-llm", perPage: 2, pageLimit: 3, resultLimit: 2 },
      ]),
    );

    const result = await service.acquire({ scheduledFor });

    expect(fetchRepositories).toHaveBeenCalledOnce();
    expect(result.profiles[0]).toMatchObject({
      candidatesCount: 2,
      stopReason: "PROFILE_RESULT_LIMIT_REACHED",
      coverageIncomplete: true,
    });
  });

  it("does not stop on incomplete results and preserves incomplete coverage", async () => {
    const fetchRepositories = vi
      .fn()
      .mockResolvedValueOnce(
        page([snapshot(1)], {
          totalCount: 1,
          incompleteResults: true,
        }),
      )
      .mockResolvedValueOnce(page([], { totalCount: 1 }));
    const service = createService(
      fetchRepositories,
      selection([{ id: "ai-llm" }]),
    );

    const result = await service.acquire({ scheduledFor });

    expect(fetchRepositories).toHaveBeenCalledTimes(2);
    expect(result.coverageIncomplete).toBe(true);
    expect(result.profiles[0]).toMatchObject({
      stopReason: "EMPTY_PAGE",
      coverageIncomplete: true,
    });
    expect(result.profiles[0].pages.map(({ incompleteResults }) => incompleteResults)).toEqual(
      [true, false],
    );
  });

  it("retains duplicate candidates with profile, page, and item attribution", async () => {
    const repeatedRepository = snapshot(42);
    const fetchRepositories = vi
      .fn()
      .mockResolvedValueOnce(page([repeatedRepository], { totalCount: 1 }))
      .mockResolvedValueOnce(page([repeatedRepository], { totalCount: 1 }));
    const service = createService(
      fetchRepositories,
      selection([{ id: "ai-llm" }, { id: "ai-tools" }]),
    );

    const result = await service.acquire({ scheduledFor });

    expect(result.candidatesCount).toBe(2);
    expect(
      result.candidates.map(({ profileId, page, itemOrder, snapshot }) => ({
        profileId,
        page,
        itemOrder,
        repositoryId: snapshot.repository.githubRepositoryId,
      })),
    ).toEqual([
      { profileId: "ai-llm", page: 1, itemOrder: 1, repositoryId: 42 },
      { profileId: "ai-tools", page: 1, itemOrder: 1, repositoryId: 42 },
    ]);
  });

  it("preserves each response rate limit snapshot without aggregating it", async () => {
    const secondRateLimit = {
      ...rateLimit,
      remaining: 28,
      used: 2,
    };
    const fetchRepositories = vi
      .fn()
      .mockResolvedValueOnce(page([snapshot(1)], { totalCount: 2 }))
      .mockResolvedValueOnce({
        ...page([snapshot(2)], { totalCount: 2 }),
        rateLimit: secondRateLimit,
      });
    const service = createService(
      fetchRepositories,
      selection([{ id: "ai-llm" }]),
    );

    const result = await service.acquire({ scheduledFor });

    expect(result.profiles[0].pages.map(({ rateLimit }) => rateLimit)).toEqual([
      rateLimit,
      secondRateLimit,
    ]);
  });

  it("propagates fetch failure immediately without retrying", async () => {
    const failure = new GithubRepositoryFetchError(
      "GITHUB_REPOSITORY_FETCH_REQUEST_ERROR",
      { retryable: true },
    );
    const fetchRepositories = vi.fn().mockRejectedValue(failure);
    const service = createService(
      fetchRepositories,
      selection([{ id: "ai-llm" }, { id: "ai-tools" }]),
    );

    await expect(service.acquire({ scheduledFor })).rejects.toBe(failure);
    expect(fetchRepositories).toHaveBeenCalledOnce();
  });
});
