import "server-only";

import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "@/app/api/internal/ai-discovery/github-refresh/route";
import { runGithubAiPersonalDailyRefresh } from "@/features/ai-intelligence-center/services/github-personal-daily-refresh-service";

vi.mock("server-only", () => ({}));
vi.mock("@/features/ai-intelligence-center/services/github-personal-daily-refresh-service", () => ({
  runGithubAiPersonalDailyRefresh: vi.fn(),
}));

const cronSecret = "correct-cron-secret";
const refreshResult = {
  refreshVersion: "github-ai-personal-daily-refresh-v1" as const,
  disposition: "executed" as const,
  scheduledFor: "2026-08-21T00:00:00.000Z",
  claimId: "11111111-1111-4111-8111-111111111111",
  executionId: "11111111-1111-4111-8111-111111111111",
  ingestionRunId: "22222222-2222-4222-8222-222222222222",
  coverageStatus: "complete" as const,
  lifecycleStatus: "published" as const,
  snapshotId: "33333333-3333-4333-8333-333333333333",
  snapshotDigest: "a".repeat(64),
  manifestId: "44444444-4444-4444-8444-444444444444",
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
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-21T03:00:00.000Z"));
    vi.stubEnv("CRON_SECRET", cronSecret);
    vi.mocked(runGithubAiPersonalDailyRefresh).mockResolvedValue(refreshResult);
  });

  afterEach(() => {
    vi.useRealTimers();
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
    expect(runGithubAiPersonalDailyRefresh).not.toHaveBeenCalled();
  });

  it("allows the exact Cron secret to execute the personal daily refresh", async () => {
    const response = await GET(
      request({
        authorization: `Bearer ${cronSecret}`,
        cookie: "sb-project-auth-token=unrelated-session",
        "x-service-role-key": "untrusted-browser-value",
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ data: refreshResult });
    expect(runGithubAiPersonalDailyRefresh).toHaveBeenCalledWith(
      "2026-08-21T00:00:00.000Z",
    );
  });

  it("fails closed when the server-side Cron secret is unavailable", async () => {
    vi.stubEnv("CRON_SECRET", "");

    const response = await GET(request({ authorization: `Bearer ${cronSecret}` }));

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      code: "CRON_AUTH_UNAVAILABLE",
      error: "Cron authentication is unavailable.",
    });
    expect(runGithubAiPersonalDailyRefresh).not.toHaveBeenCalled();
  });

  it("sanitizes daily refresh failures", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(runGithubAiPersonalDailyRefresh).mockRejectedValueOnce(
      new Error("database password=secret Authorization: token"),
    );

    const response = await GET(
      request({ authorization: `Bearer ${cronSecret}` }),
    );
    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body).toEqual({
      code: "AI_DISCOVERY_DAILY_REFRESH_FAILED",
      error: "AI 项目排行榜每日刷新暂时不可用。",
    });
    expect(JSON.stringify(body)).not.toContain("secret");
    expect(consoleError).toHaveBeenCalledWith(
      "AI Discovery daily refresh failed.",
      { code: "AI_DISCOVERY_DAILY_REFRESH_UNEXPECTED_FAILURE" },
    );
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain("password");
  });
});
