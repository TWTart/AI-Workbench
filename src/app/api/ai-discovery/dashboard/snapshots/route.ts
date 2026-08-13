import { NextRequest, NextResponse } from "next/server";

import {
  AiDiscoveryDashboardError,
  type AiDiscoveryDashboardErrorResponse,
  type AiDiscoveryDashboardSnapshotHistoryResponse,
} from "@/features/ai-intelligence-center/dashboard/ai-discovery-dashboard-contract";
import { readAiDiscoveryDashboardSnapshots } from "@/features/ai-intelligence-center/dashboard/ai-discovery-dashboard-service";
import { authorizeOwnerApi } from "@/lib/auth/api";

export const dynamic = "force-dynamic";

function jsonResponse(
  body:
    | AiDiscoveryDashboardSnapshotHistoryResponse
    | AiDiscoveryDashboardErrorResponse,
  status = 200,
) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function GET(request: NextRequest) {
  const authorization = await authorizeOwnerApi();

  if (!authorization.ok) {
    return authorization.response;
  }

  try {
    const response = await readAiDiscoveryDashboardSnapshots(
      authorization.owner.userId,
      request.nextUrl.searchParams,
    );
    return jsonResponse(response);
  } catch (error) {
    const safeError =
      error instanceof AiDiscoveryDashboardError
        ? error
        : new AiDiscoveryDashboardError(
            "AI_DISCOVERY_DASHBOARD_DATA_UNAVAILABLE",
          );

    return jsonResponse(
      { code: safeError.code, error: safeError.message },
      safeError.status,
    );
  }
}
