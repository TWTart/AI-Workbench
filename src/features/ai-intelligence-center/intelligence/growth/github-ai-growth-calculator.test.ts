import { describe, expect, it, vi } from "vitest";

import {
  classifyGithubAiRepository,
  type GithubAiClassificationResult,
} from "@/features/ai-intelligence-center/intelligence/classification/github-ai-classifier";
import {
  calculateGithubAiRepositoryGrowth,
  GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION,
  GithubAiGrowthCalculatorError,
  type GithubAiGrowthCalculationInput,
} from "@/features/ai-intelligence-center/intelligence/growth/github-ai-growth-calculator";
import type {
  NormalizedGithubRepository,
  NormalizedGithubRepositoryMetrics,
} from "@/features/ai-intelligence-center/ingestion/github-repository-domain";

vi.mock("server-only", () => ({}));

const githubRepositoryId = 123456789;

function repository(): NormalizedGithubRepository {
  return {
    githubRepositoryId,
    ownerLogin: "owner",
    repositoryName: "coding-agent-toolkit",
    fullName: "owner/coding-agent-toolkit",
    htmlUrl: "https://github.com/owner/coding-agent-toolkit",
    description: "An AI coding assistant",
    language: "TypeScript",
    githubTopics: ["ai-coding"],
    licenseSpdx: "MIT",
    isArchived: false,
    isFork: false,
    githubCreatedAt: "2025-01-01T00:00:00.000Z",
    githubUpdatedAt: "2026-08-11T00:00:00.000Z",
    githubPushedAt: "2026-08-11T00:00:00.000Z",
  };
}

function classification(): GithubAiClassificationResult {
  return classifyGithubAiRepository({
    taxonomyVersion: "github-ai-taxonomy-v1",
    repository: repository(),
    matchedProfileIds: ["coding-ai"],
  });
}

function metrics(
  observedAt: string,
  stars: number,
  forks: number,
  openIssues = 5,
): NormalizedGithubRepositoryMetrics {
  return {
    githubRepositoryId,
    stars,
    forks,
    openIssues,
    observedAt,
  };
}

function input(
  overrides: Partial<GithubAiGrowthCalculationInput> = {},
): GithubAiGrowthCalculationInput {
  return {
    classification: classification(),
    analysisDate: "2026-08-11",
    repositoryFirstSeenAt: "2026-08-01T12:00:00.000Z",
    sourceCoverage: "complete",
    metricsHistory: [
      metrics("2026-08-10T09:00:00.000Z", 100, 20),
      metrics("2026-08-11T09:00:00.000Z", 110, 22, 7),
    ],
    ...overrides,
  };
}

