import "server-only";

import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  AiDiscoveryDashboardError,
} from "@/features/ai-intelligence-center/dashboard/ai-discovery-dashboard-contract";
import {
  AiDiscoveryDashboardService,
  parseAiDiscoveryDashboardRankingQuery,
  parseAiDiscoveryDashboardSnapshotQuery,
} from "@/features/ai-intelligence-center/dashboard/ai-discovery-dashboard-service";
import type { AiDiscoveryCategoryProjectionResult } from "@/features/ai-intelligence-center/intelligence/projection/ai-discovery-category-projection";

vi.mock("server-only", () => ({}));

const ownerId = "11111111-1111-4111-8111-111111111111";
const digest = "a".repeat(64);
const sourceDigest = "b".repeat(64);
const analysisDate = "2026-08-13";
const analysisAt = `${analysisDate}T00:00:00.000Z`;

function published() {
  return {
    manifest: {
      owner_id: ownerId,
      lifecycle_status: "published",
    },
    snapshot: {
      owner_id: ownerId,
      snapshot_digest: digest,
      snapshot_payload: {
        analysisAt,
        analysisDate,
      },
    },
  } as never;
}

function projection(): AiDiscoveryCategoryProjectionResult {
  const empty = (categoryId: string, categoryName: string) => ({
    categoryId,
    categoryName,
    description: `${categoryName} description`,
    taxonomyVersion: "ai-discovery-category-projection-taxonomy-v1",
    repositories: [],
  });

  return {
    projectionVersion: "ai-discovery-category-projection-v1",
    taxonomyVersion: "ai-discovery-category-projection-taxonomy-v1",
    classifierVersion: "ai-discovery-category-classifier-v1",
    snapshotDigest: digest,
    sourceArtifactDigest: sourceDigest,
    analysisDate,
    rankingBasis: "persisted_snapshot_score",
    categories: [
      {
        ...empty("agent", "AI Agent"),
        repositories: [
          {
            projectionRank: 1,
            githubRepositoryId: 101,
            repositoryName: "agent-runtime",
            repositoryUrl: "https://github.com/example/agent-runtime",
            description: "AI agent runtime",
            language: "TypeScript",
            stars: 5000,
            forks: 400,
            repositoryUpdatedAt: "2026-08-12T23:30:00.000Z",
            sourceCategory: "agent",
            sourceRank: 2,
            persistedScore: 88.25,
            rankingConfidence: {
              status: "complete_evidence",
              availableWeight: 1,
              growthAvailable: true,
              coverageComplete: true,
            },
            classificationConfidence: 0.85,
            confidenceBand: "strong",
            reasonCode: "DASHBOARD_CATEGORY_RULE_THRESHOLD_MET",
            matchedRules: ["agent.description.v1"],
            classifierVersion: "ai-discovery-category-classifier-v1",
          },
        ],
      },
      empty("llm", "LLM"),
      empty("coding_ai", "Coding AI"),
      empty("image_ai", "Image AI"),
      empty("video_ai", "Video AI"),
      empty("audio_ai", "Audio AI"),
      empty("framework", "AI Framework"),
      empty("developer_tools", "Developer Tools"),
    ],
  } as unknown as AiDiscoveryCategoryProjectionResult;
}

function harness() {
  const repository = {
    getLatest: vi.fn().mockResolvedValue(published()),
    findByDate: vi.fn().mockResolvedValue(published()),
    list: vi.fn(async (_ownerId, options) =>
      options.limit === 1
        ? []
        : [
            { analysisDate: "2026-08-13" },
            { analysisDate: "2026-08-12" },
            { analysisDate: "2026-08-11" },
          ],
    ),
    getEvidence: vi.fn().mockResolvedValue({
      sourceArtifactDigest: sourceDigest,
      collectedAt: analysisAt,
      repositories: [],
    }),
  };
  const buildProjection = vi.fn().mockReturnValue(projection());
  const service = new AiDiscoveryDashboardService({
    repository,
    buildProjection,
  });

  return { repository, buildProjection, service };
}

describe("AI Discovery Dashboard query validation", () => {
  it("accepts an allowlisted category and latest or exact UTC date", () => {
    expect(
      parseAiDiscoveryDashboardRankingQuery(
        new URLSearchParams("category=agent"),
      ),
    ).toEqual({ category: "agent", snapshot: "latest" });
    expect(
      parseAiDiscoveryDashboardRankingQuery(
        new URLSearchParams("category=llm&snapshot=2026-08-13"),
      ),
    ).toEqual({ category: "llm", snapshot: "2026-08-13" });
  });

  it.each([
    "",
    "category=unknown",
    "category=agent&category=llm",
    "category=agent&snapshot=2026-02-30",
    "category=agent&write=true",
  ])("fails closed for invalid ranking query: %s", (query) => {
    expect(() =>
      parseAiDiscoveryDashboardRankingQuery(new URLSearchParams(query)),
    ).toThrowError(
      expect.objectContaining({
        code: "AI_DISCOVERY_DASHBOARD_INVALID_REQUEST",
      }),
    );
  });

  it("bounds Snapshot history filters", () => {
    expect(
      parseAiDiscoveryDashboardSnapshotQuery(
        new URLSearchParams("limit=30&before=2026-08-13"),
      ),
    ).toEqual({ limit: 30, before: "2026-08-13" });

    for (const query of [
      "limit=0",
      "limit=91",
      "limit=01",
      "before=2026-02-30",
      "after=2026-08-13",
    ]) {
      expect(() =>
        parseAiDiscoveryDashboardSnapshotQuery(new URLSearchParams(query)),
      ).toThrow(AiDiscoveryDashboardError);
    }
  });
});

