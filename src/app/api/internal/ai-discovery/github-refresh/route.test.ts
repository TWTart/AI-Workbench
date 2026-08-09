import "server-only";

import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "@/app/api/internal/ai-discovery/github-refresh/route";
import { refreshGitHubDiscoveryRanking } from "@/features/ai-discovery-center/services/github-discovery-service";
import type { AiDiscoveryRankingData } from "@/features/ai-discovery-center/types/github-project";

vi.mock("server-only", () => ({}));
vi.mock("@/features/ai-discovery-center/services/github-discovery-service", () => ({
  refreshGitHubDiscoveryRanking: vi.fn(),
}));

const cronSecret = "correct-cron-secret";
const ranking: AiDiscoveryRankingData = {
  label: "AI Discovery Ranking",
  snapshotDate: "2026-08-09",
  projects: [],
};

function request(headers?: HeadersInit) {
  return new NextRequest(
    "https://workbench.example/api/internal/ai-discovery/github-refresh",
    { headers },
  );
}

describe("GET /api/internal/ai-discovery/github-refresh", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("CRON_SECRET", cronSecret);
    vi.mocked(refreshGitHubDiscoveryRanking).mockResolvedValue(ranking);
  });

  it.each([
    ["missing Authorization", undefined],
    ["wrong Cron secret", { authorization: "Bearer wrong-cron-secret" }],
    ["random Authorization", { authorization: "random-authorization-value" }],
    ["owner bearer token", { authorization: "Bearer owner-session-token" }],
    ["service-role bearer token", { authorization: "Bearer service-role-value" }],
    ["owner cookie only", { cookie: "sb-project-auth-token=owner-session-token" }],
    ["service-role header only", { "x-service-role-key": "service-role-value" }],
  ] as const)("returns 401 for %s", async (_label, headers) => {
    const response = await GET(request(headers));
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body).toEqual({
      code: "CRON_UNAUTHORIZED",
      error: "Cron authorization failed.",
    });
    expect(JSON.stringify(body)).not.toContain(cronSecret);
    expect(refreshGitHubDiscoveryRanking).not.toHaveBeenCalled();
  });

  it("allows the exact Cron secret to execute the legacy refresh", async () => {
    const response = await GET(
      request({
        authorization: `Bearer ${cronSecret}`,
        cookie: "sb-project-auth-token=unrelated-session",
        "x-service-role-key": "untrusted-browser-value",
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ data: ranking });
    expect(refreshGitHubDiscoveryRanking).toHaveBeenCalledOnce();
  });

  it("fails closed when the server-side Cron secret is unavailable", async () => {
    vi.stubEnv("CRON_SECRET", "");

    const response = await GET(request({ authorization: `Bearer ${cronSecret}` }));

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      code: "CRON_AUTH_UNAVAILABLE",
      error: "Cron authentication is unavailable.",
    });
    expect(refreshGitHubDiscoveryRanking).not.toHaveBeenCalled();
  });
});
