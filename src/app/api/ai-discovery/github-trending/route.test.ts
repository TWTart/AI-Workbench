import "server-only";

import { AuthInvalidJwtError } from "@supabase/supabase-js";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "@/app/api/ai-discovery/github-trending/route";
import {
  readGitHubDiscoveryRanking,
  refreshGitHubDiscoveryRanking,
} from "@/features/ai-discovery-center/services/github-discovery-service";
import type { AiDiscoveryRankingData } from "@/features/ai-discovery-center/types/github-project";
import { createSupabaseServerClient } from "@/lib/supabase/server";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("@/features/ai-discovery-center/services/github-discovery-service", () => ({
  readGitHubDiscoveryRanking: vi.fn(),
  refreshGitHubDiscoveryRanking: vi.fn(),
}));

const ownerUserId = "11111111-1111-4111-8111-111111111111";
const nonOwnerUserId = "22222222-2222-4222-8222-222222222222";
const ranking: AiDiscoveryRankingData = {
  label: "AI Discovery Ranking",
  snapshotDate: "2026-08-09",
  projects: [],
};
const privilegedHeaderCases: Array<[string, HeadersInit]> = [
  ["random Authorization", { authorization: "random-authorization-value" }],
  ["service-role bearer token", { authorization: "Bearer service-role-value" }],
  ["service-role header", { "x-service-role-key": "service-role-value" }],
];

function mockClaims(result: unknown) {
  vi.mocked(createSupabaseServerClient).mockResolvedValue({
    auth: { getClaims: vi.fn().mockResolvedValue(result) },
  } as never);
}

function request(path = "", headers?: HeadersInit) {
  return new NextRequest(`https://workbench.example/api/ai-discovery/github-trending${path}`, {
    headers,
  });
}

function callBrowserRoute(input = request()) {
  const route = GET as unknown as (request: NextRequest) => ReturnType<typeof GET>;
  return route(input);
}

describe("GET /api/ai-discovery/github-trending", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("OWNER_USER_ID", ownerUserId);
    vi.mocked(readGitHubDiscoveryRanking).mockResolvedValue(ranking);
  });

  it("returns 401 without an authenticated session", async () => {
    mockClaims({ data: null, error: null });

    const response = await callBrowserRoute();

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      code: "UNAUTHENTICATED",
      error: "Authentication required.",
    });
    expect(readGitHubDiscoveryRanking).not.toHaveBeenCalled();
    expect(refreshGitHubDiscoveryRanking).not.toHaveBeenCalled();
  });

  it("returns 401 for an invalid or expired session", async () => {
    mockClaims({ data: null, error: new AuthInvalidJwtError("Invalid JWT") });

    const response = await callBrowserRoute();

    expect(response.status).toBe(401);
    expect(readGitHubDiscoveryRanking).not.toHaveBeenCalled();
    expect(refreshGitHubDiscoveryRanking).not.toHaveBeenCalled();
  });

  it("returns 403 for an authenticated non-owner", async () => {
    mockClaims({ data: { claims: { sub: nonOwnerUserId } }, error: null });

    const response = await callBrowserRoute();

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      code: "FORBIDDEN",
      error: "Owner access required.",
    });
    expect(readGitHubDiscoveryRanking).not.toHaveBeenCalled();
    expect(refreshGitHubDiscoveryRanking).not.toHaveBeenCalled();
  });

  it("allows the owner to read the existing response contract", async () => {
    mockClaims({ data: { claims: { sub: ownerUserId } }, error: null });

    const response = await callBrowserRoute();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ data: ranking });
    expect(readGitHubDiscoveryRanking).toHaveBeenCalledOnce();
    expect(refreshGitHubDiscoveryRanking).not.toHaveBeenCalled();
  });

  it("keeps owner requests read-only despite write parameters and a Cron header", async () => {
    mockClaims({ data: { claims: { sub: ownerUserId } }, error: null });

    const response = await callBrowserRoute(
      request("?refresh=true&write=1", {
        authorization: "Bearer correct-cron-secret",
        "x-service-role-key": "service-role-value",
      }),
    );

    expect(response.status).toBe(200);
    expect(readGitHubDiscoveryRanking).toHaveBeenCalledOnce();
    expect(refreshGitHubDiscoveryRanking).not.toHaveBeenCalled();
  });

  it.each(privilegedHeaderCases)("does not grant browser access from %s", async (_label, headers) => {
    mockClaims({ data: null, error: null });

    const response = await callBrowserRoute(request("", headers));

    expect(response.status).toBe(401);
    expect(readGitHubDiscoveryRanking).not.toHaveBeenCalled();
    expect(refreshGitHubDiscoveryRanking).not.toHaveBeenCalled();
  });
});
