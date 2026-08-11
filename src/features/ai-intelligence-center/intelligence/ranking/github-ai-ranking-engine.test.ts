import { describe, expect, it, vi } from "vitest";

import {
  classifyGithubAiRepository,
  type GithubAiClassificationResult,
} from "@/features/ai-intelligence-center/intelligence/classification/github-ai-classifier";
import {
  calculateGithubAiRepositoryGrowth,
  type GithubAiGrowthSourceCoverage,
  type GithubAiRepositoryGrowthResult,
} from "@/features/ai-intelligence-center/intelligence/growth/github-ai-growth-calculator";
import {
  GITHUB_AI_RANKING_V1_TIE_BREAK,
  GITHUB_AI_RANKING_V1_VERSION,
  GITHUB_AI_RANKING_V1_WEIGHTS,
  GithubAiRankingEngineError,
  rankGithubAiRepositories,
  type GithubAiRankingCandidate,
  type GithubAiRankingEngineInput,
} from "@/features/ai-intelligence-center/intelligence/ranking/github-ai-ranking-engine";
import type { NormalizedGithubRepository } from "@/features/ai-intelligence-center/ingestion/github-repository-domain";

vi.mock("server-only", () => ({}));

const analysisAt = "2026-08-11T00:00:00.000Z";
const analysisDate = "2026-08-11";
const millisecondsPerDay = 86_400_000;

type CandidateOptions = Readonly<{
  id: number;
  currentStars?: number;
  baselineStars?: number;
  currentForks?: number;
  baselineForks?: number;
  activityAt?: string;
  growthAvailable?: boolean;
  currentMetricsAvailable?: boolean;
  coverage?: GithubAiGrowthSourceCoverage;
  archived?: boolean;
  fork?: boolean;
  unclassified?: boolean;
}>;

function activityAtForNormalizedScore(value: number) {
  const ageDays = -30 * Math.log2(value);
  return new Date(
    Date.parse(analysisAt) - ageDays * millisecondsPerDay,
  ).toISOString();
}

function repository(options: CandidateOptions): NormalizedGithubRepository {
  return {
    githubRepositoryId: options.id,
    ownerLogin: `owner-${options.id}`,
    repositoryName: options.unclassified
      ? "ordinary-repository"
      : "code-generation-toolkit",
    fullName: `owner-${options.id}/repository-${options.id}`,
    htmlUrl: `https://github.com/owner-${options.id}/repository-${options.id}`,
    description: options.unclassified ? null : "A developer coding assistant",
    language: "TypeScript",
    githubTopics: options.unclassified ? [] : ["code-generation"],
    licenseSpdx: "MIT",
    isArchived: options.archived ?? false,
    isFork: options.fork ?? false,
    githubCreatedAt: "2025-01-01T00:00:00.000Z",
    githubUpdatedAt: options.activityAt ?? analysisAt,
    githubPushedAt: options.activityAt ?? analysisAt,
  };
}

function candidate(options: CandidateOptions): GithubAiRankingCandidate {
  const normalizedRepository = repository(options);
  const classification = classifyGithubAiRepository({
    taxonomyVersion: "github-ai-taxonomy-v1",
    repository: normalizedRepository,
    matchedProfileIds: options.unclassified ? [] : ["coding-ai"],
  });
  const currentStars = options.currentStars ?? 100;
  const currentForks = options.currentForks ?? 20;
  const coverage = options.coverage ?? "complete";
  const currentMetrics = {
    githubRepositoryId: options.id,
    stars: currentStars,
    forks: currentForks,
    openIssues: 5,
    observedAt: "2026-08-11T09:00:00.000Z",
  };
  const baselineMetrics = {
    githubRepositoryId: options.id,
    stars: options.baselineStars ?? currentStars - 1,
    forks: options.baselineForks ?? currentForks,
    openIssues: 5,
    observedAt: "2026-08-10T09:00:00.000Z",
  };
  const growthAvailable = options.growthAvailable ?? true;
  const currentMetricsAvailable = options.currentMetricsAvailable ?? true;
  const growth = calculateGithubAiRepositoryGrowth({
    classification,
    analysisDate,
    repositoryFirstSeenAt: growthAvailable
      ? "2026-08-01T00:00:00.000Z"
      : "2026-08-11T00:00:00.000Z",
    sourceCoverage: coverage,
    metricsHistory: currentMetricsAvailable
      ? growthAvailable
        ? [baselineMetrics, currentMetrics]
        : [currentMetrics]
      : [baselineMetrics],
  });

  return { repository: normalizedRepository, classification, growth };
}

