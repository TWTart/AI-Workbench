import { type NextRequest, NextResponse } from "next/server";

import { refreshGitHubDiscoveryRanking } from "@/features/ai-discovery-center/services/github-discovery-service";
import type { AiDiscoveryApiResponse } from "@/features/ai-discovery-center/types/github-project";
import { authorizeCronRequest } from "@/lib/auth/cron";

export const dynamic = "force-dynamic";

function jsonResponse(body: AiDiscoveryApiResponse, status = 200) {
  return NextResponse.json<AiDiscoveryApiResponse>(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET(request: NextRequest) {
  const authorization = authorizeCronRequest(request);

  if (!authorization.ok) {
    return authorization.response;
  }

  try {
    const data = await refreshGitHubDiscoveryRanking();
    return jsonResponse({ data });
  } catch {
    console.error("AI Discovery Ranking refresh failed.");
    return jsonResponse({ error: "AI 项目发现刷新服务暂时不可用，请稍后重试。" }, 502);
  }
}
