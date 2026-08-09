import { beforeEach, describe, expect, it, vi } from "vitest";

import { readGitHubDiscoveryRanking } from "@/features/ai-discovery-center/services/github-discovery-service";
import type { AiDiscoveryRankingData } from "@/features/ai-discovery-center/types/github-project";
import {
  legacyAiDiscoveryReadSource,
  mapLegacyDiscoveryRanking,
} from "@/features/ai-intelligence-center/compatibility/legacy-snapshot-adapter";
import {
  AiIntelligenceCompatibilityReadError,
  compareAiIntelligenceReadSources,
  type AiIntelligenceCompatibilitySnapshot,
  type AiIntelligenceReadSource,
  type AiIntelligenceReadSourceName,
  readDefaultAiIntelligenceSnapshot,
} from "@/features/ai-intelligence-center/compatibility/read-source";
import { OwnerAccessError, requireOwner } from "@/lib/auth/owner";

vi.mock("server-only", () => ({}));

vi.mock("@/features/ai-discovery-center/services/github-discovery-service", () => ({
  readGitHubDiscoveryRanking: vi.fn(),
}));

vi.mock("@/lib/auth/owner", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/auth/owner")>();
  return {
    ...original,
    requireOwner: vi.fn(),
  };
});

const legacyRanking: AiDiscoveryRankingData = {
  label: "AI Discovery Ranking",
  snapshotDate: "2026-08-10",
  projects: [
    {
      repositoryId: 101,
      name: "openai/codex",
      url: "https://github.com/openai/codex",
      stars: 50_000,
      forks: 4_000,
      language: null,
      description: null,
      pushedAt: "2026-08-10T00:00:00.000Z",
      starGrowth: 100,
      score: 98.5,
      rank: 1,
    },
  ],
};

function compatibilitySnapshot<TSource extends AiIntelligenceReadSourceName>(
  source: TSource,
  githubRepositoryId: number,
): AiIntelligenceCompatibilitySnapshot<TSource> {
  return {
    source,
    dataDate: "2026-08-10",
    repositories: [
      {
        githubRepositoryId,
        fullName: source === "legacy" ? "legacy/repository" : "new/repository",
        htmlUrl: `https://github.com/${source}/repository`,
        stars: 100,
        forks: 10,
        language: null,
        description: null,
        githubPushedAt: null,
        starGrowth: null,
        score: null,
        rank: null,
        category: source === "new" ? "ai-coding" : null,
      },
    ],
  };
}

function readSource<TSource extends AiIntelligenceReadSourceName>(
  name: TSource,
  snapshot: AiIntelligenceCompatibilitySnapshot<TSource> | null,
): AiIntelligenceReadSource<TSource> & { read: ReturnType<typeof vi.fn> } {
  return {
    name,
    read: vi.fn(async () => snapshot),
  };
}

describe("AI Intelligence legacy compatibility boundary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(readGitHubDiscoveryRanking).mockResolvedValue(legacyRanking);
    vi.mocked(requireOwner).mockResolvedValue({
      status: "owner",
      userId: "11111111-1111-4111-8111-111111111111",
    });
  });

  it("maps only reliable legacy fields and keeps unsupported category nullable", () => {
    const snapshot = mapLegacyDiscoveryRanking(legacyRanking);

    expect(snapshot).toEqual({
      source: "legacy",
      dataDate: "2026-08-10",
      repositories: [
        {
          githubRepositoryId: 101,
          fullName: "openai/codex",
          htmlUrl: "https://github.com/openai/codex",
          stars: 50_000,
          forks: 4_000,
          language: null,
          description: null,
          githubPushedAt: "2026-08-10T00:00:00.000Z",
          starGrowth: 100,
          score: 98.5,
          rank: 1,
          category: null,
        },
      ],
    });
  });

  it("maps an empty legacy system to no available snapshot", () => {
    expect(
      mapLegacyDiscoveryRanking({
        label: "AI Discovery Ranking",
        snapshotDate: null,
        projects: [],
      }),
    ).toBeNull();
  });

  it("uses the unchanged legacy service as the concrete legacy read source", async () => {
    await expect(legacyAiDiscoveryReadSource.read()).resolves.toEqual(
      mapLegacyDiscoveryRanking(legacyRanking),
    );
    expect(readGitHubDiscoveryRanking).toHaveBeenCalledTimes(1);
  });

  it.each([
    {
      name: "legacy-only",
      legacy: compatibilitySnapshot("legacy", 101),
      newSnapshot: null,
      expectedAvailability: { legacy: true, new: false },
    },
    {
      name: "new-only",
      legacy: null,
      newSnapshot: compatibilitySnapshot("new", 202),
      expectedAvailability: { legacy: false, new: true },
    },
    {
      name: "both",
      legacy: compatibilitySnapshot("legacy", 101),
      newSnapshot: compatibilitySnapshot("new", 202),
      expectedAvailability: { legacy: true, new: true },
    },
    {
      name: "neither",
      legacy: null,
      newSnapshot: null,
      expectedAvailability: { legacy: false, new: false },
    },
  ])(
    "reports $name without changing the legacy default",
    async ({ legacy, newSnapshot, expectedAvailability }) => {
      const sources = {
        legacy: readSource("legacy", legacy),
        new: readSource("new", newSnapshot),
      };
      const comparison = await compareAiIntelligenceReadSources(sources);

      expect(comparison).toMatchObject({
        defaultSource: "legacy",
        selectedSnapshot: legacy,
        legacySnapshot: legacy,
        newSnapshot,
        availability: expectedAvailability,
      });
    },
  );

  it("reads only legacy by default and never implicitly falls back to new", async () => {
    const sources = {
      legacy: readSource("legacy", null),
      new: readSource("new", compatibilitySnapshot("new", 202)),
    };

    await expect(readDefaultAiIntelligenceSnapshot(sources)).resolves.toBeNull();
    expect(sources.legacy.read).toHaveBeenCalledTimes(1);
    expect(sources.new.read).not.toHaveBeenCalled();
    expect(requireOwner).toHaveBeenCalledTimes(1);
  });

  it("fails closed before either source is read when the caller is not the owner", async () => {
    const sources = {
      legacy: readSource("legacy", compatibilitySnapshot("legacy", 101)),
      new: readSource("new", compatibilitySnapshot("new", 202)),
    };
    vi.mocked(requireOwner).mockRejectedValue(new OwnerAccessError("forbidden"));

    await expect(compareAiIntelligenceReadSources(sources)).rejects.toEqual(
      new OwnerAccessError("forbidden"),
    );
    expect(sources.legacy.read).not.toHaveBeenCalled();
    expect(sources.new.read).not.toHaveBeenCalled();
  });

  it("fails closed with a stable error that does not expose credentials", async () => {
    const sources = {
      legacy: {
        name: "legacy",
        read: vi.fn(async () => {
          throw new Error(
            "SUPABASE_SERVICE_ROLE_KEY=secret Authorization: Bearer secret",
          );
        }),
      },
      new: readSource("new", null),
    } satisfies {
      legacy: AiIntelligenceReadSource<"legacy">;
      new: AiIntelligenceReadSource<"new">;
    };

    await expect(readDefaultAiIntelligenceSnapshot(sources)).rejects.toEqual(
      new AiIntelligenceCompatibilityReadError(),
    );
    expect(new AiIntelligenceCompatibilityReadError().message).not.toContain(
      "secret",
    );
  });
});
