import "server-only";

import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "@/app/api/ai-discovery/dashboard/rankings/route";
import { AiDiscoveryDashboardError } from "@/features/ai-intelligence-center/dashboard/ai-discovery-dashboard-contract";
import { readAiDiscoveryDashboardRankings } from "@/features/ai-intelligence-center/dashboard/ai-discovery-dashboard-service";
import { authorizeOwnerApi } from "@/lib/auth/api";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/api", () => ({ authorizeOwnerApi: vi.fn() }));
vi.mock(
  "@/features/ai-intelligence-center/dashboard/ai-discovery-dashboard-service",
  () => ({ readAiDiscoveryDashboardRankings: vi.fn() }),
);

const ownerId = "11111111-1111-4111-8111-111111111111";
const response = {
  contractVersion: "ai-discovery-dashboard-v1",
  snapshot: { date: "2026-08-13", selection: "latest" },
  category: { id: "agent", label: "AI Agent" },
  rankings: [],
} as const;

function request(query = "", headers?: HeadersInit) {
  return new NextRequest(
    `https://workbench.example/api/ai-discovery/dashboard/rankings${query}`,
    { headers },
  );
}

describe("GET /api/ai-discovery/dashboard/rankings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(authorizeOwnerApi).mockResolvedValue({
      ok: true,
      owner: { status: "owner", userId: ownerId },
    });
    vi.mocked(readAiDiscoveryDashboardRankings).mockResolvedValue(response);
  });

  it("authorizes before reading Dashboard data", async () => {
    vi.mocked(authorizeOwnerApi).mockResolvedValue({
      ok: false,
      response: NextResponse.json(
        { code: "UNAUTHENTICATED", error: "Authentication required." },
        { status: 401 },
      ),
    });

    const result = await GET(request("?category=agent"));

    expect(result.status).toBe(401);
    expect(readAiDiscoveryDashboardRankings).not.toHaveBeenCalled();
  });

  it("returns a private no-store Owner-only ranking DTO", async () => {
    const result = await GET(request("?category=agent"));

    expect(result.status).toBe(200);
    expect(result.headers.get("cache-control")).toBe("private, no-store");
    expect(await result.json()).toEqual(response);
    expect(readAiDiscoveryDashboardRankings).toHaveBeenCalledWith(
      ownerId,
      expect.any(URLSearchParams),
    );
  });

  it("does not treat privileged browser headers as a write or auth path", async () => {
    const result = await GET(
      request("?category=agent&snapshot=latest", {
        authorization: "Bearer service-role-secret",
        "x-service-role-key": "service-role-secret",
      }),
    );

    expect(result.status).toBe(200);
    expect(authorizeOwnerApi).toHaveBeenCalledOnce();
    expect(readAiDiscoveryDashboardRankings).toHaveBeenCalledOnce();
  });

  it("maps stable validation and read errors without leaking details", async () => {
    vi.mocked(readAiDiscoveryDashboardRankings).mockRejectedValue(
      new AiDiscoveryDashboardError(
        "AI_DISCOVERY_DASHBOARD_INVALID_REQUEST",
      ),
    );

    const invalid = await GET(request("?category=unknown"));

    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toEqual({
      code: "AI_DISCOVERY_DASHBOARD_INVALID_REQUEST",
      error: "AI Discovery Dashboard request is invalid.",
    });

    vi.mocked(readAiDiscoveryDashboardRankings).mockRejectedValue(
      new Error("sql password=database-secret"),
    );
    const unavailable = await GET(request("?category=agent"));
    const body = await unavailable.json();

    expect(unavailable.status).toBe(503);
    expect(body).toEqual({
      code: "AI_DISCOVERY_DASHBOARD_DATA_UNAVAILABLE",
      error: "AI Discovery Dashboard data is unavailable.",
    });
    expect(JSON.stringify(body)).not.toContain("database-secret");
  });
});
