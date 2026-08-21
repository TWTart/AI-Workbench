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

function safeRefreshFailure(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string" &&
    error.code.startsWith("GITHUB_AI_DAILY_REFRESH_")
  ) {
    return {
      code: error.code,
      claimId:
        "claimId" in error && typeof error.claimId === "string"
          ? error.claimId
          : null,
      runId:
        "runId" in error && typeof error.runId === "string"
          ? error.runId
          : null,
      manifestId:
        "manifestId" in error && typeof error.manifestId === "string"
          ? error.manifestId
          : null,
      diagnosticCode:
        "diagnosticCode" in error &&
        typeof error.diagnosticCode === "string" &&
        /^GITHUB_AI_SCHEDULER_[A-Z0-9_]+$/.test(error.diagnosticCode)
          ? error.diagnosticCode
          : null,
      recoveryRequired:
        "recoveryRequired" in error && error.recoveryRequired === true,
    };
  }

  return { code: "AI_DISCOVERY_DAILY_REFRESH_UNEXPECTED_FAILURE" };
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
  } catch (error) {
    console.error(
      "AI Discovery daily refresh failed.",
      safeRefreshFailure(error),
    );

    return jsonResponse(
      {
        code: "AI_DISCOVERY_DAILY_REFRESH_FAILED",
        error: "AI 项目排行榜每日刷新暂时不可用。",
      },
      502,
    );
  }
}
