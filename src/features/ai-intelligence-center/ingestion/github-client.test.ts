import { inspect } from "node:util";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  GITHUB_API_VERSION,
  GithubApiClient,
  GithubApiError,
  createGithubApiClient,
  parseGithubRateLimitMetadata,
} from "@/features/ai-intelligence-center/ingestion/github-client";

vi.mock("server-only", () => ({}));

const githubToken = "github_pat_test_token";

function jsonResponse(
  body: unknown,
  init: ResponseInit = {},
) {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: {
      "content-type": "application/json",
      ...init.headers,
    },
  });
}

function createClient(
  fetchImpl: typeof fetch,
  timeoutMs = 1_000,
) {
  return new GithubApiClient({
    tokenProvider: () => githubToken,
    fetchImpl,
    timeoutMs,
  });
}

async function expectGithubError(
  promise: Promise<unknown>,
  code: GithubApiError["code"],
) {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(GithubApiError);
    expect(error).toMatchObject({ code });
    return error as GithubApiError;
  }

  throw new Error("Expected a GithubApiError.");
}

afterEach(() => {
  vi.useRealTimers();
});

describe("GithubApiClient", () => {
  it("sends an authenticated, versioned, server-side GET request", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse(
        { items: [{ id: 123 }] },
        {
          status: 200,
          headers: {
            "x-ratelimit-limit": "30",
            "x-ratelimit-remaining": "29",
            "x-ratelimit-used": "1",
            "x-ratelimit-reset": "1786435200",
            "x-ratelimit-resource": "search",
          },
        },
      ),
    );
    const client = createClient(fetchImpl);

    const result = await client.request<{ items: Array<{ id: number }> }>(
      "/search/repositories",
      {
        query: {
          q: "ai stars:>=50",
          sort: "stars",
          archived: false,
          ignored: undefined,
        },
      },
    );

    expect(result).toEqual({
      data: { items: [{ id: 123 }] },
      status: 200,
      rateLimit: {
        limit: 30,
        remaining: 29,
        used: 1,
        resetAt: "2026-08-11T08:00:00.000Z",
        resource: "search",
        retryAfterSeconds: null,
      },
    });

    expect(fetchImpl).toHaveBeenCalledOnce();
    const [url, request] = fetchImpl.mock.calls[0];

    expect(url).toBeInstanceOf(URL);
    expect(String(url)).toBe(
      "https://api.github.com/search/repositories?q=ai+stars%3A%3E%3D50&sort=stars&archived=false",
    );
    expect(request).toMatchObject({
      method: "GET",
      cache: "no-store",
    });
    expect(request?.headers).toEqual({
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${githubToken}`,
      "User-Agent": "ai-workbench-ai-intelligence",
      "X-GitHub-Api-Version": GITHUB_API_VERSION,
    });
    expect(request?.signal).toBeInstanceOf(AbortSignal);
  });

  it("reads GITHUB_TOKEN only through the server-side factory", async () => {
    vi.stubEnv("GITHUB_TOKEN", githubToken);
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({ ok: true }, { status: 200 }),
    );

    await createGithubApiClient({ fetchImpl }).request("/zen");

    expect(fetchImpl.mock.calls[0][1]?.headers).toMatchObject({
      Authorization: `Bearer ${githubToken}`,
    });
  });

  it("does not expose the token when the client is serialized", () => {
    const client = createClient(vi.fn<typeof fetch>());

    expect(JSON.stringify(client)).not.toContain(githubToken);
    expect(Object.values(client)).not.toContain(githubToken);
    expect(inspect(client)).not.toContain(githubToken);
  });

  it.each(["", "token with spaces", "token\nwith-newline"])(
    "fails closed for an invalid server-side token",
    (token) => {
      expect(
        () =>
          new GithubApiClient({
            tokenProvider: () => token,
            fetchImpl: vi.fn<typeof fetch>(),
          }),
      ).toThrowError(
        expect.objectContaining({
          code: "GITHUB_API_CONFIGURATION_ERROR",
          message: "GitHub API client configuration is invalid.",
        }),
      );
    },
  );

  it("fails closed when GITHUB_TOKEN is missing", () => {
    vi.stubEnv("GITHUB_TOKEN", "");

    expect(() => createGithubApiClient()).toThrowError(
      expect.objectContaining({
        code: "GITHUB_API_CONFIGURATION_ERROR",
      }),
    );
  });

  it.each(["https://example.com/repos", "//example.com/repos", "repos"])(
    "rejects a request path outside the fixed GitHub API origin",
    async (path) => {
      const fetchImpl = vi.fn<typeof fetch>();
      const client = createClient(fetchImpl);

      await expectGithubError(
        client.request(path),
        "GITHUB_API_CONFIGURATION_ERROR",
      );
      expect(fetchImpl).not.toHaveBeenCalled();
    },
  );

  it.each([
    [401, "GITHUB_API_AUTHENTICATION_ERROR", false],
    [403, "GITHUB_API_FORBIDDEN", false],
    [404, "GITHUB_API_NOT_FOUND", false],
    [422, "GITHUB_API_VALIDATION_ERROR", false],
    [500, "GITHUB_API_SERVER_ERROR", true],
    [418, "GITHUB_API_RESPONSE_ERROR", false],
  ] as const)(
    "converts HTTP %i into a stable structured error",
    async (status, code, retryable) => {
      const upstreamSecret = "github_pat_upstream_secret";
      const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
        jsonResponse(
          { message: `Request failed with ${upstreamSecret}` },
          { status },
        ),
      );
      const client = createClient(fetchImpl);

      const error = await expectGithubError(client.request("/resource"), code);

      expect(error).toMatchObject({ status, retryable });
      expect(error.message).not.toContain(upstreamSecret);
      expect(JSON.stringify(error)).not.toContain(upstreamSecret);
      expect(JSON.stringify(error)).not.toContain(githubToken);
    },
  );

  it("classifies a primary rate limit and preserves reset metadata", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse(
        { message: "API rate limit exceeded" },
        {
          status: 403,
          headers: {
            "x-ratelimit-limit": "30",
            "x-ratelimit-remaining": "0",
            "x-ratelimit-used": "30",
            "x-ratelimit-reset": "1786435200",
            "x-ratelimit-resource": "search",
          },
        },
      ),
    );

    const error = await expectGithubError(
      createClient(fetchImpl).request("/search/repositories"),
      "GITHUB_API_RATE_LIMITED",
    );

    expect(error).toMatchObject({
      status: 403,
      retryable: true,
      rateLimit: {
        limit: 30,
        remaining: 0,
        used: 30,
        resetAt: "2026-08-11T08:00:00.000Z",
        resource: "search",
        retryAfterSeconds: null,
      },
    });
  });

  it.each([
    [403, { message: "You have exceeded a secondary rate limit." }],
    [429, { message: "Too many requests" }],
  ] as const)(
    "classifies HTTP %i as a secondary rate limit without exposing its body",
    async (status, body) => {
      const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
        jsonResponse(body, {
          status,
          headers: {
            "retry-after": "60",
            "x-ratelimit-remaining": "25",
            "x-ratelimit-resource": "search",
          },
        }),
      );

      const error = await expectGithubError(
        createClient(fetchImpl).request("/search/repositories"),
        "GITHUB_API_RATE_LIMITED",
      );

      expect(error).toMatchObject({
        status,
        retryable: true,
        rateLimit: {
          remaining: 25,
          resource: "search",
          retryAfterSeconds: 60,
        },
      });
      expect(error.message).not.toContain(body.message);
    },
  );

  it("returns null for malformed or unsafe rate-limit header values", () => {
    const headers = new Headers({
      "retry-after": "soon",
      "x-ratelimit-limit": "-1",
      "x-ratelimit-remaining": "not-a-number",
      "x-ratelimit-reset": "999999999999999999999",
      "x-ratelimit-resource": "  ",
      "x-ratelimit-used": "1.5",
    });

    expect(parseGithubRateLimitMetadata(headers)).toEqual({
      limit: null,
      remaining: null,
      used: null,
      resetAt: null,
      resource: null,
      retryAfterSeconds: null,
    });
  });

  it("returns a stable retryable network error", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new Error(`Network failed for Bearer ${githubToken}`));

    const error = await expectGithubError(
      createClient(fetchImpl).request("/zen"),
      "GITHUB_API_NETWORK_ERROR",
    );

    expect(error.retryable).toBe(true);
    expect(error.message).not.toContain(githubToken);
    expect(JSON.stringify(error)).not.toContain(githubToken);
  });

  it("aborts requests after the configured timeout", async () => {
    vi.useFakeTimers();
    const fetchImpl = vi.fn<typeof fetch>().mockImplementation(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        }),
    );
    const request = createClient(fetchImpl, 50).request("/zen");
    const errorResult = expectGithubError(
      request,
      "GITHUB_API_TIMEOUT",
    );

    await vi.advanceTimersByTimeAsync(50);

    const error = await errorResult;
    expect(error.retryable).toBe(true);
    expect(fetchImpl.mock.calls[0][1]?.signal?.aborted).toBe(true);
  });

  it("rejects an invalid success payload without exposing it", async () => {
    const upstreamSecret = "github_pat_invalid_json_secret";
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(`not-json ${upstreamSecret}`, { status: 200 }),
    );

    const error = await expectGithubError(
      createClient(fetchImpl).request("/zen"),
      "GITHUB_API_INVALID_RESPONSE",
    );

    expect(error.message).not.toContain(upstreamSecret);
    expect(error.status).toBe(200);
  });
});
