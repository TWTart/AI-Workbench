import { readFileSync } from "node:fs";

import { describe, expect, it, vi } from "vitest";

import type { GithubRateLimitMetadata } from "@/features/ai-intelligence-center/ingestion/github-client";
import type {
  GithubMultiProfileAcquisitionResult,
  GithubProfileAcquisitionResult,
} from "@/features/ai-intelligence-center/ingestion/github-multi-profile-acquisition-service";
import type { NormalizedGithubRepositorySnapshot } from "@/features/ai-intelligence-center/ingestion/github-repository-domain";
import { GithubRunRequestStoppedError } from "@/features/ai-intelligence-center/ingestion/github-run-request-controller";
import type { GithubAiSearchProfileId } from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry";
import {
  GITHUB_AI_SOURCE_ADAPTER_V1_VERSION,
  GITHUB_AI_SOURCE_IDENTIFIER,
  GithubSourceAdapter,
  GithubSourceAdapterError,
  type GithubSourceAdapterRequest,
} from "@/features/ai-intelligence-center/sources/github-source-adapter";

vi.mock("server-only", () => ({}));

const registryVersion = "github-ai-search-profiles-v1" as const;
const scheduledFor = "2026-08-12T00:00:00.000Z";
const rateLimit: Readonly<GithubRateLimitMetadata> = Object.freeze({
  limit: 30,
  remaining: 20,
  used: 10,
  resetAt: "2026-08-12T01:00:00.000Z",
  resource: "search",
  retryAfterSeconds: null,
});

const request: GithubSourceAdapterRequest = Object.freeze({
  registryVersion,
  profileIds: Object.freeze(["ai-tools", "ai-llm"]),
  analysisContext: Object.freeze({
    scheduledFor,
    analysisAt: scheduledFor,
    analysisDate: "2026-08-12",
  }),
  executionMetadata: Object.freeze({ executionId: "execution-2.2.1" }),
});

function snapshot(
  githubRepositoryId: number,
  profileId: GithubAiSearchProfileId,
  githubUpdatedAt = "2026-08-11T22:00:00.000Z",
): NormalizedGithubRepositorySnapshot {
  return {
    repository: {
      githubRepositoryId,
      ownerLogin: "trusted-owner",
      repositoryName: `repository-${githubRepositoryId}`,
      fullName: `trusted-owner/repository-${githubRepositoryId}`,
      htmlUrl:
        `https://github.com/trusted-owner/repository-${githubRepositoryId}`,
      description: `Discovered by ${profileId}`,
      language: "TypeScript",
      githubTopics: ["ai", "tooling"],
      licenseSpdx: "MIT",
      isArchived: false,
      isFork: false,
      githubCreatedAt: "2025-01-01T00:00:00.000Z",
      githubUpdatedAt,
      githubPushedAt: githubUpdatedAt,
    },
    metrics: {
      githubRepositoryId,
      stars: 100 + githubRepositoryId,
      forks: 10,
      openIssues: 1,
      observedAt: scheduledFor,
    },
  };
}

function candidate(
  profileId: GithubAiSearchProfileId,
  itemOrder: number,
  repository: NormalizedGithubRepositorySnapshot,
) {
  return Object.freeze({
    profileId,
    page: 1,
    itemOrder,
    snapshot: repository,
  });
}

function profileResult(
  profileId: GithubAiSearchProfileId,
  candidates: ReturnType<typeof candidate>[],
  partial = false,
): GithubProfileAcquisitionResult {
  return Object.freeze({
    profileId,
    pagesRequested: 1,
    candidatesCount: candidates.length,
    coverageIncomplete: partial,
    stopReason: partial
      ? "PROFILE_PAGE_LIMIT_REACHED"
      : "TRUSTED_TOTAL_COUNT_REACHED",
    pages: Object.freeze([
      Object.freeze({
        page: 1,
        requestedPerPage: 100,
        candidatesReceived: candidates.length,
        candidatesAccepted: candidates.length,
        reportedTotalCount: candidates.length,
        incompleteResults: partial,
        rateLimit,
      }),
    ]),
    candidates: Object.freeze(candidates),
  });
}

function acquisitionResult(
  options: Readonly<{ partial?: boolean }> = {},
): GithubMultiProfileAcquisitionResult {
  const llmCandidates = [
    candidate("ai-llm", 1, snapshot(1, "ai-llm")),
    candidate("ai-llm", 2, snapshot(2, "ai-llm")),
  ];
  const toolCandidates = [
    candidate(
      "ai-tools",
      1,
      snapshot(1, "ai-tools", "2026-08-11T23:00:00.000Z"),
    ),
    candidate("ai-tools", 2, snapshot(3, "ai-tools")),
  ];
  const profiles = [
    profileResult("ai-llm", llmCandidates),
    profileResult("ai-tools", toolCandidates, options.partial),
  ];
  const candidates = [...llmCandidates, ...toolCandidates];

  return Object.freeze({
    registryVersion,
    scheduledFor,
    profilesAttempted: 2,
    pagesRequested: 2,
    candidatesCount: candidates.length,
    coverageIncomplete: options.partial ?? false,
    profiles: Object.freeze(profiles),
    candidates: Object.freeze(candidates),
  });
}

