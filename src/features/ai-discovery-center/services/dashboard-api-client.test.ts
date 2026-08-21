import { readFileSync } from "node:fs";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DashboardApiClientError,
  fetchDashboardRankings,
  fetchDashboardSnapshots,
} from "@/features/ai-discovery-center/services/dashboard-api-client";

const rankingResponse = {
  contractVersion: "ai-discovery-dashboard-v1",
  snapshot: { date: "2026-08-13", selection: "latest" },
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
      snapshotDate: "2026-08-13",
    },
  ],
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Dashboard API Client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("requests only the accepted rankings GET endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(rankingResponse));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      fetchDashboardRankings({ category: "agent", snapshot: "latest" }),
    ).resolves.toEqual(rankingResponse);

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/ai-discovery/dashboard/rankings?category=agent&snapshot=latest",
      expect.objectContaining({
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      }),
    );
  });

  it("requests bounded Snapshot history from the accepted endpoint", async () => {
    const history = {
      contractVersion: "ai-discovery-dashboard-v1",
      snapshots: [
        {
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
        },
      ],
      nextBefore: null,
    };
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(history));
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchDashboardSnapshots()).resolves.toEqual(history);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/ai-discovery/dashboard/snapshots?limit=90",
      expect.objectContaining({ method: "GET", cache: "no-store" }),
    );
  });

  it.each([
    { ...rankingResponse, contractVersion: "unknown" },
    { ...rankingResponse, rankings: [{ ...rankingResponse.rankings[0], rank: 2 }] },
    { ...rankingResponse, rankings: [{ ...rankingResponse.rankings[0], score: null }] },
    {
      ...rankingResponse,
      rankings: [
        {
          ...rankingResponse.rankings[0],
          rankingChange: { status: "up", positions: 0 },
        },
      ],
    },
    {
      ...rankingResponse,
      rankings: [
        {
          ...rankingResponse.rankings[0],
          repositoryUrl: "https://example.com/not-github",
        },
      ],
    },
  ])("fails closed for malformed Ranking DTOs", async (payload) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(payload)));

    await expect(
      fetchDashboardRankings({ category: "agent", snapshot: "latest" }),
    ).rejects.toBeInstanceOf(DashboardApiClientError);
  });

  it("does not expose API error bodies", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            code: "RAW_SQL_ERROR",
            error: "password=database-secret select * from private",
          },
          503,
        ),
      ),
    );

    const error = await fetchDashboardRankings({
      category: "agent",
      snapshot: "latest",
    }).catch((caught) => caught);

    expect(error).toBeInstanceOf(DashboardApiClientError);
    expect(JSON.stringify(error)).not.toContain("database-secret");
    expect(JSON.stringify(error)).not.toContain("select *");
  });

  it("contains no write endpoint, legacy endpoint, or write method", () => {
    const source = readFileSync(
      new URL("./dashboard-api-client.ts", import.meta.url),
      "utf8",
    );

    expect(source).not.toContain("github-trending");
    expect(source).not.toContain("github-refresh");
    expect(source).not.toMatch(/method:\s*["'](?:POST|PUT|PATCH|DELETE)["']/);
    expect(source).not.toContain("/api/internal/");
  });
});
