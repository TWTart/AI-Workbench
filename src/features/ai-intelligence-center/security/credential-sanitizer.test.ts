import { describe, expect, it, vi } from "vitest";

import { sanitizeFailureText } from "@/features/ai-intelligence-center/security/credential-sanitizer";

vi.mock("server-only", () => ({}));

const fakeJwt =
  "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJmYWtlLXVzZXIifQ.ZmFrZS1zaWduYXR1cmU";

describe("AI Intelligence credential sanitizer", () => {
  it.each([
    ["GITHUB_TOKEN=fake-secret request failed", "fake-secret"],
    ["Authorization: Bearer fake-secret request failed", "fake-secret"],
    ["Upstream returned Bearer fake-bearer-token", "fake-bearer-token"],
    ["GitHub returned github_pat_FAKE_TEST_TOKEN", "github_pat_FAKE_TEST_TOKEN"],
    ["GitHub returned ghp_FAKE_TEST_TOKEN", "ghp_FAKE_TEST_TOKEN"],
    [`JWT ${fakeJwt} was rejected`, fakeJwt],
    ["SUPABASE_SERVICE_ROLE_KEY=fake-secret", "fake-secret"],
    ["CRON_SECRET=fake-secret", "fake-secret"],
    ["password=fake-password connection failed", "fake-password"],
    ["EXTERNAL_API_KEY=fake-api-key", "fake-api-key"],
    [
      "postgres://user:fake-password@host.example/db connection failed",
      "user:fake-password",
    ],
    [
      "postgresql://user:fake-password@host.example/db connection failed",
      "user:fake-password",
    ],
    ["Set-Cookie: session=fake-cookie; Path=/", "fake-cookie"],
    ["Cookie: session=fake-request-cookie", "fake-request-cookie"],
    ["Supabase returned sb_secret_FAKE_TEST_KEY", "sb_secret_FAKE_TEST_KEY"],
  ])("redacts credential-bearing failure text", (input, secret) => {
    const sanitized = sanitizeFailureText(input, 500);

    expect(sanitized).not.toContain(secret);
    expect(sanitized).toContain("[REDACTED]");
  });

  it("preserves ordinary diagnostic context", () => {
    expect(sanitizeFailureText("GitHub request timed out after 30 seconds", 500)).toBe(
      "GitHub request timed out after 30 seconds",
    );
  });

  it("extracts only a safe Error message and never persists its stack", () => {
    const error = new Error("Bearer fake-secret request failed");
    error.stack = "STACK WITH fake-stack-secret";

    const sanitized = sanitizeFailureText(error, 500);

    expect(sanitized).toBe("[REDACTED] request failed");
    expect(sanitized).not.toContain("fake-stack-secret");
  });

  it("does not serialize arbitrary unknown objects", () => {
    expect(
      sanitizeFailureText({ token: "fake-object-secret" }, 500),
    ).toBeNull();
  });

  it("applies the length limit after credential redaction", () => {
    const sanitized = sanitizeFailureText(
      `GITHUB_TOKEN=fake-secret ${"context ".repeat(100)}`,
      500,
    );

    expect(sanitized).not.toContain("fake-secret");
    expect(sanitized?.length).toBeLessThanOrEqual(500);
  });
});
