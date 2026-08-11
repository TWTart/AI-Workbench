import { describe, expect, it, vi } from "vitest";

import type { NormalizedGithubRepositorySnapshot } from "@/features/ai-intelligence-center/ingestion/github-repository-domain";
import type {
  GithubMultiProfileAcquisitionResult,
  GithubProfileAcquisitionResult,
  GithubProfileAttributedRepositoryCandidate,
} from "@/features/ai-intelligence-center/ingestion/github-multi-profile-acquisition-service";
import {
  GithubRepositoryMergeError,
  GithubRepositoryMergeService,
} from "@/features/ai-intelligence-center/ingestion/github-repository-merge-service";
import type { GithubAiSearchProfileId } from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry";

vi.mock("server-only", () => ({}));

const registryVersion = "github-ai-search-profiles-v1" as const;
const scheduledFor = "2026-08-11T08:30:00.000Z";

function snapshot(
  githubRepositoryId: number,
  overrides: {
    ownerLogin?: string;
    repositoryName?: string;
    githubCreatedAt?: string;
    githubUpdatedAt?: string;
    observedAt?: string;
  } = {},
): NormalizedGithubRepositorySnapshot {
  const ownerLogin = overrides.ownerLogin ?? "owner";
  const repositoryName =
    overrides.repositoryName ?? `repository-${githubRepositoryId}`;

  return {
    repository: {
      githubRepositoryId,
      ownerLogin,
      repositoryName,
      fullName: `${ownerLogin}/${repositoryName}`,
      htmlUrl: `https://github.com/${ownerLogin}/${repositoryName}`,
      description: null,
      language: null,
      githubTopics: [],
      licenseSpdx: null,
      isArchived: false,
      isFork: false,
      githubCreatedAt:
        overrides.githubCreatedAt ?? "2025-01-01T00:00:00.000Z",
      githubUpdatedAt:
        overrides.githubUpdatedAt ?? "2026-08-11T08:00:00.000Z",
      githubPushedAt: "2026-08-11T08:00:00.000Z",
    },
    metrics: {
      githubRepositoryId,
      stars: 100,
      forks: 10,
      openIssues: 1,
      observedAt: overrides.observedAt ?? scheduledFor,
    },
  };
}

function candidate(
  profileId: GithubAiSearchProfileId,
  page: number,
  itemOrder: number,
  repository: NormalizedGithubRepositorySnapshot,
): GithubProfileAttributedRepositoryCandidate {
  return { profileId, page, itemOrder, snapshot: repository };
}

function profile(
  profileId: GithubAiSearchProfileId,
): GithubProfileAcquisitionResult {
  return {
    profileId,
    pagesRequested: 1,
    candidatesCount: 0,
    coverageIncomplete: false,
    stopReason: "TRUSTED_TOTAL_COUNT_REACHED",
    pages: [],
    candidates: [],
  };
}

function acquisition(
  candidates: GithubProfileAttributedRepositoryCandidate[],
  options: {
    profileIds?: GithubAiSearchProfileId[];
    coverageIncomplete?: boolean;
  } = {},
): GithubMultiProfileAcquisitionResult {
  const profileIds = options.profileIds ?? ["ai-llm", "ai-tools"];

  return {
    registryVersion,
    scheduledFor,
    profilesAttempted: profileIds.length,
    pagesRequested: profileIds.length,
    candidatesCount: candidates.length,
    coverageIncomplete: options.coverageIncomplete ?? false,
    profiles: profileIds.map(profile),
    candidates,
  };
}

