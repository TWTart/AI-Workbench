import "server-only";

import { notFound, redirect } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ProtectedLayout from "@/app/(protected)/layout";
import {
  OwnerAccessError,
  OwnerAuthUnavailableError,
  requireOwner,
} from "@/lib/auth/owner";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));
vi.mock("@/lib/auth/owner", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/owner")>();

  return { ...actual, requireOwner: vi.fn() };
});

const protectedChildren = { type: "private-content" } as unknown as React.ReactNode;

describe("ProtectedLayout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("redirects an anonymous request to the public login route", async () => {
    vi.mocked(requireOwner).mockRejectedValue(new OwnerAccessError("unauthenticated"));

    await expect(ProtectedLayout({ children: protectedChildren })).rejects.toThrow(
      "NEXT_REDIRECT",
    );

    expect(redirect).toHaveBeenCalledOnce();
    expect(redirect).toHaveBeenCalledWith("/login");
    expect(notFound).not.toHaveBeenCalled();
  });

  it("fails an invalid or expired session as unauthenticated", async () => {
    vi.mocked(requireOwner).mockRejectedValue(new OwnerAccessError("unauthenticated"));

    await expect(ProtectedLayout({ children: protectedChildren })).rejects.toThrow(
      "NEXT_REDIRECT",
    );

    expect(redirect).toHaveBeenCalledWith("/login");
  });

  it("does not render protected children for an authenticated non-owner", async () => {
    vi.mocked(requireOwner).mockRejectedValue(new OwnerAccessError("forbidden"));

    await expect(ProtectedLayout({ children: protectedChildren })).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );

    expect(notFound).toHaveBeenCalledOnce();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("renders protected children for the configured owner", async () => {
    vi.mocked(requireOwner).mockResolvedValue({
      status: "owner",
      userId: "11111111-1111-4111-8111-111111111111",
    });

    const layout = await ProtectedLayout({ children: protectedChildren });
    expect(layout.props.children).toBe(protectedChildren);

    expect(requireOwner).toHaveBeenCalledOnce();
    expect(redirect).not.toHaveBeenCalled();
    expect(notFound).not.toHaveBeenCalled();
  });

  it("fails closed when the authentication service is unavailable", async () => {
    const unavailable = new OwnerAuthUnavailableError();
    vi.mocked(requireOwner).mockRejectedValue(unavailable);

    await expect(ProtectedLayout({ children: protectedChildren })).rejects.toBe(unavailable);

    expect(redirect).not.toHaveBeenCalled();
    expect(notFound).not.toHaveBeenCalled();
  });

  it("fails closed for an unexpected authentication error", async () => {
    const unexpected = new Error("Unexpected auth failure");
    vi.mocked(requireOwner).mockRejectedValue(unexpected);

    await expect(ProtectedLayout({ children: protectedChildren })).rejects.toBe(unexpected);

    expect(redirect).not.toHaveBeenCalled();
    expect(notFound).not.toHaveBeenCalled();
  });
});
