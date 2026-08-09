import "server-only";

import { AuthInvalidJwtError, AuthRetryableFetchError } from "@supabase/supabase-js";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "@/app/api/finance/exchange-rate/route";
import { getLatestExchangeRate } from "@/features/finance-center/services/exchange-rate-service";
import type { ExchangeRateQuote } from "@/features/finance-center/types/exchange-rate";
import { createSupabaseServerClient } from "@/lib/supabase/server";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("@/features/finance-center/services/exchange-rate-service", () => ({
  getLatestExchangeRate: vi.fn(),
}));

const ownerUserId = "11111111-1111-4111-8111-111111111111";
const nonOwnerUserId = "22222222-2222-4222-8222-222222222222";
const quote: ExchangeRateQuote = {
  baseCurrency: "USD",
  quoteCurrency: "CNY",
  rate: 7.1234,
  source: "Frankfurter / ECB reference rate",
  sourceDate: "2026-08-08",
  fetchedAt: "2026-08-09T00:00:00.000Z",
};
const spoofedHeaderCases: Array<[string, HeadersInit]> = [
  ["random Authorization", { authorization: "random-authorization-value" }],
  ["fake bearer token", { authorization: "Bearer fake-owner-token" }],
  ["service-role bearer token", { authorization: "Bearer service-role-value" }],
  ["service-role header", { "x-service-role-key": "service-role-value" }],
];

function mockClaims(result: unknown) {
  vi.mocked(createSupabaseServerClient).mockResolvedValue({
    auth: { getClaims: vi.fn().mockResolvedValue(result) },
  } as never);
}

function request(path = "?base=USD&quote=CNY", headers?: HeadersInit) {
  return new NextRequest(`https://workbench.example/api/finance/exchange-rate${path}`, {
    headers,
  });
}

describe("GET /api/finance/exchange-rate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("OWNER_USER_ID", ownerUserId);
    vi.mocked(getLatestExchangeRate).mockResolvedValue(quote);
  });

  it("returns 401 without an authenticated session", async () => {
    mockClaims({ data: null, error: null });

    const response = await GET(request());

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      code: "UNAUTHENTICATED",
      error: "Authentication required.",
    });
    expect(getLatestExchangeRate).not.toHaveBeenCalled();
  });

  it("returns 401 for an invalid or expired session", async () => {
    mockClaims({ data: null, error: new AuthInvalidJwtError("Invalid JWT") });

    const response = await GET(request());

    expect(response.status).toBe(401);
    expect(getLatestExchangeRate).not.toHaveBeenCalled();
  });

  it("returns 403 for an authenticated non-owner", async () => {
    mockClaims({ data: { claims: { sub: nonOwnerUserId } }, error: null });

    const response = await GET(request());

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      code: "FORBIDDEN",
      error: "Owner access required.",
    });
    expect(getLatestExchangeRate).not.toHaveBeenCalled();
  });

  it("returns the unchanged exchange-rate response for the owner", async () => {
    mockClaims({ data: { claims: { sub: ownerUserId } }, error: null });

    const response = await GET(request());

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ data: quote });
    expect(getLatestExchangeRate).toHaveBeenCalledOnce();
    expect(getLatestExchangeRate).toHaveBeenCalledWith("USD", "CNY");
  });

  it.each(spoofedHeaderCases)("does not authorize %s", async (_label, headers) => {
    mockClaims({ data: null, error: null });

    const response = await GET(request("?base=USD&quote=CNY", headers));

    expect(response.status).toBe(401);
    expect(getLatestExchangeRate).not.toHaveBeenCalled();
  });

  it("authorizes before validating business parameters", async () => {
    mockClaims({ data: null, error: null });

    const response = await GET(request("?base=INVALID&quote=CNY"));

    expect(response.status).toBe(401);
    expect(getLatestExchangeRate).not.toHaveBeenCalled();
  });

  it("keeps the existing 400 response for invalid owner currency codes", async () => {
    mockClaims({ data: { claims: { sub: ownerUserId } }, error: null });

    const response = await GET(request("?base=INVALID&quote=CNY"));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "货币代码格式不正确。" });
    expect(getLatestExchangeRate).not.toHaveBeenCalled();
  });

  it("fails closed when the authentication service is unavailable", async () => {
    mockClaims({
      data: null,
      error: new AuthRetryableFetchError("Authentication unavailable", 503),
    });

    const response = await GET(request());

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      code: "AUTH_UNAVAILABLE",
      error: "Authentication service unavailable.",
    });
    expect(getLatestExchangeRate).not.toHaveBeenCalled();
  });

  it("returns a stable 502 without exposing upstream or environment details", async () => {
    mockClaims({ data: { claims: { sub: ownerUserId } }, error: null });
    vi.mocked(getLatestExchangeRate).mockRejectedValue(
      new Error(
        "Frankfurter stack: SUPABASE_SERVICE_ROLE_KEY=secret; Authorization=Bearer secret",
      ),
    );

    const response = await GET(request());
    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body).toEqual({ error: "汇率服务暂时不可用，请稍后重试。" });
    expect(JSON.stringify(body)).not.toContain("Frankfurter stack");
    expect(JSON.stringify(body)).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(JSON.stringify(body)).not.toContain("Authorization");
    expect(JSON.stringify(body)).not.toContain("secret");
  });
});