describe("GithubRepositoryMergeService", () => {
  it("deduplicates repeated hits in the same profile by repository ID", () => {
    const repository = snapshot(42);
    const service = new GithubRepositoryMergeService();

    const result = service.merge(
      acquisition([
        candidate("ai-llm", 1, 1, repository),
        candidate("ai-llm", 2, 1, repository),
      ], { profileIds: ["ai-llm"] }),
    );

    expect(result).toMatchObject({
      registryVersion,
      scheduledFor,
      candidatesCount: 2,
      uniqueRepositoriesCount: 1,
      duplicateCandidatesCount: 1,
    });
    expect(result.repositories[0].attributions).toEqual([
      { profileId: "ai-llm", page: 1, itemOrder: 1 },
      { profileId: "ai-llm", page: 2, itemOrder: 1 },
    ]);
  });

  it("preserves attribution across profiles in registry order", () => {
    const repository = snapshot(42);
    const service = new GithubRepositoryMergeService();

    const result = service.merge(
      acquisition([
        candidate("ai-tools", 1, 1, repository),
        candidate("ai-llm", 1, 1, repository),
      ]),
    );

    expect(result.repositories).toHaveLength(1);
    expect(result.repositories[0]).toMatchObject({
      matchedProfileIds: ["ai-llm", "ai-tools"],
      selectedFrom: { profileId: "ai-llm", page: 1, itemOrder: 1 },
      attributions: [
        { profileId: "ai-llm", page: 1, itemOrder: 1 },
        { profileId: "ai-tools", page: 1, itemOrder: 1 },
      ],
    });
  });

  it("selects the snapshot with the greatest githubUpdatedAt", () => {
    const older = snapshot(42, {
      repositoryName: "old-name",
      githubUpdatedAt: "2026-08-10T08:00:00.000Z",
    });
    const newer = snapshot(42, {
      repositoryName: "new-name",
      githubUpdatedAt: "2026-08-11T08:00:00.000Z",
    });
    const service = new GithubRepositoryMergeService();

    const result = service.merge(
      acquisition([
        candidate("ai-llm", 1, 1, older),
        candidate("ai-tools", 1, 1, newer),
      ]),
    );

    expect(result.repositories[0].snapshot).toBe(newer);
    expect(result.repositories[0].selectedFrom).toEqual({
      profileId: "ai-tools",
      page: 1,
      itemOrder: 1,
    });
  });

  it("uses registry, page, then item order when githubUpdatedAt ties", () => {
    const firstByRegistry = snapshot(42, {
      observedAt: "2026-08-11T08:00:00.000Z",
    });
    const laterByRegistry = snapshot(42, {
      observedAt: "2026-08-11T09:00:00.000Z",
    });
    const service = new GithubRepositoryMergeService();

    const result = service.merge(
      acquisition([
        candidate("ai-tools", 1, 1, laterByRegistry),
        candidate("ai-llm", 2, 1, laterByRegistry),
        candidate("ai-llm", 1, 2, laterByRegistry),
        candidate("ai-llm", 1, 1, firstByRegistry),
      ]),
    );

    expect(result.repositories[0].snapshot).toBe(firstByRegistry);
    expect(result.repositories[0].selectedFrom).toEqual({
      profileId: "ai-llm",
      page: 1,
      itemOrder: 1,
    });
  });

  it("does not use owner/name as the unique identity", () => {
    const service = new GithubRepositoryMergeService();

    const result = service.merge(
      acquisition([
        candidate("ai-llm", 1, 1, snapshot(41)),
        candidate("ai-tools", 1, 1, snapshot(42, {
          repositoryName: "repository-41",
        })),
      ]),
    );

    expect(result.uniqueRepositoriesCount).toBe(2);
    expect(result.repositories.map(({ githubRepositoryId }) => githubRepositoryId)).toEqual(
      [41, 42],
    );
  });

  it("is deterministic when candidate arrival order changes", () => {
    const service = new GithubRepositoryMergeService();
    const first = candidate("ai-llm", 1, 1, snapshot(42));
    const second = candidate("ai-tools", 1, 1, snapshot(42));
    const third = candidate("ai-llm", 1, 2, snapshot(99));

    const forward = service.merge(acquisition([first, third, second]));
    const reverse = service.merge(acquisition([second, third, first]));

    expect(reverse).toEqual(forward);
    expect(forward.repositories.map(({ githubRepositoryId }) => githubRepositoryId)).toEqual(
      [42, 99],
    );
  });

  it("passes registry and incomplete coverage metadata through unchanged", () => {
    const service = new GithubRepositoryMergeService();

    const result = service.merge(
      acquisition([candidate("ai-llm", 1, 1, snapshot(42))], {
        profileIds: ["ai-llm"],
        coverageIncomplete: true,
      }),
    );

    expect(result).toMatchObject({
      registryVersion,
      scheduledFor,
      coverageIncomplete: true,
    });
  });

  it("rejects a repository and metrics identity mismatch", () => {
    const invalid = snapshot(42);
    invalid.metrics.githubRepositoryId = 99;
    const service = new GithubRepositoryMergeService();

    expect(() =>
      service.merge(
        acquisition([candidate("ai-llm", 1, 1, invalid)], {
          profileIds: ["ai-llm"],
        }),
      ),
    ).toThrowError(
      expect.objectContaining({
        code: "GITHUB_REPOSITORY_MERGE_INVALID_INPUT",
      }),
    );
  });

  it("rejects ambiguous identity at the same repository update time", () => {
    const service = new GithubRepositoryMergeService();

    expect(() =>
      service.merge(
        acquisition([
          candidate("ai-llm", 1, 1, snapshot(42, {
            repositoryName: "first-name",
          })),
          candidate("ai-tools", 1, 1, snapshot(42, {
            repositoryName: "conflicting-name",
          })),
        ]),
      ),
    ).toThrowError(
      expect.objectContaining({
        code: "GITHUB_REPOSITORY_MERGE_IDENTITY_CONFLICT",
      }),
    );
  });

  it("rejects conflicting repository creation time for the same ID", () => {
    const service = new GithubRepositoryMergeService();

    expect(() =>
      service.merge(
        acquisition([
          candidate("ai-llm", 1, 1, snapshot(42)),
          candidate("ai-tools", 1, 1, snapshot(42, {
            githubCreatedAt: "2024-01-01T00:00:00.000Z",
            githubUpdatedAt: "2026-08-12T08:00:00.000Z",
          })),
        ]),
      ),
    ).toThrowError(
      expect.objectContaining({
        code: "GITHUB_REPOSITORY_MERGE_IDENTITY_CONFLICT",
      }),
    );
  });

  it("rejects duplicate attribution positions", () => {
    const service = new GithubRepositoryMergeService();

    expect(() =>
      service.merge(
        acquisition([
          candidate("ai-llm", 1, 1, snapshot(41)),
          candidate("ai-llm", 1, 1, snapshot(42)),
        ], { profileIds: ["ai-llm"] }),
      ),
    ).toThrowError(
      expect.objectContaining({
        code: "GITHUB_REPOSITORY_MERGE_INVALID_INPUT",
      }),
    );
  });

  it("does not expose conflicting repository details in merge errors", () => {
    const secretName = "github_pat_sensitive_repository";
    const service = new GithubRepositoryMergeService();

    try {
      service.merge(
        acquisition([
          candidate("ai-llm", 1, 1, snapshot(42)),
          candidate("ai-tools", 1, 1, snapshot(42, {
            repositoryName: secretName,
          })),
        ]),
      );
    } catch (error) {
      expect(error).toBeInstanceOf(GithubRepositoryMergeError);
      expect(JSON.stringify(error)).not.toContain(secretName);
      expect((error as Error).message).not.toContain(secretName);
      return;
    }

    throw new Error("Expected repository identity conflict.");
  });
});
