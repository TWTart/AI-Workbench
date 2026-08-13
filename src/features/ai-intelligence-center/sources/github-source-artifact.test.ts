import { describe, expect, it, vi } from "vitest";

import {
  createGithubAiSourceArtifact,
  GITHUB_AI_SOURCE_ARTIFACT_MAX_SERIALIZED_BYTES,
  GITHUB_AI_SOURCE_ARTIFACT_V1_VERSION,
  GithubAiSourceArtifactError,
} from "@/features/ai-intelligence-center/sources/github-source-artifact";
import type { GithubSourceAdapterResult } from "@/features/ai-intelligence-center/sources/github-source-adapter";

vi.mock("server-only", () => ({}));

const executionId = "cccccccc-cccc-4ccc-8ccc-000000000001";
const collectedAt = "2026-08-13T00:00:00.000Z";

function sourceResult(
  overrides: Readonly<{
    executionId?: string;
    stars?: number;
    description?: string;
    uniqueRepositoriesCount?: number;
  }> = {},
): GithubSourceAdapterResult {
  const uniqueRepositoriesCount = overrides.uniqueRepositoriesCount ?? 1;
  const rateLimit = Object.freeze({
    limit: 30,
    remaining: 20,
    used: 10,
    resetAt: "2026-08-13T01:00:00.000Z",
    resource: "search",
    retryAfterSeconds: null,
  });

  return Object.freeze({
    sourceIdentifier: "github-api",
    sourceAdapterVersion: "github-ai-source-adapter-v1",
    registryVersion: "github-ai-search-profiles-v1",
    analysisContext: Object.freeze({
      scheduledFor: collectedAt,
      analysisAt: collectedAt,
      analysisDate: "2026-08-13",
    }),
    executionMetadata: Object.freeze({
      executionId: overrides.executionId ?? executionId,
    }),
    acquisitionSummary: Object.freeze({
      outcome: "succeeded" as const,
      profilesAttempted: 1,
      profilesCompleted: 1,
      pagesRequested: 1,
      candidatesCount: 1,
      uniqueRepositoriesCount,
      duplicateRepositoriesCount: 0,
    }),
    coverageStatus: "complete" as const,
    coverageIncompleteReasons: Object.freeze([]),
    profiles: Object.freeze([
      Object.freeze({
        profileId: "ai-tools" as const,
        pagesRequested: 1,
        candidatesCount: 1,
        coverageIncomplete: false,
        stopReason: "TRUSTED_TOTAL_COUNT_REACHED" as const,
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
          description: overrides.description ?? "Trusted AI repository",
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
          githubRepositoryId: 101,
          stars: overrides.stars ?? 1_000,
          forks: 100,
          openIssues: 10,
          observedAt: collectedAt,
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
    rateLimitSnapshot: rateLimit,
    safeStatistics: Object.freeze({
      registryVersion: "github-ai-search-profiles-v1",
      profilesAttempted: 1,
      profilesCompleted: 1,
      pagesRequested: 1,
      requestsCount: 1,
      retryCount: 0,
      candidatesCount: 1,
      uniqueRepositoriesCount,
      duplicateRepositoriesCount: 0,
      updatedRepositoriesCount: 0,
      metricsPersistedCount: 0,
      rankedRepositoriesCount: 0 as const,
      rateLimit,
    }),
  });
}

describe("GitHub AI Source Artifact", () => {
  it("builds the complete versioned evidence contract and deterministic digest", () => {
    const first = createGithubAiSourceArtifact(sourceResult());
    const second = createGithubAiSourceArtifact(sourceResult());

    expect(first).toMatchObject({
      artifactVersion: GITHUB_AI_SOURCE_ARTIFACT_V1_VERSION,
      sourceIdentifier: "github-api",
      sourceVersion: "github-ai-source-adapter-v1",
      registryVersion: "github-ai-search-profiles-v1",
      collectedAt,
      executionContextReference: executionId,
      coverageStatus: "complete",
      candidateCount: 1,
    });
    expect(first.payloadDigest).toMatch(/^[a-f0-9]{64}$/);
    expect(second.payloadDigest).toBe(first.payloadDigest);
    expect(first.serializedBytes).toBeGreaterThan(0);
  });

  it("changes the digest when canonical source evidence changes", () => {
    const first = createGithubAiSourceArtifact(sourceResult({ stars: 1_000 }));
    const second = createGithubAiSourceArtifact(sourceResult({ stars: 1_001 }));

    expect(second.payloadDigest).not.toBe(first.payloadDigest);
  });

  it("allowlists safe metadata and candidates without copying unknown credentials", () => {
    const source = {
      ...sourceResult(),
      token: "github-secret",
      authorizationHeader: "Bearer github-secret",
      rawQuery: "secret query",
      upstreamBody: "private body",
    } as GithubSourceAdapterResult;
    const artifact = createGithubAiSourceArtifact(source);
    const serialized = JSON.stringify(artifact);

    expect(serialized).not.toContain("github-secret");
    expect(serialized).not.toContain("secret query");
    expect(serialized).not.toContain("private body");
  });

  it("rejects a non-authoritative execution identity and count mismatch", () => {
    expect(() =>
      createGithubAiSourceArtifact(sourceResult({ executionId: "unsafe" })),
    ).toThrow(GithubAiSourceArtifactError);
    expect(() =>
      createGithubAiSourceArtifact(
        sourceResult({ uniqueRepositoriesCount: 2 }),
      ),
    ).toThrow(GithubAiSourceArtifactError);
  });

  it("fails closed above the 16 MiB serialized payload boundary", () => {
    const oversized = "x".repeat(
      GITHUB_AI_SOURCE_ARTIFACT_MAX_SERIALIZED_BYTES,
    );

    expect(() =>
      createGithubAiSourceArtifact(sourceResult({ description: oversized })),
    ).toThrowError(
      expect.objectContaining({
        code: "GITHUB_AI_SOURCE_ARTIFACT_CAPACITY_EXCEEDED",
      }),
    );
  });
});
