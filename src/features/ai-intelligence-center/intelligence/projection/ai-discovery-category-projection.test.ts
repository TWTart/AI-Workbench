import { describe, expect, it, vi } from "vitest";

import { classifyGithubAiRepository } from "@/features/ai-intelligence-center/intelligence/classification/github-ai-classifier";
import {
  calculateGithubAiRepositoryGrowth,
  type GithubAiGrowthSourceCoverage,
} from "@/features/ai-intelligence-center/intelligence/growth/github-ai-growth-calculator";
import {
  buildAiDiscoveryCategoryProjection,
  AiDiscoveryCategoryProjectionError,
  type AiDiscoveryProjectionRepositoryEvidence,
  type AiDiscoveryPublishedSnapshotProjectionInput,
} from "@/features/ai-intelligence-center/intelligence/projection/ai-discovery-category-projection";
import {
  AI_DISCOVERY_CATEGORY_IDS,
  AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION,
  AI_DISCOVERY_CATEGORY_PROJECTION_V1_VERSION,
} from "@/features/ai-intelligence-center/intelligence/projection/ai-discovery-category-taxonomy";
import { rankGithubAiRepositories } from "@/features/ai-intelligence-center/intelligence/ranking/github-ai-ranking-engine";
import {
  createGithubAiRankingSnapshot,
  type GithubAiRankingSnapshot,
  type GithubAiSnapshotCandidate,
} from "@/features/ai-intelligence-center/intelligence/snapshot/github-ai-ranking-snapshot";
import type {
  NormalizedGithubRepository,
  NormalizedGithubRepositoryMetrics,
} from "@/features/ai-intelligence-center/ingestion/github-repository-domain";

vi.mock("server-only", () => ({}));

const analysisAt = "2026-08-13T00:00:00.000Z";
const analysisDate = "2026-08-13";
const ownerId = "11111111-1111-4111-8111-111111111111";
const sourceArtifactDigest = "b".repeat(64);

type CandidateSpec = Readonly<{
  id: number;
  repositoryName: string;
  description: string;
  topics: readonly string[];
  stars?: number;
}>;

type FixtureCandidate = Readonly<{
  snapshotCandidate: GithubAiSnapshotCandidate;
  evidence: AiDiscoveryProjectionRepositoryEvidence;
}>;

function fixtureCandidate(
  spec: CandidateSpec,
  coverage: GithubAiGrowthSourceCoverage,
): FixtureCandidate {
  const repository: NormalizedGithubRepository = {
    githubRepositoryId: spec.id,
    ownerLogin: `owner-${spec.id}`,
    repositoryName: spec.repositoryName,
    fullName: `owner-${spec.id}/${spec.repositoryName}`,
    htmlUrl: `https://github.com/owner-${spec.id}/${spec.repositoryName}`,
    description: spec.description,
    language: "TypeScript",
    githubTopics: [...spec.topics, "code-generation"],
    licenseSpdx: "MIT",
    isArchived: false,
    isFork: false,
    githubCreatedAt: "2025-01-01T00:00:00.000Z",
    githubUpdatedAt: analysisAt,
    githubPushedAt: analysisAt,
  };
  const matchedProfileIds = ["coding-ai", "agent"] as const;
  const classification = classifyGithubAiRepository({
    taxonomyVersion: "github-ai-taxonomy-v1",
    repository,
    matchedProfileIds,
  });
  const currentMetrics: NormalizedGithubRepositoryMetrics = {
    githubRepositoryId: spec.id,
    stars: spec.stars ?? 1_000 + spec.id,
    forks: 100 + spec.id,
    openIssues: 10,
    observedAt: analysisAt,
  };
  const baselineMetrics: NormalizedGithubRepositoryMetrics = {
    githubRepositoryId: spec.id,
    stars: currentMetrics.stars - 10,
    forks: currentMetrics.forks - 1,
    openIssues: 9,
    observedAt: "2026-08-12T00:00:00.000Z",
  };
  const repositoryFirstSeenAt = "2026-08-01T00:00:00.000Z";
  const metricsHistory = [baselineMetrics, currentMetrics];
  const growth = calculateGithubAiRepositoryGrowth({
    classification,
    analysisDate,
    repositoryFirstSeenAt,
    sourceCoverage: coverage,
    metricsHistory,
  });

  return Object.freeze({
    snapshotCandidate: Object.freeze({
      repository,
      classification,
      growth,
      matchedProfileIds,
      repositoryFirstSeenAt,
      metricsHistory,
    }),
    evidence: Object.freeze({
      githubRepositoryId: spec.id,
      repositoryName: spec.repositoryName,
      repositoryUrl: repository.htmlUrl,
      description: spec.description,
      language: repository.language,
      topics: Object.freeze([...spec.topics]),
      metadata: Object.freeze([]),
      stars: currentMetrics.stars,
      forks: currentMetrics.forks,
      githubUpdatedAt: repository.githubUpdatedAt,
      observedAt: currentMetrics.observedAt,
    }),
  });
}

