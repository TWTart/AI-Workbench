import "server-only";

import {
  AuthInvalidJwtError,
  AuthRetryableFetchError,
  type SupabaseClient,
} from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authorizeOwnerApi } from "@/lib/auth/api";
import type { Database } from "@/lib/supabase/database.types";

vi.mock("server-only", () => ({}));

const ownerUserId = "11111111-1111-4111-8111-111111111111";
const nonOwnerUserId = "22222222-2222-4222-8222-222222222222";

function createAuthClient(result: unknown) {
  return {
    auth: {
      getClaims: vi.fn().mockResolvedValue(result),
    },
  } as unknown as SupabaseClient<Database>;
}

async function readRejected(result: Awaited<ReturnType<typeof authorizeOwnerApi>>) {
  expect(result.ok).toBe(false);

  if (result.ok) {
    throw new Error("Expected API authorization to be rejected.");
  }

  return {
    body: await result.response.json(),
    cacheControl: result.response.headers.get("cache-control"),
    status: result.response.status,
  };
}

describe("authorizeOwnerApi", () => {
  beforeEach(() => {
    vi.stubEnv("OWNER_USER_ID", ownerUserId);
  });

  it("returns a stable 401 response when no session is present", async () => {
    const result = await authorizeOwnerApi(createAuthClient({ data: null, error: null }));

    await expect(readRejected(result)).resolves.toEqual({
      body: { code: "UNAUTHENTICATED", error: "Authentication required." },
      cacheControl: "no-store",
      status: 401,
    });
  });

  it("returns 401 for an invalid or forged JWT", async () => {
    const result = await authorizeOwnerApi(
      createAuthClient({ data: null, error: new AuthInvalidJwtError("Invalid JWT") }),
    );

    expect((await readRejected(result)).status).toBe(401);
  });

  it("returns a stable 403 response for an authenticated non-owner", async () => {
    const result = await authorizeOwnerApi(
      createAuthClient({ data: { claims: { sub: nonOwnerUserId } }, error: null }),
    );

    await expect(readRejected(result)).resolves.toEqual({
      body: { code: "FORBIDDEN", error: "Owner access required." },
      cacheControl: "no-store",
      status: 403,
    });
  });

  it("allows the configured owner", async () => {
    const result = await authorizeOwnerApi(
      createAuthClient({ data: { claims: { sub: ownerUserId } }, error: null }),
    );

    expect(result).toEqual({
      ok: true,
      owner: { status: "owner", userId: ownerUserId },
    });
  });

  it("does not elevate a non-owner when a service-role value exists", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role-value");

    const result = await authorizeOwnerApi(
      createAuthClient({ data: { claims: { sub: nonOwnerUserId } }, error: null }),
    );

    expect((await readRejected(result)).status).toBe(403);
  });

  it("returns 503 instead of misreporting a retryable auth failure as signed out", async () => {
    const result = await authorizeOwnerApi(
      createAuthClient({
        data: null,
        error: new AuthRetryableFetchError("Service unavailable", 503),
      }),
    );

    await expect(readRejected(result)).resolves.toEqual({
      body: { code: "AUTH_UNAVAILABLE", error: "Authentication service unavailable." },
      cacheControl: "no-store",
      status: 503,
    });
  });

  it("fails closed without exposing an invalid owner configuration", async () => {
    vi.stubEnv("OWNER_USER_ID", "");

    const result = await authorizeOwnerApi(
      createAuthClient({ data: { claims: { sub: ownerUserId } }, error: null }),
    );
    const rejection = await readRejected(result);

    expect(rejection.status).toBe(503);
    expect(JSON.stringify(rejection.body)).not.toContain(ownerUserId);
    expect(JSON.stringify(rejection.body)).not.toContain("OWNER_USER_ID");
  });
});
