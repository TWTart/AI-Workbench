import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";

export type CronAuthErrorCode = "CRON_UNAUTHORIZED" | "CRON_AUTH_UNAVAILABLE";

export type CronAuthErrorResponse = {
  error: string;
  code: CronAuthErrorCode;
};

export type CronAuthorization =
  | { ok: true }
  | { ok: false; response: NextResponse<CronAuthErrorResponse> };

function errorResponse(code: CronAuthErrorCode, error: string, status: number) {
  return NextResponse.json<CronAuthErrorResponse>(
    { code, error },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

function matchesSecret(actual: string, expected: string) {
  const actualDigest = createHash("sha256").update(actual).digest();
  const expectedDigest = createHash("sha256").update(expected).digest();

  return timingSafeEqual(actualDigest, expectedDigest);
}

/** Authorizes internal Cron requests using only the server-side CRON_SECRET. */
export function authorizeCronRequest(request: Pick<Request, "headers">): CronAuthorization {
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret) {
    return {
      ok: false,
      response: errorResponse(
        "CRON_AUTH_UNAVAILABLE",
        "Cron authentication is unavailable.",
        503,
      ),
    };
  }

  const authorization = request.headers.get("authorization") ?? "";

  if (!matchesSecret(authorization, `Bearer ${cronSecret}`)) {
    return {
      ok: false,
      response: errorResponse("CRON_UNAUTHORIZED", "Cron authorization failed.", 401),
    };
  }

  return { ok: true };
}