describe("AiDiscoveryDashboardService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("maps persisted Projection score and rank without recalculation", async () => {
    const { service, repository, buildProjection } = harness();
    const result = await service.rankings(
      ownerId,
      new URLSearchParams("category=agent"),
    );

    expect(repository.getLatest).toHaveBeenCalledWith(ownerId);
    expect(repository.findByDate).not.toHaveBeenCalled();
    expect(buildProjection).toHaveBeenCalledOnce();
    expect(result).toEqual({
      contractVersion: "ai-discovery-dashboard-v1",
      snapshot: { date: analysisDate, selection: "latest" },
      category: { id: "agent", label: "AI Agent" },
      rankings: [
        {
          rank: 1,
          repositoryName: "agent-runtime",
          repositoryUrl: "https://github.com/example/agent-runtime",
          description: "AI agent runtime",
          stars: 5000,
          forks: 400,
          language: "TypeScript",
          repositoryUpdatedAt: "2026-08-12T23:30:00.000Z",
          rankingChange: { status: "new", positions: null },
          category: "agent",
          score: 88.25,
          snapshotDate: analysisDate,
        },
      ],
    });
  });

  it("compares the previous Published Snapshot as up, down, new, or unchanged", async () => {
    const { service, repository, buildProjection } = harness();
    const base = projection();
    const template = base.categories[0].repositories[0];
    const projectedRepository = (id: number, rank: number) => ({
      ...template,
      githubRepositoryId: id,
      projectionRank: rank,
      repositoryName: `repository-${id}`,
      repositoryUrl: `https://github.com/example/repository-${id}`,
    });
    const current = {
      ...base,
      categories: [
        {
          ...base.categories[0],
          repositories: [
            projectedRepository(1, 1),
            projectedRepository(2, 2),
            projectedRepository(3, 3),
            projectedRepository(4, 4),
          ],
        },
        ...base.categories.slice(1),
      ],
    } as unknown as AiDiscoveryCategoryProjectionResult;
    const previous = {
      ...base,
      analysisDate: "2026-08-12",
      categories: [
        {
          ...base.categories[0],
          repositories: [
            projectedRepository(2, 1),
            projectedRepository(3, 3),
            projectedRepository(1, 4),
          ],
        },
        ...base.categories.slice(1),
      ],
    } as unknown as AiDiscoveryCategoryProjectionResult;
    repository.list.mockResolvedValueOnce([
      { analysisDate: "2026-08-12" },
    ]);
    buildProjection.mockReset();
    buildProjection.mockReturnValueOnce(current).mockReturnValueOnce(previous);

    const result = await service.rankings(
      ownerId,
      new URLSearchParams("category=agent"),
    );

    expect(result.rankings.map(({ rankingChange }) => rankingChange)).toEqual([
      { status: "up", positions: 3 },
      { status: "down", positions: -1 },
      { status: "unchanged", positions: 0 },
      { status: "new", positions: null },
    ]);
    expect(repository.findByDate).toHaveBeenCalledWith(
      ownerId,
      "2026-08-12",
    );
  });

  it("selects an exact historical date without latest fallback", async () => {
    const { service, repository } = harness();
    const result = await service.rankings(
      ownerId,
      new URLSearchParams("category=llm&snapshot=2026-08-13"),
    );

    expect(repository.findByDate).toHaveBeenCalledWith(ownerId, analysisDate);
    expect(repository.getLatest).not.toHaveBeenCalled();
    expect(result.snapshot.selection).toBe("historical");
    expect(result.rankings).toEqual([]);
  });

  it("returns stable not-found and unavailable errors", async () => {
    const missing = harness();
    missing.repository.findByDate.mockResolvedValue(null);

    await expect(
      missing.service.rankings(
        ownerId,
        new URLSearchParams("category=agent&snapshot=2026-08-12"),
      ),
    ).rejects.toMatchObject({
      code: "AI_DISCOVERY_DASHBOARD_SNAPSHOT_NOT_FOUND",
      status: 404,
    });

    const failed = harness();
    failed.repository.getEvidence.mockRejectedValue(
      new Error("postgres password=secret sql select *"),
    );

    const error = await failed.service
      .rankings(ownerId, new URLSearchParams("category=agent"))
      .catch((caught) => caught);

    expect(error).toMatchObject({
      code: "AI_DISCOVERY_DASHBOARD_DATA_UNAVAILABLE",
      status: 503,
    });
    expect(JSON.stringify(error)).not.toContain("secret");
    expect(JSON.stringify(error)).not.toContain("select *");
  });

  it("returns deterministic bounded Snapshot history with a cursor", async () => {
    const { service, repository } = harness();
    const result = await service.snapshots(
      ownerId,
      new URLSearchParams("limit=2&before=2026-08-14"),
    );

    expect(repository.list).toHaveBeenCalledWith(ownerId, {
      limit: 3,
      before: "2026-08-14",
    });
    expect(result.snapshots).toHaveLength(2);
    expect(result.snapshots[0]).toEqual({
      snapshotDate: "2026-08-13",
      categoryAvailability: [
        "agent",
        "llm",
        "coding_ai",
        "image_ai",
        "video_ai",
        "audio_ai",
        "framework",
        "developer_tools",
      ],
    });
    expect(result.nextBefore).toBe("2026-08-12");
  });
});
