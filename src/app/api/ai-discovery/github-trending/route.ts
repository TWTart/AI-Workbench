import { timingSafeEqual } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import {
  readGitHubDiscoveryRanking,
  refreshGitHubDiscoveryRanking,
} from "@/features/ai-discovery-center/services/github-discovery-service";
import type { AiDiscoveryApiResponse } from "@/features/ai-discovery-center/types/github-project";

export const dynamic = "force-dynamic";

function isCronRequestAuthorized(authorization: string, cronSecret: string) {
  const expected = Buffer.from(`Bearer ${cronSecret}`);
  const actual = Buffer.from(authorization);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function jsonResponse(body: AiDiscoveryApiResponse, status = 200) {
  return NextResponse.json<AiDiscoveryApiResponse>(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET(request: NextRequest) {
  const authorization = request.headers.get("authorization");

  try {
    if (authorization) {
      const cronSecret = process.env.CRON_SECRET;

      if (!cronSecret || !isCronRequestAuthorized(authorization, cronSecret)) {
        return jsonResponse({ error: "定时任务鉴权失败。" }, 401);
      }

      const data = await refreshGitHubDiscoveryRanking();
      return jsonResponse({ data });
    }

    const data = await readGitHubDiscoveryRanking();
    return jsonResponse({ data });
  } catch (error) {
    console.error("AI Discovery Ranking request failed.", error);
    return jsonResponse({ error: "AI 项目发现服务暂时不可用，请稍后重试。" }, 502);
  }
}
