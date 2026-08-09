import "server-only";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { authorizeCronRequest } from "@/lib/auth/cron";

vi.mock("server-only", () => ({}));

const cronSecret = "correct-cron-secret";

function createRequest(authorization?: string) {
  return new Request("https://workbench.example/api/internal/refresh", {
    headers: authorization ? { authorization } : undefined,
  });
}

async function readRejected(result: ReturnType<typeof authorizeCronRequest>) {
  expect(result.ok).toBe(false);

  if (result.ok) {
    throw new Error("Expected Cron authorization to be rejected.");
  }

  return {
    body: await result.response.json(),
    cacheControl: result.response.headers.get("cache-control"),
    status: result.response.status,
  };
}

describe("authorizeCronRequest", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", cronSecret);
  });

  it("allows the exact Bearer Cron secret", () => {
    expect(authorizeCronRequest(createRequest(`Bearer ${cronSecret}`))).toEqual({ ok: true });
  });

  it.each([
    undefined,
    "random-authorization-value",
    "Bearer wrong-cron-secret",
    "Basic correct-cron-secret",
    "Bearer service-role-value",
  ])("returns 401 for an invalid Authorization header: %s", async (authorization) => {
    const rejection = await readRejected(authorizeCronRequest(createRequest(authorization)));

    expect(rejection).toEqual({
      body: { code: "CRON_UNAUTHORIZED", error: "Cron authorization failed." },
      cacheControl: "no-store",
      status: 401,
    });
    expect(JSON.stringify(rejection.body)).not.toContain(cronSecret);
  });

  it("fails closed with a stable 503 response when CRON_SECRET is missing", async () => {
    vi.stubEnv("CRON_SECRET", "");

    const rejection = await readRejected(
      authorizeCronRequest(createRequest(`Bearer ${cronSecret}`)),
    );

    expect(rejection).toEqual({
      body: {
        code: "CRON_AUTH_UNAVAILABLE",
        error: "Cron authentication is unavailable.",
      },
      cacheControl: "no-store",
      status: 503,
    });
    expect(JSON.stringify(rejection.body)).not.toContain(cronSecret);
  });
});
