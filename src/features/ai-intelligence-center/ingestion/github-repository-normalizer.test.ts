import { describe, expect, it, vi } from "vitest";

import {
  GithubRepositoryNormalizationError,
  normalizeGithubRepository,
  normalizeGithubRepositorySearchResponse,
} from "@/features/ai-intelligence-center/ingestion/github-repository-normalizer";

vi.mock("server-only", () => ({}));

const observedAt = new Date("2026-08-11T10:30:00+08:00");

function githubRepository(overrides: Record<string, unknown> = {}) {
  return {
    id: 123456789,
    owner: { login: "openai" },
    name: "example-ai",
    full_name: "openai/example-ai",
    html_url: "https://github.com/openai/example-ai",
    description: "Example AI repository",
    language: "TypeScript",
    topics: ["ai", "agents", "ai"],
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

describe("GitHub repository normalizer", () => {
  it("isolates GitHub fields in a normalized repository and metrics snapshot", () => {
    expect(normalizeGithubRepository(githubRepository(), observedAt)).toEqual({
      repository: {
        githubRepositoryId: 123456789,
        ownerLogin: "openai",
        repositoryName: "example-ai",
        fullName: "openai/example-ai",
        htmlUrl: "https://github.com/openai/example-ai",
        description: "Example AI repository",
        language: "TypeScript",
        githubTopics: ["ai", "agents"],
        licenseSpdx: "MIT",
        isArchived: false,
        isFork: false,
        githubCreatedAt: "2025-01-01T00:00:00.000Z",
        githubUpdatedAt: "2026-08-11T01:00:00.000Z",
        githubPushedAt: "2026-08-11T00:30:00.000Z",
      },
      metrics: {
        githubRepositoryId: 123456789,
        stars: 1200,
        forks: 120,
        openIssues: 12,
        observedAt: "2026-08-11T02:30:00.000Z",
      },
    });
  });

  it("normalizes nullable fields and a missing topics collection", () => {
    const normalized = normalizeGithubRepository(
      githubRepository({
        description: null,
        language: null,
        topics: undefined,
        license: null,
        pushed_at: null,
      }),
      observedAt,
    );

    expect(normalized.repository).toMatchObject({
      description: null,
      language: null,
      githubTopics: [],
      licenseSpdx: null,
      githubPushedAt: null,
    });
  });

  it("preserves repository description text without presentation formatting", () => {
    const normalized = normalizeGithubRepository(
      githubRepository({ description: "  Repository description  " }),
      observedAt,
    );

    expect(normalized.repository.description).toBe(
      "  Repository description  ",
    );
  });

  it("normalizes an empty search response without inventing repositories", () => {
    expect(
      normalizeGithubRepositorySearchResponse(
        {
          total_count: 0,
          incomplete_results: false,
          items: [],
        },
        observedAt,
      ),
    ).toEqual({
      totalCount: 0,
      incompleteResults: false,
      repositories: [],
    });
  });

  it("records the invalid item index without exposing upstream fields", () => {
    try {
      normalizeGithubRepositorySearchResponse(
        {
          total_count: 2,
          incomplete_results: false,
          items: [githubRepository(), githubRepository({ id: -1 })],
        },
        observedAt,
      );
    } catch (error) {
      expect(error).toBeInstanceOf(GithubRepositoryNormalizationError);
      expect(error).toMatchObject({
        message: "GitHub repository response is invalid.",
        repositoryIndex: 1,
      });
      expect(JSON.stringify(error)).not.toContain("Example AI repository");
      return;
    }

    throw new Error("Expected normalization to fail.");
  });

  it.each([
    ["repository id", { id: 0 }],
    ["unsafe repository id", { id: Number.MAX_SAFE_INTEGER + 1 }],
    ["owner", { owner: null }],
    ["owner login", { owner: { login: "" } }],
    ["repository name", { name: "" }],
    ["full name", { full_name: null }],
    ["GitHub URL", { html_url: "https://example.com/openai/example-ai" }],
    ["description", { description: 123 }],
    ["language", { language: [] }],
    ["topics", { topics: ["ai", 123] }],
    ["license", { license: { spdx_id: [] } }],
    ["archived flag", { archived: "false" }],
    ["fork flag", { fork: 0 }],
    ["created timestamp", { created_at: "not-a-date" }],
    ["updated timestamp", { updated_at: null }],
    ["pushed timestamp", { pushed_at: "not-a-date" }],
    ["stars", { stargazers_count: -1 }],
    ["forks", { forks_count: 1.5 }],
    ["open issues", { open_issues_count: Number.NaN }],
  ])("rejects an invalid %s", (_field, overrides) => {
    expect(() =>
      normalizeGithubRepository(githubRepository(overrides), observedAt),
    ).toThrowError(GithubRepositoryNormalizationError);
  });

  it.each([
    null,
    {},
    { total_count: -1, incomplete_results: false, items: [] },
    { total_count: 0, incomplete_results: "false", items: [] },
    { total_count: 0, incomplete_results: false, items: null },
  ])("rejects an invalid search response", (response) => {
    expect(() =>
      normalizeGithubRepositorySearchResponse(response, observedAt),
    ).toThrowError(GithubRepositoryNormalizationError);
  });

  it("rejects an invalid observation time", () => {
    expect(() =>
      normalizeGithubRepository(githubRepository(), new Date("invalid")),
    ).toThrowError(GithubRepositoryNormalizationError);
  });
});
