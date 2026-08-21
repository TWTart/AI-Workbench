import { describe, expect, it, vi } from "vitest";

import {
  GITHUB_AI_SEARCH_PROFILE_CLASSIFIER_COMPATIBILITY_V1_VERSION,
  GithubSearchProfileClassifierCompatibilityError,
  mapV3ProfilesToClassifierV1Signals,
} from "@/features/ai-intelligence-center/ingestion/github-search-profile-classifier-compatibility";

vi.mock("server-only", () => ({}));

describe("GitHub search profile classifier compatibility", () => {
  it("maps primary and supplemental v3 discovery profiles to one v1 signal", () => {
    expect(
      mapV3ProfilesToClassifierV1Signals([
        "agentic-ai-supplement-v3",
        "agent-primary-v3",
      ]),
    ).toEqual(["agent"]);
  });

  it("keeps deterministic classifier-v1 signal order", () => {
    const first = mapV3ProfilesToClassifierV1Signals([
      "ai-tools-primary-v3",
      "llm-primary-v3",
      "image-generation-primary-v3",
    ]);
    const second = mapV3ProfilesToClassifierV1Signals([
      "image-generation-primary-v3",
      "ai-tools-primary-v3",
      "llm-primary-v3",
    ]);

    expect(first).toEqual(["ai-llm", "image-generation", "ai-tools"]);
    expect(second).toEqual(first);
    expect(Object.isFrozen(first)).toBe(true);
    expect(
      GITHUB_AI_SEARCH_PROFILE_CLASSIFIER_COMPATIBILITY_V1_VERSION,
    ).toBe("github-ai-search-profile-classifier-compatibility-v1");
  });

  it.each([
    { profileIds: [] },
    { profileIds: ["agent-primary-v3", "agent-primary-v3"] },
    { profileIds: ["unknown-profile"] },
  ])(
    "fails closed for invalid or untrusted profile input",
    ({ profileIds }) => {
      expect(() => mapV3ProfilesToClassifierV1Signals(profileIds)).toThrowError(
        GithubSearchProfileClassifierCompatibilityError,
      );
    },
  );

  it("does not expose an unknown profile in serialized errors", () => {
    const unknown = "github_pat_sensitive_profile";

    try {
      mapV3ProfilesToClassifierV1Signals([unknown]);
    } catch (error) {
      expect(JSON.stringify(error)).not.toContain(unknown);
      expect((error as Error).message).not.toContain(unknown);
      return;
    }

    throw new Error("Expected untrusted profile input to fail.");
  });
});