function requestStatistics(
  overrides: Partial<{
    requestsCount: number;
    retryCount: number;
    totalWaitMs: number;
    rateLimit: Readonly<GithubRateLimitMetadata> | null;
  }> = {},
) {
  return Object.freeze({
    requestsCount: 2,
    retryCount: 0,
    totalWaitMs: 0,
    rateLimit,
    ...overrides,
  });
}

function adapterFor(
  result: GithubMultiProfileAcquisitionResult,
  statistics = requestStatistics(),
) {
  const acquire = vi.fn(async () => result);
  const createAcquisitionSession = vi.fn(() => ({
    acquire,
    getRequestStatistics: () => statistics,
  }));

  return {
    adapter: new GithubSourceAdapter({ createAcquisitionSession }),
    acquire,
    createAcquisitionSession,
  };
}

describe("GithubSourceAdapter", () => {
  it("keeps the Adapter server-only and outside database and H-5 boundaries", () => {
    const source = readFileSync(
      new URL("./github-source-adapter.ts", import.meta.url),
      "utf8",
    );

    expect(source.startsWith('import "server-only";')).toBe(true);
    expect(source).not.toContain("createSupabaseAdminClient");
    expect(source).not.toContain(".from(");
    expect(source).not.toContain(".rpc(");
    expect(source).not.toContain("process.env");
    expect(source).not.toContain("GithubAiIntelligencePersistenceIntegrationService");
  });

  it("executes only registered Profiles through the frozen acquisition boundary", async () => {
    const { adapter, acquire, createAcquisitionSession } = adapterFor(
      acquisitionResult(),
    );

    const result = await adapter.acquire(request);

    expect(createAcquisitionSession).toHaveBeenCalledTimes(1);
    expect(acquire).toHaveBeenCalledWith({
      scheduledFor,
      registryVersion,
      profileIds: ["ai-llm", "ai-tools"],
    });
    expect(result).toMatchObject({
      sourceIdentifier: GITHUB_AI_SOURCE_IDENTIFIER,
      sourceAdapterVersion: GITHUB_AI_SOURCE_ADAPTER_V1_VERSION,
      registryVersion,
      coverageStatus: "complete",
      acquisitionSummary: {
        outcome: "succeeded",
        profilesAttempted: 2,
        profilesCompleted: 2,
        pagesRequested: 2,
        candidatesCount: 4,
        uniqueRepositoriesCount: 3,
        duplicateRepositoriesCount: 1,
      },
    });
  });

  it("rejects unknown Profile IDs before any acquisition session is created", async () => {
    const createAcquisitionSession = vi.fn(() => {
      throw new Error("must not be called");
    });
    const adapter = new GithubSourceAdapter({ createAcquisitionSession });

    await expect(
      adapter.acquire({ ...request, profileIds: ["unknown-profile"] }),
    ).rejects.toMatchObject({
      code: "GITHUB_SOURCE_ADAPTER_CONFIGURATION_ERROR",
    });
    expect(createAcquisitionSession).not.toHaveBeenCalled();
  });

  it("rejects arbitrary query-shaped input at the Adapter boundary", async () => {
    const { adapter } = adapterFor(acquisitionResult());
    const untrusted = {
      ...request,
      query: "token-bearing arbitrary runtime query",
    } as unknown as GithubSourceAdapterRequest;

    await expect(adapter.acquire(untrusted)).rejects.toMatchObject({
      code: "GITHUB_SOURCE_ADAPTER_INVALID_INPUT",
    });
  });

  it("aggregates multiple Profiles and preserves deterministic attribution", async () => {
    const { adapter } = adapterFor(acquisitionResult());

    const result = await adapter.acquire(request);
    const duplicate = result.repositoryCandidates.find(
      ({ githubRepositoryId }) => githubRepositoryId === 1,
    );

    expect(result.profiles.map(({ profileId }) => profileId)).toEqual([
      "ai-llm",
      "ai-tools",
    ]);
    expect(result.repositoryCandidates.map(({ githubRepositoryId }) =>
      githubRepositoryId)).toEqual([1, 2, 3]);
    expect(duplicate).toMatchObject({
      selectedFrom: { profileId: "ai-tools", page: 1, itemOrder: 1 },
      matchedProfileIds: ["ai-llm", "ai-tools"],
      attributions: [
        { profileId: "ai-llm", page: 1, itemOrder: 1 },
        { profileId: "ai-tools", page: 1, itemOrder: 1 },
      ],
      repository: { description: "Discovered by ai-tools" },
    });
  });

  it("propagates one coherent Rate Limit snapshot and safe B-6 statistics", async () => {
    const { adapter } = adapterFor(
      acquisitionResult(),
      requestStatistics({ requestsCount: 3, retryCount: 1 }),
    );

    const result = await adapter.acquire(request);

    expect(result.rateLimitSnapshot).toEqual(rateLimit);
    expect(result.rateLimitSnapshot).not.toBe(rateLimit);
    expect(result.safeStatistics).toMatchObject({
      requestsCount: 3,
      retryCount: 1,
      pagesRequested: 2,
      candidatesCount: 4,
      uniqueRepositoriesCount: 3,
      updatedRepositoriesCount: 0,
      metricsPersistedCount: 0,
      rankedRepositoriesCount: 0,
      rateLimit,
    });
  });

  it("returns successful candidates as Partial when frozen Coverage is incomplete", async () => {
    const { adapter } = adapterFor(acquisitionResult({ partial: true }));

    const result = await adapter.acquire(request);

    expect(result.coverageStatus).toBe("partial");
    expect(result.acquisitionSummary.outcome).toBe("partial");
    expect(result.repositoryCandidates).toHaveLength(3);
    expect(result.coverageIncompleteReasons).toEqual([
      "GITHUB_SEARCH_INCOMPLETE_RESULTS",
      "PROFILE_PAGE_LIMIT_REACHED",
    ]);
  });

  it("maps Authentication failures to a stable fail-closed error", async () => {
    const statistics = requestStatistics({ requestsCount: 1 });
    const adapter = new GithubSourceAdapter({
      createAcquisitionSession: () => ({
        acquire: async () => {
          throw new GithubRunRequestStoppedError({
            classification: "NON_RETRYABLE",
            stopReason: "NON_RETRYABLE_FAILURE",
            sourceCode: "GITHUB_REPOSITORY_FETCH_AUTHENTICATION_ERROR",
            sourceStatus: 401,
            statistics,
          });
        },
        getRequestStatistics: () => statistics,
      }),
    });

    await expect(adapter.acquire(request)).rejects.toMatchObject({
      code: "GITHUB_SOURCE_ADAPTER_AUTHENTICATION_ERROR",
      stopReason: "NON_RETRYABLE_FAILURE",
      safeStatistics: { requestsCount: 1 },
    });
  });

  it("returns safe Rate Limit metadata without exposing response headers", async () => {
    const limitedRate = Object.freeze({
      ...rateLimit,
      remaining: 0,
      retryAfterSeconds: 30,
    });
    const statistics = requestStatistics({
      requestsCount: 1,
      rateLimit: limitedRate,
    });
    const adapter = new GithubSourceAdapter({
      createAcquisitionSession: () => ({
        acquire: async () => {
          throw new GithubRunRequestStoppedError({
            classification: "SECONDARY_RATE_LIMIT",
            stopReason: "SECONDARY_RATE_LIMIT_WAIT_BUDGET_EXCEEDED",
            sourceCode: "GITHUB_REPOSITORY_FETCH_RATE_LIMITED",
            sourceStatus: 429,
            statistics,
          });
        },
        getRequestStatistics: () => statistics,
      }),
    });

    await expect(adapter.acquire(request)).rejects.toMatchObject({
      code: "GITHUB_SOURCE_ADAPTER_RATE_LIMITED",
      stopReason: "SECONDARY_RATE_LIMIT_WAIT_BUDGET_EXCEEDED",
      rateLimitSnapshot: limitedRate,
    });
  });

  it("does not serialize credentials from an unexpected upstream failure", async () => {
    const token = "github_pat_source_adapter_must_not_leak";
    const adapter = new GithubSourceAdapter({
      createAcquisitionSession: () => ({
        acquire: async () => {
          throw new Error(`Authorization: Bearer ${token}`);
        },
        getRequestStatistics: () => requestStatistics({ requestsCount: 1 }),
      }),
    });
    let captured: unknown;

    try {
      await adapter.acquire(request);
    } catch (error) {
      captured = error;
    }

    expect(captured).toBeInstanceOf(GithubSourceAdapterError);
    expect(JSON.stringify(captured)).not.toContain(token);
    expect(JSON.stringify(captured)).not.toContain("Authorization");
    expect(String(captured)).not.toContain(token);
    expect(captured).toMatchObject({
      code: "GITHUB_SOURCE_ADAPTER_ACQUISITION_FAILED",
    });
  });

  it("returns deeply immutable deterministic output for identical input", async () => {
    const { adapter } = adapterFor(acquisitionResult());

    const first = await adapter.acquire(request);
    const second = await adapter.acquire(request);

    expect(first).toEqual(second);
    expect(Object.isFrozen(first)).toBe(true);
    expect(Object.isFrozen(first.repositoryCandidates)).toBe(true);
    expect(Object.isFrozen(first.repositoryCandidates[0])).toBe(true);
    expect(Object.isFrozen(first.repositoryCandidates[0].repository)).toBe(
      true,
    );
    expect(
      Object.isFrozen(first.repositoryCandidates[0].repository.githubTopics),
    ).toBe(true);
    expect(Object.isFrozen(first.repositoryCandidates[0].attributions)).toBe(
      true,
    );
  });
});
