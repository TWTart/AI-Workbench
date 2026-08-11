import { describe, expect, it, vi } from "vitest";

import { classifyGithubAiRepository } from "@/features/ai-intelligence-center/intelligence/classification/github-ai-classifier";
import { calculateGithubAiRepositoryGrowth } from "@/features/ai-intelligence-center/intelligence/growth/github-ai-growth-calculator";
import {
  rankGithubAiRepositories,
  type GithubAiRankingEngineResult,
} from "@/features/ai-intelligence-center/intelligence/ranking/github-ai-ranking-engine";
import {
  createGithubAiRankingSnapshot,
  GITHUB_AI_RANKING_SNAPSHOT_V1_VERSION,
  GithubAiRankingSnapshotError,
  type GithubAiRankingSnapshotInput,
  type GithubAiSnapshotCandidate,
} from "@/features/ai-intelligence-center/intelligence/snapshot/github-ai-ranking-snapshot";
import type { GithubAiGrowthSourceCoverage } from "@/features/ai-intelligence-center/intelligence/growth/github-ai-growth-calculator";
import type { NormalizedGithubRepository } from "@/features/ai-intelligence-center/ingestion/github-repository-domain";

vi.mock("server-only", () => ({}));

const analysisAt = "2026-08-11T00:00:00.000Z";
const analysisDate = "2026-08-11";

type CandidateOptions = Readonly<{
  id: number;
  coverage?: GithubAiGrowthSourceCoverage;
  matchedProfileIds?: readonly string[];
  githubTopics?: string[];
  firstObservation?: boolean;
  missingCurrent?: boolean;
  description?: string;
}>;

function repository(options: CandidateOptions): NormalizedGithubRepository {
  return {
    githubRepositoryId: options.id,
    ownerLogin: `owner-${options.id}`,
    repositoryName: "code-generation-toolkit",
    fullName: `owner-${options.id}/code-generation-toolkit`,
    htmlUrl: `https://github.com/owner-${options.id}/code-generation-toolkit`,
    description: options.description ?? "A deterministic coding assistant",
    language: "TypeScript",
    githubTopics: options.githubTopics ?? ["code-generation"],
    licenseSpdx: "MIT",
    isArchived: false,
    isFork: false,
    githubCreatedAt: "2025-01-01T00:00:00.000Z",
    githubUpdatedAt: analysisAt,
    githubPushedAt: analysisAt,
  };
}

function candidate(options: CandidateOptions): GithubAiSnapshotCandidate {
  const normalizedRepository = repository(options);
  const matchedProfileIds = options.matchedProfileIds ?? ["coding-ai"];
  const classification = classifyGithubAiRepository({
    taxonomyVersion: "github-ai-taxonomy-v1",
    repository: normalizedRepository,
    matchedProfileIds,
  });
  const currentMetrics = {
    githubRepositoryId: options.id,
    stars: 100 + options.id,
    forks: 20 + options.id,
    openIssues: 5,
    observedAt: "2026-08-11T09:00:00.000Z",
  };
  const baselineMetrics = {
    githubRepositoryId: options.id,
    stars: 90 + options.id,
    forks: 19 + options.id,
    openIssues: 4,
    observedAt: "2026-08-10T09:00:00.000Z",
  };
  const repositoryFirstSeenAt = options.firstObservation
    ? "2026-08-11T00:00:00.000Z"
    : "2026-08-01T00:00:00.000Z";
  const metricsHistory = options.missingCurrent
    ? [baselineMetrics]
    : options.firstObservation
      ? [currentMetrics]
      : [baselineMetrics, currentMetrics];
  const growth = calculateGithubAiRepositoryGrowth({
    classification,
    analysisDate,
    repositoryFirstSeenAt,
    sourceCoverage: options.coverage ?? "complete",
    metricsHistory,
  });

  return {
    repository: normalizedRepository,
    classification,
    growth,
    matchedProfileIds,
    repositoryFirstSeenAt,
    metricsHistory,
  };
}

function ranking(
  candidates: readonly GithubAiSnapshotCandidate[],
  coverage: GithubAiGrowthSourceCoverage = "complete",
) {
  return rankGithubAiRepositories({
    taxonomyVersion: "github-ai-taxonomy-v1",
    analysisAt,
    analysisDate,
    sourceCoverage: coverage,
    candidates,
  });
}

function input(
  candidates: readonly GithubAiSnapshotCandidate[],
  coverage: GithubAiGrowthSourceCoverage = "complete",
  overrides: Partial<GithubAiRankingSnapshotInput> = {},
): GithubAiRankingSnapshotInput {
  return {
    searchProfileRegistryVersion: "github-ai-search-profiles-v1",
    rankingResult:
      overrides.rankingResult ?? ranking(candidates, coverage),
    candidates,
    ...overrides,
  };
}