function input(
  candidates: readonly GithubAiRankingCandidate[],
  overrides: Partial<GithubAiRankingEngineInput> = {},
): GithubAiRankingEngineInput {
  return {
    taxonomyVersion: "github-ai-taxonomy-v1",
    analysisAt,
    analysisDate,
    sourceCoverage: "complete",
    candidates,
    ...overrides,
  };
}

function codingRanking(
  candidates: readonly GithubAiRankingCandidate[],
  overrides: Partial<GithubAiRankingEngineInput> = {},
) {
  return rankGithubAiRepositories(input(candidates, overrides)).categories.find(
    ({ category }) => category === "ai-coding",
  )?.repositories ?? [];
}

describe("GitHub AI deterministic Ranking Engine", () => {
  it("publishes immutable algorithm, weight, and tie-break versions", () => {
    expect(GITHUB_AI_RANKING_V1_VERSION).toBe("github-ai-ranking-v1");
    expect(GITHUB_AI_RANKING_V1_WEIGHTS).toEqual({
      stars: 0.35,
      growth: 0.3,
      activity: 0.2,
      forks: 0.1,
      categoryConfidence: 0.05,
    });
    expect(
      Object.values(GITHUB_AI_RANKING_V1_WEIGHTS).reduce(
        (sum, weight) => sum + weight,
        0,
      ),
    ).toBeCloseTo(1, 15);
    expect(GITHUB_AI_RANKING_V1_TIE_BREAK).toEqual([
      "persisted-score-desc",
      "growth-available-first",
      "stars-per-day-growth-desc",
      "current-stars-desc",
      "github-repository-id-asc",
    ]);
    expect(Object.isFrozen(GITHUB_AI_RANKING_V1_WEIGHTS)).toBe(true);
    expect(Object.isFrozen(GITHUB_AI_RANKING_V1_TIE_BREAK)).toBe(true);
  });

  it("calculates the frozen transforms, normalization, weights, and scores", () => {
    const ranking = codingRanking([
      candidate({
        id: 1,
        currentStars: 1_000,
        baselineStars: 990,
        currentForks: 100,
        baselineForks: 90,
        activityAt: analysisAt,
      }),
      candidate({
        id: 2,
        currentStars: 100,
        baselineStars: 98,
        currentForks: 10,
        baselineForks: 9,
        activityAt: "2026-07-12T00:00:00.000Z",
      }),
    ]);

    expect(ranking.map(({ githubRepositoryId, rank, score }) => ({
      githubRepositoryId,
      rank,
      score,
    }))).toEqual([
      { githubRepositoryId: 1, rank: 1, score: 100 },
      { githubRepositoryId: 2, rank: 2, score: 15 },
    ]);
    expect(ranking[0].scoreBreakdown).toMatchObject({
      schemaVersion: "github-ai-score-breakdown-v1",
      algorithmVersion: "github-ai-ranking-v1",
      weightVersion: "github-ai-ranking-v1",
      availableWeight: 1,
      persistedScore: 100,
      signals: {
        stars: { available: true, normalizedValue: 1 },
        growth: { available: true, normalizedValue: 1 },
        activity: { available: true, normalizedValue: 1 },
        forks: { available: true, normalizedValue: 1 },
        categoryConfidence: { available: true, normalizedValue: 1 },
      },
    });
  });

  it("uses neutral 0.5 normalization for a single available value", () => {
    const [ranked] = codingRanking([candidate({ id: 1 })]);

    expect(ranked.scoreBreakdown.signals.stars.normalizedValue).toBe(0.5);
    expect(ranked.scoreBreakdown.signals.growth.normalizedValue).toBe(0.5);
    expect(ranked.scoreBreakdown.signals.forks.normalizedValue).toBe(0.5);
    expect(ranked.score).toBe(62.5);
  });

  it("renormalizes available weights instead of treating missing Growth as zero", () => {
    const [ranked] = codingRanking([
      candidate({ id: 1, growthAvailable: false }),
    ]);

    expect(ranked.scoreBreakdown).toMatchObject({
      availableWeight: 0.7,
      signals: {
        growth: {
          available: false,
          rawValue: null,
          transformedValue: null,
          normalizedValue: null,
          weightedValue: null,
          effectiveContribution: null,
        },
      },
      rankingConfidence: {
        status: "growth_unavailable",
        availableWeight: 0.7,
        growthAvailable: false,
        coverageComplete: true,
      },
    });
    expect(ranked.score).toBe(67.8571);
  });

  it("labels Partial coverage as Shadow and never publication-eligible", () => {
    const result = rankGithubAiRepositories(
      input(
        [candidate({ id: 1, coverage: "partial" })],
        { sourceCoverage: "partial" },
      ),
    );
    const ranked = result.categories.find(
      ({ category }) => category === "ai-coding",
    )?.repositories[0];

    expect(result).toMatchObject({
      sourceCoverage: "partial",
      analysisMode: "shadow_partial",
      canonicalPublicationEligible: false,
    });
    expect(ranked?.rankingConfidence.status).toBe("partial_coverage");
    expect(ranked?.rankingConfidence.coverageComplete).toBe(false);
  });

  it("excludes missing-current candidates and blocks canonical publication", () => {
    const result = rankGithubAiRepositories(
      input([candidate({ id: 1, currentMetricsAvailable: false })]),
    );

    expect(result.canonicalPublicationEligible).toBe(false);
    expect(result.exclusions).toEqual([
      { githubRepositoryId: 1, reason: "missing_current_metrics" },
    ]);
    expect(
      result.categories.every(({ repositories }) => repositories.length === 0),
    ).toBe(true);
  });

  it("excludes unclassified, Archived, and Fork repositories without hiding them", () => {
    const result = rankGithubAiRepositories(
      input([
        candidate({ id: 1, unclassified: true }),
        candidate({ id: 2, archived: true }),
        candidate({ id: 3, fork: true }),
      ]),
    );

    expect(result.exclusions).toEqual([
      { githubRepositoryId: 1, reason: "unclassified" },
      { githubRepositoryId: 2, reason: "archived" },
      { githubRepositoryId: 3, reason: "fork" },
    ]);
    expect(result.canonicalPublicationEligible).toBe(true);
  });

  it("uses Growth availability as the first persisted-score tie-break", () => {
    const available = candidate({
      id: 2,
      growthAvailable: true,
      activityAt: activityAtForNormalizedScore(0.5),
    });
    const unavailable = candidate({
      id: 1,
      growthAvailable: false,
      activityAt: activityAtForNormalizedScore(0.4625),
    });
    const ranking = codingRanking([unavailable, available]);

    expect(ranking[0].score).toBe(ranking[1].score);
    expect(ranking.map(({ githubRepositoryId }) => githubRepositoryId)).toEqual([
      2,
      1,
    ]);
  });

  it("uses higher Stars per-day Growth before current Stars on a score tie", () => {
    const higherGrowth = candidate({
      id: 2,
      currentStars: 100,
      baselineStars: 90,
      currentForks: 10,
      baselineForks: 10,
      activityAt: analysisAt,
    });
    const higherStars = candidate({
      id: 1,
      currentStars: 200,
      baselineStars: 198,
      currentForks: 20,
      baselineForks: 20,
      activityAt: "2026-06-12T00:00:00.000Z",
    });
    const ranking = codingRanking([higherStars, higherGrowth]);

    expect(ranking[0].score).toBe(ranking[1].score);
    expect(ranking.map(({ githubRepositoryId }) => githubRepositoryId)).toEqual([
      2,
      1,
    ]);
  });

  it("uses higher current Stars after Growth ties", () => {
    const higherStars = candidate({
      id: 2,
      currentStars: 127,
      currentForks: 0,
      growthAvailable: false,
      activityAt: activityAtForNormalizedScore(0.275),
    });
    const lowerStars = candidate({
      id: 1,
      currentStars: 0,
      currentForks: 10,
      growthAvailable: false,
      activityAt: analysisAt,
    });
    const scaleMaximum = candidate({
      id: 3,
      currentStars: 1_023,
      currentForks: 10,
      growthAvailable: false,
      activityAt: analysisAt,
    });
    const ranking = codingRanking([lowerStars, scaleMaximum, higherStars]);
    const higherIndex = ranking.findIndex(
      ({ githubRepositoryId }) => githubRepositoryId === 2,
    );
    const lowerIndex = ranking.findIndex(
      ({ githubRepositoryId }) => githubRepositoryId === 1,
    );

    expect(ranking[higherIndex].score).toBe(ranking[lowerIndex].score);
    expect(higherIndex).toBeLessThan(lowerIndex);
  });

  it("uses lower GitHub Repository ID as the final stable tie-break", () => {
    const ranking = codingRanking([
      candidate({ id: 20 }),
      candidate({ id: 10 }),
    ]);

    expect(ranking[0].score).toBe(ranking[1].score);
    expect(ranking.map(({ githubRepositoryId }) => githubRepositoryId)).toEqual([
      10,
      20,
    ]);
  });

  it("clamps future activity to age zero and exposes a validation flag", () => {
    const [ranked] = codingRanking([
      candidate({
        id: 1,
        activityAt: "2026-08-12T00:00:00.000Z",
      }),
    ]);

    expect(ranked.scoreBreakdown).toMatchObject({
      activityAgeDays: 0,
      validationFlags: ["future_activity_timestamp"],
      signals: { activity: { normalizedValue: 1 } },
    });
  });

  it("returns all Taxonomy Categories in fixed order, including empty sections", () => {
    const result = rankGithubAiRepositories(input([]));

    expect(result.categories.map(({ category }) => category)).toEqual([
      "ai-art",
      "video-generation",
      "ai-coding",
      "agent",
      "automation",
      "skill-discovery",
    ]);
    expect(result.categories.every(({ repositories }) => repositories.length === 0)).toBe(true);
  });

  it("is deterministic across candidate order and does not read wall time", () => {
    const now = vi.spyOn(Date, "now");
    const candidates = [candidate({ id: 3 }), candidate({ id: 1 }), candidate({ id: 2 })];
    const first = rankGithubAiRepositories(input(candidates));
    const second = rankGithubAiRepositories(input([...candidates].reverse()));

    expect(first).toEqual(second);
    expect(now).not.toHaveBeenCalled();
  });

  it("returns deeply immutable results", () => {
    const result = rankGithubAiRepositories(input([candidate({ id: 1 })]));
    const ranked = result.categories.find(
      ({ category }) => category === "ai-coding",
    )?.repositories[0];

    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.categories)).toBe(true);
    expect(Object.isFrozen(ranked)).toBe(true);
    expect(Object.isFrozen(ranked?.scoreBreakdown)).toBe(true);
    expect(Object.isFrozen(ranked?.scoreBreakdown.signals)).toBe(true);
    expect(Object.isFrozen(ranked?.rankingConfidence)).toBe(true);
  });

  it.each([
    [
      "duplicate Repository ID",
      () => {
        const repeated = candidate({ id: 1 });
        return input([repeated, repeated]);
      },
    ],
    [
      "unknown Taxonomy version",
      () => input([], { taxonomyVersion: "future-taxonomy" }),
    ],
    [
      "mismatched Growth coverage",
      () => input([candidate({ id: 1, coverage: "partial" })]),
    ],
    [
      "mismatched Classifier result",
      () => {
        const valid = candidate({ id: 1 });
        return input([
          {
            ...valid,
            classification: {
              ...valid.classification,
              classifierVersion: "future-classifier",
            } as unknown as GithubAiClassificationResult,
          },
        ]);
      },
    ],
    [
      "mismatched Growth result",
      () => {
        const valid = candidate({ id: 1 });
        return input([
          {
            ...valid,
            growth: {
              ...valid.growth,
              analysisDate: "2026-08-10",
            } as GithubAiRepositoryGrowthResult,
          },
        ]);
      },
    ],
  ])("rejects %s through one stable safe error", (_, createInput) => {
    expect(() => rankGithubAiRepositories(createInput())).toThrowError(
      GithubAiRankingEngineError,
    );

    try {
      rankGithubAiRepositories(createInput());
    } catch (error) {
      expect(error).toMatchObject({
        code: "GITHUB_AI_RANKING_INVALID_INPUT",
        message: "GitHub AI ranking input is invalid.",
      });
      expect(JSON.stringify(error)).not.toContain("Authorization");
      expect(JSON.stringify(error)).not.toContain("credential");
      expect(JSON.stringify(error)).not.toContain("token");
    }
  });
});
