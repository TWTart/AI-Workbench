import "server-only";

import { createServerClient } from "@supabase/ssr";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { config, proxy } from "@/proxy";

vi.mock("server-only", () => ({}));
vi.mock("@supabase/ssr", () => ({ createServerClient: vi.fn() }));

function doesProxyMatch(url: string) {
  return unstable_doesMiddlewareMatch({ config, nextConfig: {}, url });
}

describe("proxy matcher", () => {
  it.each([
    "/",
    "/hospital-registration",
    "/hospital-registration/hospital-id",
    "/finance-center",
    "/ai-discovery",
    "/future-center",
  ])("refreshes session state for page routes: %s", (url) => {
    expect(doesProxyMatch(url)).toBe(true);
  });

  it.each([
    "/login",
    "/forgot-password",
    "/auth/callback",
    "/auth/callback?type=recovery&token_hash=placeholder",
    "/reset-password",
  ])("keeps public authentication pages in the refresh flow: %s", (url) => {
    expect(doesProxyMatch(url)).toBe(true);
  });

  it.each([
    "/api/finance/exchange-rate",
    "/api/ai-discovery/github-trending",
    "/api/internal/ai-intelligence/github-refresh",
  ])("does not intercept API or Cron routes: %s", (url) => {
    expect(doesProxyMatch(url)).toBe(false);
  });

  it.each([
    "/_next/static/chunks/app.js",
    "/_next/image?url=%2Flogo.png&w=64&q=75",
    "/_next/data/build-id/page.json",
    "/favicon.ico",
    "/robots.txt",
    "/sitemap.xml",
    "/logo.svg",
    "/images/cover.webp",
    "/fonts/workbench.woff2",
  ])("does not intercept static or Next.js internal assets: %s", (url) => {
    expect(doesProxyMatch(url)).toBe(false);
  });
});

describe("public authentication routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "publishable-key");
    vi.mocked(createServerClient).mockReturnValue({
      auth: { getClaims: vi.fn().mockResolvedValue({ data: null, error: null }) },
    } as never);
  });

  it.each(["/login", "/forgot-password", "/auth/callback", "/reset-password"])(
    "never redirects a signed-out request for %s",
    async (pathname) => {
      const response = await proxy(new NextRequest(`https://workbench.example${pathname}`));

      expect(response.status).toBe(200);
      expect(response.headers.get("location")).toBeNull();
    },
  );
});