function snapshotFixture(
  specs: readonly CandidateSpec[],
  coverage: GithubAiGrowthSourceCoverage = "complete",
) {
  const candidates = specs.map((spec) => fixtureCandidate(spec, coverage));
  const snapshotCandidates = candidates.map(
    ({ snapshotCandidate }) => snapshotCandidate,
  );
  const rankingResult = rankGithubAiRepositories({
    taxonomyVersion: "github-ai-taxonomy-v1",
    analysisAt,
    analysisDate,
    sourceCoverage: coverage,
    candidates: snapshotCandidates,
  });
  const snapshot = createGithubAiRankingSnapshot({
    searchProfileRegistryVersion: "github-ai-search-profiles-v1",
    rankingResult,
    candidates: snapshotCandidates,
  });

  return Object.freeze({
    snapshot,
    evidence: Object.freeze(candidates.map(({ evidence }) => evidence)),
  });
}

function projectionInput(
  snapshot: GithubAiRankingSnapshot,
  evidence: readonly AiDiscoveryProjectionRepositoryEvidence[],
  overrides: Partial<AiDiscoveryPublishedSnapshotProjectionInput> = {},
): AiDiscoveryPublishedSnapshotProjectionInput {
  return {
    authorizedOwnerId: ownerId,
    publication: {
      ownerId,
      lifecycleStatus: "published",
      coverageStatus: "complete",
      publicationStatus: "eligible",
      snapshotDigest: snapshot.snapshotDigest,
    },
    snapshot,
    sourceEvidence: {
      ownerId,
      sourceArtifactDigest,
      coverageStatus: "complete",
      collectedAt: snapshot.analysisAt,
      repositories: evidence,
    },
    taxonomyVersion:
      AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION,
    ...overrides,
  };
}

function agentSpecs(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    repositoryName: `ai-agent-code-assistant-${index + 1}`,
    description: "An AI agent runtime and code generation assistant",
    topics: ["ai-agent"],
    stars: 2_000 - index * 10,
  }));
}

function maximumPersistedScore(snapshot: GithubAiRankingSnapshot, id: number) {
  return Math.max(
    ...snapshot.categories.flatMap(({ repositories }) =>
      repositories
        .filter(({ githubRepositoryId }) => githubRepositoryId === id)
        .map(({ score }) => score),
    ),
  );
}

