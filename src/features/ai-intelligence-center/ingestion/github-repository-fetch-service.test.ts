import { describe, expect, it, vi } from "vitest";

import {
  GithubApiError,
  type GithubApiResponse,
} from "@/features/ai-intelligence-center/ingestion/github-client";
import {
  GithubRepositoryFetchError,
  GithubRepositoryFetchService,
} from "@/features/ai-intelligence-center/ingestion/github-repository-fetch-service";

vi.mock("server-only", () => ({}));

const rateLimit = {
  limit: 30,
  remaining: 29,
  used: 1,
  resetAt: "2026-08-11T08:00:00.000Z",
  resource: "search",
  retryAfterSeconds: null,
};

function githubRepository(overrides: Record<string, unknown> = {}) {
  return {
    id: 123456789,
    owner: { login: "openai" },
    name: "example-ai",
    full_name: "openai/example-ai",
    html_url: "https://github.com/openai/example-ai",
    description: "Example AI repository",
    language: "TypeScript",
    topics: ["ai"],
    license: { spdx_id: "MIT" },
    archived: false,
    fork: false,
    created_at: "2025-01-01T00:00:00Z",
    updated_at: "2026-08-11T01:00:00Z",
    pushed_at: "2026-08-11T00:30:00Z",
    stargazers_count: 1200,
    forks_count: 120,
    open_issues_count: 12,
    ...overrides,
  };
}

function githubResponse(
  data: unknown,
): GithubApiResponse<unknown> {
  return {
    data,
    status: 200,
    rateLimit,
  };
}

async function expectFetchError(
  promise: Promise<unknown>,
  code: GithubRepositoryFetchError["code"],
) {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(GithubRepositoryFetchError);
    expect(error).toMatchObject({ code });
    return error as GithubRepositoryFetchError;
  }

  throw new Error("Expected a GithubRepositoryFetchError.");
}

describe("GithubRepositoryFetchService", () => {
  it("fetches and normalizes one GitHub repository search page", async () => {
    const request = vi.fn().mockResolvedValue(
      githubResponse({
        total_count: 1,
        incomplete_results: false,
        items: [githubRepository()],
      }),
    );
    const service = new GithubRepositoryFetchService(
      { request },
      () => new Date("2026-08-11T02:30:00Z"),
    );

    const result = await service.fetchRepositories({
      query: " ai stars:>=50 ",
      sort: "stars",
      perPage: 50,
      page: 2,
    });

    expect(request).toHaveBeenCalledWith("/search/repositories", {
      query: {
        q: "ai stars:>=50",
        sort: "stars",
        order: "desc",
        per_page: 50,
        page: 2,
      },
    });
    expect(result).toMatchObject({
      totalCount: 1,
      incompleteResults: false,
      rateLimit,
      repositories: [
        {
          repository: {
            githubRepositoryId: 123456789,
            ownerLogin: "openai",
            repositoryName: "example-ai",
          },
          metrics: {
            githubRepositoryId: 123456789,
            stars: 1200,
            forks: 120,
            openIssues: 12,
            observedAt: "2026-08-11T02:30:00.000Z",
          },
        },
      ],
    });
  });

  it("applies bounded pagination defaults", async () => {
    const request = vi.fn().mockResolvedValue(
      githubResponse({
        total_count: 0,
        incomplete_results: false,
        items: [],
      }),
    );
    const service = new GithubRepositoryFetchService({ request });

    await service.fetchRepositories({ query: "ai" });

    expect(request).toHaveBeenCalledWith("/search/repositories", {
      query: {
        q: "ai",
        sort: undefined,
        order: "desc",
        per_page: 100,
        page: 1,
      },
    });
  });

  it.each([
    { query: "" },
    { query: "ai", perPage: 0 },
    { query: "ai", perPage: 101 },
    { query: "ai", page: 0 },
    { query: "ai", page: 1.5 },
    { query: "ai", sort: "invalid" as "stars" },
    { query: "ai", order: "invalid" as "desc" },
  ])("rejects invalid fetch configuration before requesting", async (input) => {
    const request = vi.fn();
    const service = new GithubRepositoryFetchService({ request });

    await expectFetchError(
      service.fetchRepositories(input),
      "GITHUB_REPOSITORY_FETCH_CONFIGURATION_ERROR",
    );
    expect(request).not.toHaveBeenCalled();
  });

  it.each([
    [
      new GithubApiError("GITHUB_API_AUTHENTICATION_ERROR", { status: 401 }),
      "GITHUB_REPOSITORY_FETCH_AUTHENTICATION_ERROR",
    ],
    [
      new GithubApiError("GITHUB_API_RATE_LIMITED", {
        status: 403,
        rateLimit,
        retryable: true,
      }),
      "GITHUB_REPOSITORY_FETCH_RATE_LIMITED",
    ],
    [
      new GithubApiError("GITHUB_API_SERVER_ERROR", {
        status: 503,
        retryable: true,
      }),
      "GITHUB_REPOSITORY_FETCH_REQUEST_ERROR",
    ],
  ] as const)("maps client failures into fetch errors", async (source, code) => {
    const request = vi.fn().mockRejectedValue(source);
    const service = new GithubRepositoryFetchService({ request });

    const error = await expectFetchError(
      service.fetchRepositories({ query: "ai" }),
      code,
    );

    expect(error).toMatchObject({
      status: source.status,
      rateLimit: source.rateLimit,
      retryable: source.retryable,
    });
    expect(error.message).not.toContain(source.message);
  });

  it("does not expose unknown request failures", async () => {
    const upstreamSecret = "github_pat_fetch_secret";
    const request = vi
      .fn()
      .mockRejectedValue(new Error(`Request leaked ${upstreamSecret}`));
    const service = new GithubRepositoryFetchService({ request });

    const error = await expectFetchError(
      service.fetchRepositories({ query: "ai" }),
      "GITHUB_REPOSITORY_FETCH_REQUEST_ERROR",
    );

    expect(error.message).not.toContain(upstreamSecret);
    expect(JSON.stringify(error)).not.toContain(upstreamSecret);
  });

  it("maps an invalid GitHub payload without exposing raw fields", async () => {
    const upstreamSecret = "github_pat_payload_secret";
    const request = vi.fn().mockResolvedValue(
      githubResponse({
        total_count: 1,
        incomplete_results: false,
        items: [githubRepository({ id: upstreamSecret })],
      }),
    );
    const service = new GithubRepositoryFetchService({ request });

    const error = await expectFetchError(
      service.fetchRepositories({ query: "ai" }),
      "GITHUB_REPOSITORY_FETCH_INVALID_RESPONSE",
    );

    expect(error).toMatchObject({
      status: 200,
      rateLimit,
      retryable: false,
    });
    expect(error.message).not.toContain(upstreamSecret);
    expect(JSON.stringify(error)).not.toContain(upstreamSecret);
  });
});
