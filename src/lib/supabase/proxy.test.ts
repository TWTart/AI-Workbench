import "server-only";

import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { refreshSupabaseSession } from "@/lib/supabase/proxy";

vi.mock("server-only", () => ({}));
vi.mock("@supabase/ssr", () => ({ createServerClient: vi.fn() }));

const sessionCookieName = "sb-project-auth-token";

type CookieToSet = {
  name: string;
  value: string;
  options: CookieOptions;
};

function mockClaims(options: { cookies?: CookieToSet[]; error?: unknown } = {}) {
  vi.mocked(createServerClient).mockImplementation((_, __, clientOptions) => {
    return {
      auth: {
        getClaims: vi.fn(async () => {
          if (options.cookies) {
            const setAll = "setAll" in clientOptions.cookies
              ? clientOptions.cookies.setAll
              : undefined;

            if (!setAll) {
              throw new Error("Expected the Proxy client to configure setAll().");
            }

            await setAll(options.cookies, {
              "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0",
              Expires: "0",
              Pragma: "no-cache",
            });
          }

          if (options.error instanceof Error) {
            throw options.error;
          }

          return { data: null, error: options.error ?? null };
        }),
      },
    } as never;
  });
}

function pageRequest(pathname: string, cookie?: string) {
  return new NextRequest(`https://workbench.example${pathname}`, {
    headers: cookie ? { cookie } : undefined,
  });
}

describe("refreshSupabaseSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "publishable-key");
  });

  it("writes refreshed cookies to both the request and response", async () => {
    mockClaims({
      cookies: [
        {
          name: sessionCookieName,
          value: "refreshed-session",
          options: { httpOnly: true, path: "/", sameSite: "lax", secure: true },
        },
      ],
    });
    const request = pageRequest("/finance-center", `${sessionCookieName}=expired-session`);

    const response = await refreshSupabaseSession(request);

    expect(request.cookies.get(sessionCookieName)?.value).toBe("refreshed-session");
    expect(response.cookies.get(sessionCookieName)?.value).toBe("refreshed-session");
    expect(response.headers.get("cache-control")).toBe(
      "private, no-cache, no-store, must-revalidate, max-age=0",
    );
    expect(response.headers.get("expires")).toBe("0");
    expect(response.headers.get("pragma")).toBe("no-cache");
    expect(response.headers.get("location")).toBeNull();
  });

  it("supports a new tab request carrying an existing refreshable session", async () => {
    mockClaims({
      cookies: [{ name: sessionCookieName, value: "new-tab-session", options: { path: "/" } }],
    });

    const response = await refreshSupabaseSession(
      pageRequest("/", `${sessionCookieName}=existing-session`),
    );

    expect(response.cookies.get(sessionCookieName)?.value).toBe("new-tab-session");
    expect(response.headers.get("location")).toBeNull();
  });

  it("clears an expired session when Supabase rejects its refresh token", async () => {
    mockClaims({
      cookies: [
        {
          name: sessionCookieName,
          value: "",
          options: { maxAge: 0, path: "/" },
        },
      ],
      error: { name: "AuthInvalidJwtError" },
    });

    const response = await refreshSupabaseSession(
      pageRequest("/hospital-registration", `${sessionCookieName}=expired-session`),
    );
    const clearedCookie = response.cookies.get(sessionCookieName);

    expect(clearedCookie?.value).toBe("");
    expect(clearedCookie?.maxAge).toBe(0);
    expect(response.headers.get("location")).toBeNull();
  });

  it("does not restore a session after logout cookies are absent", async () => {
    mockClaims();

    const response = await refreshSupabaseSession(pageRequest("/login"));

    expect(response.cookies.getAll()).toEqual([]);
    expect(response.headers.get("location")).toBeNull();
  });

  it("continues without redirecting when Supabase is temporarily unavailable", async () => {
    mockClaims({ error: new Error("Supabase unavailable") });

    const response = await refreshSupabaseSession(
      pageRequest("/ai-discovery", `${sessionCookieName}=stale-session`),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });

  it("fails closed without redirecting when Supabase configuration is missing", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");

    const response = await refreshSupabaseSession(pageRequest("/reset-password"));

    expect(createServerClient).not.toHaveBeenCalled();
    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });
});
