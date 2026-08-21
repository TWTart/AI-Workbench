import { type NextRequest, NextResponse } from "next/server";

import { runGithubAiPersonalDailyRefresh } from "@/features/ai-intelligence-center/services/github-personal-daily-refresh-service";
import { authorizeCronRequest } from "@/lib/auth/cron";

export const dynamic = "force-dynamic";

function jsonResponse(body: unknown, status = 200) {
  return NextResponse.json(body, {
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
    const scheduledFor = `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`;
    const data = await runGithubAiPersonalDailyRefresh(scheduledFor);
    return jsonResponse({ data });
  } catch {
    return jsonResponse(
      {
        code: "AI_DISCOVERY_DAILY_REFRESH_FAILED",
        error: "AI 项目排行榜每日刷新暂时不可用。",
      },
      502,
    );
  }
}