describe("GitHub AI Ranking Snapshot contract", () => {
  it("creates a complete publication-eligible versioned Snapshot", () => {
    const candidates = [candidate({ id: 1 }), candidate({ id: 2 })];
    const snapshot = createGithubAiRankingSnapshot(input(candidates));

    expect(snapshot).toMatchObject({
      snapshotVersion: GITHUB_AI_RANKING_SNAPSHOT_V1_VERSION,
      semanticContractVersion: "github-ai-intelligence-semantics-v1",
      searchProfileRegistryVersion: "github-ai-search-profiles-v1",
      taxonomyVersion: "github-ai-taxonomy-v1",
      classifierVersion: "github-ai-classifier-v1",
      algorithmVersion: "github-ai-ranking-v1",
      weightVersion: "github-ai-ranking-v1",
      scoreBreakdownVersion: "github-ai-score-breakdown-v1",
      analysisAt,
      analysisDate,
      coverageStatus: "complete",
      candidateCount: 2,
      publicationEligibility: {
        status: "eligible",
        canonicalPublicationEligible: true,
        requiresExplicitPublication: true,
        automaticPublicationPerformed: false,
      },
    });
    expect(snapshot.categories).toHaveLength(6);
    expect(snapshot.inputDigest).toMatch(/^[a-f0-9]{64}$/);
    expect(snapshot.snapshotDigest).toMatch(/^[a-f0-9]{64}$/);
  });

  it("locks deterministic Golden Fixture digests", () => {
    const snapshot = createGithubAiRankingSnapshot(
      input([candidate({ id: 1 })]),
    );

    expect({
      inputDigest: snapshot.inputDigest,
      snapshotDigest: snapshot.snapshotDigest,
    }).toEqual({
      inputDigest:
        "1b7e549115351a3e77a1710c62af2fc704292006445398ade5cc6cdb3a534148",
      snapshotDigest:
        "3acd8afdddd9f8390854a4402ca39ef14db1edd92135ac29ab56361cdb7ea657",
    });
  });

  it("normalizes candidate, Topic, and Profile attribution order", () => {
    const firstCandidates = [
      candidate({
        id: 2,
        githubTopics: ["typescript", "code-generation", "typescript"],
        matchedProfileIds: ["coding-ai", "ai-tools"],
      }),
      candidate({ id: 1 }),
    ];
    const secondCandidates = [
      candidate({ id: 1 }),
      candidate({
        id: 2,
        githubTopics: ["code-generation", "typescript"],
        matchedProfileIds: ["ai-tools", "coding-ai"],
      }),
    ];
    const first = createGithubAiRankingSnapshot(input(firstCandidates));
    const second = createGithubAiRankingSnapshot(input(secondCandidates));

    expect(first).toEqual(second);
  });

  it("binds Profile attribution into the input and Snapshot digests", () => {
    const original = [candidate({ id: 1 })];
    const expanded = [
      candidate({
        id: 1,
        matchedProfileIds: ["coding-ai", "ai-tools"],
      }),
    ];
    const first = createGithubAiRankingSnapshot(input(original));
    const second = createGithubAiRankingSnapshot(input(expanded));

    expect(first.categories).toEqual(second.categories);
    expect(first.inputDigest).not.toBe(second.inputDigest);
    expect(first.snapshotDigest).not.toBe(second.snapshotDigest);
  });

  it("binds the full canonical Metrics history even when Growth is unchanged", () => {
    const original = candidate({ id: 1 });
    const withOlderHistory: GithubAiSnapshotCandidate = {
      ...original,
      metricsHistory: [
        {
          githubRepositoryId: 1,
          stars: 1,
          forks: 1,
          openIssues: 1,
          observedAt: "2026-08-01T09:00:00.000Z",
        },
        ...original.metricsHistory,
      ],
    };
    const first = createGithubAiRankingSnapshot(input([original]));
    const second = createGithubAiRankingSnapshot(input([withOlderHistory]));

    expect(first.categories).toEqual(second.categories);
    expect(first.inputDigest).not.toBe(second.inputDigest);
    expect(first.snapshotDigest).not.toBe(second.snapshotDigest);
  });

  it("marks Partial coverage as Shadow-only and never publication-eligible", () => {
    const candidates = [candidate({ id: 1, coverage: "partial" })];
    const snapshot = createGithubAiRankingSnapshot(
      input(candidates, "partial"),
    );

    expect(snapshot).toMatchObject({
      coverageStatus: "partial",
      publicationEligibility: {
        status: "shadow_only",
        canonicalPublicationEligible: false,
        requiresExplicitPublication: true,
        automaticPublicationPerformed: false,
      },
    });
  });

  it("blocks publication when complete coverage has missing current Metrics", () => {
    const candidates = [candidate({ id: 1, missingCurrent: true })];
    const snapshot = createGithubAiRankingSnapshot(input(candidates));

    expect(snapshot.publicationEligibility).toMatchObject({
      status: "blocked",
      canonicalPublicationEligible: false,
    });
    expect(snapshot.exclusions).toEqual([
      { githubRepositoryId: 1, reason: "missing_current_metrics" },
    ]);
  });

  it("allows complete first-observation Growth without converting unknown to zero", () => {
    const candidates = [candidate({ id: 1, firstObservation: true })];
    const snapshot = createGithubAiRankingSnapshot(input(candidates));
    const ranked = snapshot.categories.find(
      ({ category }) => category === "ai-coding",
    )?.repositories[0];

    expect(snapshot.publicationEligibility.status).toBe("eligible");
    expect(ranked?.scoreBreakdown).toMatchObject({
      growthStatus: "first_observation",
      signals: {
        growth: {
          available: false,
          rawValue: null,
          normalizedValue: null,
        },
      },
    });
  });

  it("revalidates Score, Rank, Category completeness, and Breakdown consistency", () => {
    const candidates = [candidate({ id: 1 }), candidate({ id: 2 })];
    const tampered = structuredClone(ranking(candidates)) as unknown as {
      categories: Array<{
        category: string;
        repositories: Array<{ score: number }>;
      }>;
    };
    const coding = tampered.categories.find(
      ({ category }) => category === "ai-coding",
    );

    if (coding === undefined) {
      throw new Error("Test fixture did not produce AI Coding rankings.");
    }

    coding.repositories[0].score = 0;

    expect(() =>
      createGithubAiRankingSnapshot(
        input(candidates, "complete", {
          rankingResult:
            tampered as unknown as GithubAiRankingEngineResult,
        }),
      ),
    ).toThrowError(GithubAiRankingSnapshotError);
  });

  it("rejects a Classification that cannot be reproduced from trusted attribution", () => {
    const valid = candidate({ id: 1 });
    const forged = {
      ...valid,
      classification: {
        ...valid.classification,
        primaryCategory: "agent",
      },
    } as GithubAiSnapshotCandidate;

    expect(() =>
      createGithubAiRankingSnapshot(
        input([forged], "complete", {
          rankingResult: ranking([valid]),
        }),
      ),
    ).toThrowError(GithubAiRankingSnapshotError);
  });

  it("rejects Growth that cannot be reproduced from canonical Metrics history", () => {
    const valid = candidate({ id: 1 });
    const changedMetrics: GithubAiSnapshotCandidate = {
      ...valid,
      metricsHistory: valid.metricsHistory.map((metrics) =>
        metrics.observedAt.startsWith(analysisDate)
          ? { ...metrics, stars: metrics.stars + 1 }
          : metrics,
      ),
    };

    expect(() =>
      createGithubAiRankingSnapshot(
        input([changedMetrics], "complete", {
          rankingResult: ranking([valid]),
        }),
      ),
    ).toThrowError(GithubAiRankingSnapshotError);
  });

  it.each([
    [
      "unknown Search Profile Registry version",
      () =>
        input([], "complete", {
          searchProfileRegistryVersion: "future-search-profiles",
        }),
    ],
    [
      "duplicate Repository identity",
      () => {
        const repeated = candidate({ id: 1 });
        return input([repeated, repeated], "complete", {
          rankingResult: ranking([repeated]),
        });
      },
    ],
    [
      "missing Profile attribution",
      () => {
        const valid = candidate({ id: 1 });
        const missing = { ...valid, matchedProfileIds: [] };
        return input([missing], "complete", {
          rankingResult: ranking([valid]),
        });
      },
    ],
    [
      "non-normalized Repository timestamp",
      () => {
        const valid = candidate({ id: 1 });
        const changed = {
          ...valid,
          repository: {
            ...valid.repository,
            githubUpdatedAt: "2026-08-11T08:00:00+08:00",
            githubPushedAt: "2026-08-11T08:00:00+08:00",
          },
        };
        return input([changed], "complete", {
          rankingResult: ranking([valid]),
        });
      },
    ],
  ])("rejects %s through one stable safe error", (_, createInput) => {
    expect(() => createGithubAiRankingSnapshot(createInput())).toThrowError(
      GithubAiRankingSnapshotError,
    );

    try {
      createGithubAiRankingSnapshot(createInput());
    } catch (error) {
      expect(error).toMatchObject({
        code: "GITHUB_AI_SNAPSHOT_INVALID_INPUT",
        message: "GitHub AI ranking snapshot input is invalid.",
      });
      expect(JSON.stringify(error)).not.toContain("Authorization");
      expect(JSON.stringify(error)).not.toContain("credential");
      expect(JSON.stringify(error)).not.toContain("token");
    }
  });

  it("returns deeply frozen Ranking output without exposing canonical input metadata", () => {
    const secretMarker = "private-description-must-not-be-returned";
    const snapshot = createGithubAiRankingSnapshot(
      input([candidate({ id: 1, description: secretMarker })]),
    );

    expect(Object.isFrozen(snapshot)).toBe(true);
    expect(Object.isFrozen(snapshot.publicationEligibility)).toBe(true);
    expect(Object.isFrozen(snapshot.categories)).toBe(true);
    expect(Object.isFrozen(snapshot.categories[0])).toBe(true);
    expect(JSON.stringify(snapshot)).not.toContain(secretMarker);
  });

  it("is deterministic and does not use process wall time", () => {
    const now = vi.spyOn(Date, "now");
    const snapshot = createGithubAiRankingSnapshot(
      input([candidate({ id: 1 })]),
    );
    const repeated = createGithubAiRankingSnapshot(
      input([candidate({ id: 1 })]),
    );

    expect(snapshot).toEqual(repeated);
    expect(now).not.toHaveBeenCalled();
  });
});
