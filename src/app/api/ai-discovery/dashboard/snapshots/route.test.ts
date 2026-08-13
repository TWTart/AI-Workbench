import "server-only";

import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "@/app/api/ai-discovery/dashboard/snapshots/route";
import { AiDiscoveryDashboardError } from "@/features/ai-intelligence-center/dashboard/ai-discovery-dashboard-contract";
import { readAiDiscoveryDashboardSnapshots } from "@/features/ai-intelligence-center/dashboard/ai-discovery-dashboard-service";
import { authorizeOwnerApi } from "@/lib/auth/api";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/api", () => ({ authorizeOwnerApi: vi.fn() }));
vi.mock(
  "@/features/ai-intelligence-center/dashboard/ai-discovery-dashboard-service",
  () => ({ readAiDiscoveryDashboardSnapshots: vi.fn() }),
);

const ownerId = "11111111-1111-4111-8111-111111111111";
const response = {
  contractVersion: "ai-discovery-dashboard-v1",
  snapshots: [
    {
      snapshotDate: "2026-08-13",
      categoryAvailability: ["agent"],
    },
  ],
  nextBefore: null,
} as const;

function request(query = "") {
  return new NextRequest(
    `https://workbench.example/api/ai-discovery/dashboard/snapshots${query}`,
  );
}

describe("GET /api/ai-discovery/dashboard/snapshots", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(authorizeOwnerApi).mockResolvedValue({
      ok: true,
      owner: { status: "owner", userId: ownerId },
    });
    vi.mocked(readAiDiscoveryDashboardSnapshots).mockResolvedValue(response);
  });

  it("rejects unauthenticated requests before querying history", async () => {
    vi.mocked(authorizeOwnerApi).mockResolvedValue({
      ok: false,
      response: NextResponse.json(
        { code: "UNAUTHENTICATED", error: "Authentication required." },
        { status: 401 },
      ),
    });

    const result = await GET(request());

    expect(result.status).toBe(401);
    expect(readAiDiscoveryDashboardSnapshots).not.toHaveBeenCalled();
  });

  it("returns bounded historical Snapshot metadata only", async () => {
    const result = await GET(request("?limit=30&before=2026-08-14"));

    expect(result.status).toBe(200);
    expect(result.headers.get("cache-control")).toBe("private, no-store");
    expect(await result.json()).toEqual(response);
    expect(readAiDiscoveryDashboardSnapshots).toHaveBeenCalledWith(
      ownerId,
      expect.any(URLSearchParams),
    );
    expect(JSON.stringify(response)).not.toContain("manifest_payload");
    expect(JSON.stringify(response)).not.toContain("snapshot_payload");
  });

  it("returns stable invalid-request errors", async () => {
    vi.mocked(readAiDiscoveryDashboardSnapshots).mockRejectedValue(
      new AiDiscoveryDashboardError(
        "AI_DISCOVERY_DASHBOARD_INVALID_REQUEST",
      ),
    );

    const result = await GET(request("?limit=1000"));

    expect(result.status).toBe(400);
    expect(await result.json()).toEqual({
      code: "AI_DISCOVERY_DASHBOARD_INVALID_REQUEST",
      error: "AI Discovery Dashboard request is invalid.",
    });
  });
});