describe("AI Discovery Category Ranking Projection", () => {
  it("builds eight deterministic categories from an eligible Published Snapshot", () => {
    const fixture = snapshotFixture([
      ...agentSpecs(2),
      {
        id: 20,
        repositoryName: "llm-inference-code-assistant",
        description: "Large language model inference and code generation",
        topics: ["llm-inference"],
        stars: 1_800,
      },
    ]);
    const result = buildAiDiscoveryCategoryProjection(
      projectionInput(fixture.snapshot, fixture.evidence),
    );

    expect(result).toMatchObject({
      projectionVersion: AI_DISCOVERY_CATEGORY_PROJECTION_V1_VERSION,
      taxonomyVersion:
        AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION,
      snapshotDigest: fixture.snapshot.snapshotDigest,
      sourceArtifactDigest,
      analysisDate,
      rankingBasis: "persisted_snapshot_score",
    });
    expect(result.categories.map(({ categoryId }) => categoryId)).toEqual(
      AI_DISCOVERY_CATEGORY_IDS,
    );
    expect(
      result.categories.find(({ categoryId }) => categoryId === "agent")
        ?.repositories,
    ).toHaveLength(2);
    expect(
      result.categories.find(({ categoryId }) => categoryId === "llm")
        ?.repositories,
    ).toHaveLength(1);
  });

  it("creates independent Top10 ranks without recalculating persisted scores", () => {
    const fixture = snapshotFixture(agentSpecs(12));
    const result = buildAiDiscoveryCategoryProjection(
      projectionInput(fixture.snapshot, fixture.evidence),
    );
    const agent = result.categories.find(
      ({ categoryId }) => categoryId === "agent",
    );

    expect(agent?.repositories).toHaveLength(10);
    expect(agent?.repositories.map(({ projectionRank }) => projectionRank)).toEqual(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    );
    expect(
      agent?.repositories.every(
        ({ githubRepositoryId, persistedScore }) =>
          persistedScore ===
          maximumPersistedScore(fixture.snapshot, githubRepositoryId),
      ),
    ).toBe(true);
    expect(
      agent?.repositories.every(
        (repository, index, repositories) =>
          index === 0 ||
          repositories[index - 1].persistedScore >= repository.persistedScore,
      ),
    ).toBe(true);
  });

  it("allows one Repository in multiple independent Projection categories", () => {
    const fixture = snapshotFixture([
      {
        id: 50,
        repositoryName: "ai-agent-ai-framework-code-assistant",
        description:
          "An AI agent runtime, AI framework, and code generation assistant",
        topics: ["ai-agent", "ai-framework"],
      },
    ]);
    const result = buildAiDiscoveryCategoryProjection(
      projectionInput(fixture.snapshot, fixture.evidence),
    );

    expect(
      result.categories.find(({ categoryId }) => categoryId === "agent")
        ?.repositories[0].githubRepositoryId,
    ).toBe(50);
    expect(
      result.categories.find(({ categoryId }) => categoryId === "framework")
        ?.repositories[0].githubRepositoryId,
    ).toBe(50);
  });

  it("admits exact Source Profile attribution without recalculating score", () => {
    const fixture = snapshotFixture([
      {
        id: 51,
        repositoryName: "plain-repository",
        description: "A general purpose utility",
        topics: [],
        stars: 1_234,
      },
    ]);
    const evidence = [
      {
        ...fixture.evidence[0],
        sourceCategoryAttributions: ["llm" as const],
      },
    ];
    const result = buildAiDiscoveryCategoryProjection(
      projectionInput(fixture.snapshot, evidence),
    );
    const llm = result.categories.find(
      ({ categoryId }) => categoryId === "llm",
    );

    expect(llm?.repositories).toHaveLength(1);
    expect(llm?.repositories[0]).toMatchObject({
      githubRepositoryId: 51,
      persistedScore: maximumPersistedScore(fixture.snapshot, 51),
      reasonCode: "DASHBOARD_CATEGORY_SOURCE_PROFILE_ATTRIBUTION",
      classifierVersion: "ai-discovery-dashboard-source-attribution-v1",
    });
  });

  it("is deterministic and independent from evidence input order and network", () => {
    const fixture = snapshotFixture(agentSpecs(4));
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const first = buildAiDiscoveryCategoryProjection(
      projectionInput(fixture.snapshot, fixture.evidence),
    );
    const second = buildAiDiscoveryCategoryProjection(
      projectionInput(fixture.snapshot, [...fixture.evidence].reverse()),
    );

    expect(second).toEqual(first);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("normalizes an equivalent PostgreSQL timestamp offset for Dashboard output", () => {
    const fixture = snapshotFixture(agentSpecs(1));
    const evidence = [
      {
        ...fixture.evidence[0],
        githubUpdatedAt: "2026-08-13T00:00:00+00:00",
      },
    ];
    const result = buildAiDiscoveryCategoryProjection(
      projectionInput(fixture.snapshot, evidence),
    );
    const agent = result.categories.find(
      ({ categoryId }) => categoryId === "agent",
    );

    expect(agent?.repositories[0].repositoryUpdatedAt).toBe(analysisAt);
    expect(evidence[0].githubUpdatedAt).toBe("2026-08-13T00:00:00+00:00");
  });

  it("does not rank Source evidence that has no persisted Snapshot score", () => {
    const fixture = snapshotFixture(agentSpecs(1));
    const extra: AiDiscoveryProjectionRepositoryEvidence = {
      githubRepositoryId: 999,
      repositoryName: "llm-inference-server",
      repositoryUrl: "https://github.com/example/llm-inference-server",
      description: "Large language model inference",
      language: "Python",
      topics: ["llm-inference"],
      metadata: [],
      stars: 999_999,
      forks: 50_000,
      githubUpdatedAt: analysisAt,
      observedAt: analysisAt,
    };
    const result = buildAiDiscoveryCategoryProjection(
      projectionInput(fixture.snapshot, [...fixture.evidence, extra]),
    );

    expect(
      result.categories.flatMap(({ repositories }) => repositories),
    ).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ githubRepositoryId: 999 }),
      ]),
    );
  });

  it("does not mutate Snapshot or Repository evidence and freezes its result", () => {
    const fixture = snapshotFixture(agentSpecs(2));
    const originalSnapshot = structuredClone(fixture.snapshot);
    const originalEvidence = structuredClone(fixture.evidence);
    const result = buildAiDiscoveryCategoryProjection(
      projectionInput(fixture.snapshot, fixture.evidence),
    );

    expect(fixture.snapshot).toEqual(originalSnapshot);
    expect(fixture.evidence).toEqual(originalEvidence);
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.categories)).toBe(true);
    expect(result.categories.every(Object.isFrozen)).toBe(true);
    expect(
      result.categories.every(({ repositories }) =>
        Object.isFrozen(repositories),
      ),
    ).toBe(true);
    expect(
      result.categories
        .flatMap(({ repositories }) => repositories)
        .every(
          (repository) =>
            Object.isFrozen(repository) &&
            Object.isFrozen(repository.rankingConfidence) &&
            Object.isFrozen(repository.matchedRules),
        ),
    ).toBe(true);
  });

  it("rejects owner mismatch, missing evidence, and inconsistent counters", () => {
    const fixture = snapshotFixture(agentSpecs(2));

    expect(() =>
      buildAiDiscoveryCategoryProjection(
        projectionInput(fixture.snapshot, fixture.evidence, {
          authorizedOwnerId: "22222222-2222-4222-8222-222222222222",
        }),
      ),
    ).toThrow(AiDiscoveryCategoryProjectionError);
    expect(() =>
      buildAiDiscoveryCategoryProjection(
        projectionInput(fixture.snapshot, fixture.evidence.slice(1)),
      ),
    ).toThrow(AiDiscoveryCategoryProjectionError);
    expect(() =>
      buildAiDiscoveryCategoryProjection(
        projectionInput(fixture.snapshot, [
          { ...fixture.evidence[0], stars: 1 },
          fixture.evidence[1],
        ]),
      ),
    ).toThrow(AiDiscoveryCategoryProjectionError);
  });

  it("rejects duplicate or unsupported Source category attribution", () => {
    const fixture = snapshotFixture(agentSpecs(1));

    expect(() =>
      buildAiDiscoveryCategoryProjection(
        projectionInput(fixture.snapshot, [
          {
            ...fixture.evidence[0],
            sourceCategoryAttributions: ["agent", "agent"],
          },
        ]),
      ),
    ).toThrow(AiDiscoveryCategoryProjectionError);
    expect(() =>
      buildAiDiscoveryCategoryProjection(
        projectionInput(fixture.snapshot, [
          {
            ...fixture.evidence[0],
            sourceCategoryAttributions: [
              "unsupported",
            ] as unknown as readonly (typeof AI_DISCOVERY_CATEGORY_IDS)[number][],
          },
        ]),
      ),
    ).toThrow(AiDiscoveryCategoryProjectionError);
  });

  it("rejects Shadow/Partial Snapshots and unsafe Repository URLs", () => {
    const partial = snapshotFixture(agentSpecs(1), "partial");
    const complete = snapshotFixture(agentSpecs(1));

    expect(() =>
      buildAiDiscoveryCategoryProjection(
        projectionInput(partial.snapshot, partial.evidence),
      ),
    ).toThrow(AiDiscoveryCategoryProjectionError);
    expect(() =>
      buildAiDiscoveryCategoryProjection(
        projectionInput(complete.snapshot, [
          {
            ...complete.evidence[0],
            repositoryUrl: "https://example.com/private-repository",
          },
        ]),
      ),
    ).toThrow(AiDiscoveryCategoryProjectionError);
  });
});