describe("GitHub AI repository growth calculator", () => {
  it("calculates available Stars and Forks growth from the latest baseline", () => {
    const growth = calculateGithubAiRepositoryGrowth(input());

    expect(growth).toEqual({
      githubRepositoryId,
      semanticContractVersion:
        GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION,
      classifierVersion: "github-ai-classifier-v1",
      taxonomyVersion: "github-ai-taxonomy-v1",
      primaryCategory: "ai-coding",
      analysisDate: "2026-08-11",
      sourceCoverage: "complete",
      status: "available",
      currentObservationDate: "2026-08-11",
      baselineObservationDate: "2026-08-10",
      intervalDays: 1,
      stars: {
        currentValue: 110,
        baselineValue: 100,
        delta: 10,
        perDayDelta: 10,
        direction: "increase",
      },
      forks: {
        currentValue: 22,
        baselineValue: 20,
        delta: 2,
        perDayDelta: 2,
        direction: "increase",
      },
      currentOpenIssues: 7,
      rankingGrowthAvailable: true,
    });
  });

  it("normalizes a multi-day comparison by positive UTC calendar days", () => {
    const growth = calculateGithubAiRepositoryGrowth(
      input({
        metricsHistory: [
          metrics("2026-08-01T23:59:59.000Z", 90, 20),
          metrics("2026-08-11T00:00:00.000Z", 110, 25),
        ],
      }),
    );

    expect(growth).toMatchObject({
      intervalDays: 10,
      stars: { delta: 20, perDayDelta: 2 },
      forks: { delta: 5, perDayDelta: 0.5 },
    });
  });

  it("uses the latest valid prior observation independent of input order", () => {
    const observations = [
      metrics("2026-08-12T00:00:00.000Z", 999, 999),
      metrics("2026-08-09T20:00:00.000Z", 80, 10),
      metrics("2026-08-10T08:00:00.000Z", 90, 15),
      metrics("2026-08-11T07:00:00.000Z", 105, 18),
      metrics("2026-08-10T20:00:00.000Z", 100, 16),
      metrics("2026-08-11T09:00:00.000Z", 110, 20),
    ];
    const forward = calculateGithubAiRepositoryGrowth(
      input({ metricsHistory: observations }),
    );
    const reverse = calculateGithubAiRepositoryGrowth(
      input({ metricsHistory: [...observations].reverse() }),
    );

    expect(forward).toEqual(reverse);
    expect(forward).toMatchObject({
      baselineObservationDate: "2026-08-10",
      stars: { currentValue: 110, baselineValue: 100, delta: 10 },
      forks: { currentValue: 20, baselineValue: 16, delta: 4 },
    });
  });

  it("represents a genuine first observation as unknown rather than zero", () => {
    const growth = calculateGithubAiRepositoryGrowth(
      input({
        repositoryFirstSeenAt: "2026-08-11T00:00:00.000Z",
        metricsHistory: [metrics("2026-08-11T09:00:00.000Z", 110, 22)],
      }),
    );

    expect(growth).toMatchObject({
      status: "first_observation",
      baselineObservationDate: null,
      intervalDays: null,
      stars: {
        currentValue: 110,
        baselineValue: null,
        delta: null,
        perDayDelta: null,
        direction: "unknown",
      },
      rankingGrowthAvailable: false,
    });
  });

  it("distinguishes missing historical baseline from first observation", () => {
    const growth = calculateGithubAiRepositoryGrowth(
      input({
        repositoryFirstSeenAt: "2026-08-01T00:00:00.000Z",
        metricsHistory: [metrics("2026-08-11T09:00:00.000Z", 110, 22)],
      }),
    );

    expect(growth.status).toBe("missing_baseline");
    expect(growth.stars.delta).toBeNull();
    expect(growth.rankingGrowthAvailable).toBe(false);
  });

  it("marks a missing current observation as unknown under complete coverage", () => {
    const growth = calculateGithubAiRepositoryGrowth(
      input({
        metricsHistory: [metrics("2026-08-10T09:00:00.000Z", 100, 20)],
      }),
    );

    expect(growth).toMatchObject({
      status: "missing_current",
      currentObservationDate: null,
      baselineObservationDate: "2026-08-10",
      stars: {
        currentValue: null,
        baselineValue: 100,
        delta: null,
        perDayDelta: null,
        direction: "unknown",
      },
      currentOpenIssues: null,
      rankingGrowthAvailable: false,
    });
  });

  it("marks a known Partial-source omission as partial coverage", () => {
    const growth = calculateGithubAiRepositoryGrowth(
      input({
        sourceCoverage: "partial",
        metricsHistory: [metrics("2026-08-10T09:00:00.000Z", 100, 20)],
      }),
    );

    expect(growth.status).toBe("partial_coverage");
    expect(growth.stars.perDayDelta).toBeNull();
    expect(growth.rankingGrowthAvailable).toBe(false);
  });

  it("keeps zero delta available and distinct from unknown", () => {
    const growth = calculateGithubAiRepositoryGrowth(
      input({
        metricsHistory: [
          metrics("2026-08-10T09:00:00.000Z", 100, 20),
          metrics("2026-08-11T09:00:00.000Z", 100, 20),
        ],
      }),
    );

    expect(growth).toMatchObject({
      status: "available",
      stars: { delta: 0, perDayDelta: 0, direction: "unchanged" },
      forks: { delta: 0, perDayDelta: 0, direction: "unchanged" },
      rankingGrowthAvailable: true,
    });
  });

  it.each([
    {
      counter: "Stars",
      current: metrics("2026-08-11T09:00:00.000Z", 99, 21),
      expected: { stars: { delta: -1, direction: "decrease" } },
    },
    {
      counter: "Forks",
      current: metrics("2026-08-11T09:00:00.000Z", 101, 19),
      expected: { forks: { delta: -1, direction: "decrease" } },
    },
  ])("preserves a $counter counter decrease as an unavailable anomaly", ({
    current,
    expected,
  }) => {
    const growth = calculateGithubAiRepositoryGrowth(
      input({
        metricsHistory: [
          metrics("2026-08-10T09:00:00.000Z", 100, 20),
          current,
        ],
      }),
    );

    expect(growth).toMatchObject({
      status: "counter_decrease",
      rankingGrowthAvailable: false,
      ...expected,
    });
  });

  it.each([
    ["negative metric", metrics("2026-08-11T09:00:00.000Z", -1, 1)],
    [
      "Repository mismatch",
      { ...metrics("2026-08-11T09:00:00.000Z", 1, 1), githubRepositoryId: 9 },
    ],
    ["invalid timestamp", metrics("not-a-timestamp", 1, 1)],
  ])("rejects %s through one stable safe error", (_, invalidMetrics) => {
    expect(() =>
      calculateGithubAiRepositoryGrowth(
        input({ metricsHistory: [invalidMetrics] }),
      ),
    ).toThrowError(GithubAiGrowthCalculatorError);

    try {
      calculateGithubAiRepositoryGrowth(
        input({ metricsHistory: [invalidMetrics] }),
      );
    } catch (error) {
      expect(JSON.stringify(error)).not.toContain("token");
      expect(JSON.stringify(error)).not.toContain("Authorization");
      expect(error).toMatchObject({
        code: "GITHUB_AI_GROWTH_INVALID_INPUT",
        message: "GitHub AI growth calculation input is invalid.",
      });
    }
  });

  it("rejects duplicate observations and invalid analysis boundaries", () => {
    const duplicate = metrics("2026-08-11T09:00:00.000Z", 100, 20);

    expect(() =>
      calculateGithubAiRepositoryGrowth(
        input({ metricsHistory: [duplicate, duplicate] }),
      ),
    ).toThrowError(GithubAiGrowthCalculatorError);
    expect(() =>
      calculateGithubAiRepositoryGrowth(input({ analysisDate: "2026-02-30" })),
    ).toThrowError(GithubAiGrowthCalculatorError);
    expect(() =>
      calculateGithubAiRepositoryGrowth(
        input({ repositoryFirstSeenAt: "2026-08-12T00:00:00.000Z" }),
      ),
    ).toThrowError(GithubAiGrowthCalculatorError);
  });

  it("requires the frozen classifier and taxonomy versions", () => {
    const forgedClassification = {
      ...classification(),
      classifierVersion: "future-classifier",
    } as unknown as GithubAiClassificationResult;

    expect(() =>
      calculateGithubAiRepositoryGrowth(
        input({ classification: forgedClassification }),
      ),
    ).toThrowError(GithubAiGrowthCalculatorError);
  });

  it("accepts the existing classifier's explicit unclassified output", () => {
    const unclassified = classifyGithubAiRepository({
      taxonomyVersion: "github-ai-taxonomy-v1",
      repository: {
        ...repository(),
        repositoryName: "ordinary-repository",
        description: null,
        githubTopics: [],
      },
      matchedProfileIds: [],
    });
    const growth = calculateGithubAiRepositoryGrowth(
      input({ classification: unclassified }),
    );

    expect(growth).toMatchObject({
      primaryCategory: null,
      status: "available",
    });
  });

  it("returns deeply immutable deterministic output without reading wall time", () => {
    const now = vi.spyOn(Date, "now");
    const first = calculateGithubAiRepositoryGrowth(input());
    const second = calculateGithubAiRepositoryGrowth(input());

    expect(first).toEqual(second);
    expect(now).not.toHaveBeenCalled();
    expect(Object.isFrozen(first)).toBe(true);
    expect(Object.isFrozen(first.stars)).toBe(true);
    expect(Object.isFrozen(first.forks)).toBe(true);
  });
});
