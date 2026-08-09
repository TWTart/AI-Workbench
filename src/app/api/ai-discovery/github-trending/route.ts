import { NextResponse } from "next/server";

import { readGitHubDiscoveryRanking } from "@/features/ai-discovery-center/services/github-discovery-service";
import type { AiDiscoveryApiResponse } from "@/features/ai-discovery-center/types/github-project";
import { authorizeOwnerApi } from "@/lib/auth/api";

export const dynamic = "force-dynamic";

function jsonResponse(body: AiDiscoveryApiResponse, status = 200) {
  return NextResponse.json<AiDiscoveryApiResponse>(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET() {
  const authorization = await authorizeOwnerApi();

  if (!authorization.ok) {
    return authorization.response;
  }

  try {
    const data = await readGitHubDiscoveryRanking();
    return jsonResponse({ data });
  } catch {
    console.error("AI Discovery Ranking read failed.");
    return jsonResponse({ error: "AI 项目发现服务暂时不可用，请稍后重试。" }, 502);
  }
}
