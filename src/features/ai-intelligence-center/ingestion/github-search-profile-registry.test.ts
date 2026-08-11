import { describe, expect, it, vi } from "vitest";

import {
  ACTIVE_GITHUB_AI_SEARCH_PROFILE_REGISTRY_VERSION,
  GithubSearchProfileRegistryError,
  getGithubSearchProfileRegistry,
  resolveGithubSearchProfileAcquisition,
} from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry";

vi.mock("server-only", () => ({}));

const registryVersion = "github-ai-search-profiles-v1";
const scheduledFor = "2026-08-11T08:30:00.000Z";

describe("GitHub search profile registry", () => {
  it("publishes the append-only v1 acquisition semantics", () => {
    const registry = getGithubSearchProfileRegistry(registryVersion);

    expect(ACTIVE_GITHUB_AI_SEARCH_PROFILE_REGISTRY_VERSION).toBe(
      registryVersion,
    );
    expect(registry).toEqual({
      version: registryVersion,
      profiles: [
        {
          id: "ai-llm",
          query: '"large language model" in:name,description,readme',
          starsThreshold: 50,
          timeWindow: { qualifier: "pushed", lookbackDays: 365 },
          sort: "updated",
          order: "desc",
          perPage: 100,
          pageLimit: 3,
          resultLimit: 300,
          includeArchived: false,
          includeForks: false,
        },
        {
          id: "agent",
          query: '"ai agent" in:name,description,readme',
          starsThreshold: 50,
          timeWindow: { qualifier: "pushed", lookbackDays: 365 },
          sort: "updated",
          order: "desc",
          perPage: 100,
          pageLimit: 3,
          resultLimit: 300,
          includeArchived: false,
          includeForks: false,
        },
        {
          id: "coding-ai",
          query: '"ai coding" in:name,description,readme',
          starsThreshold: 50,
          timeWindow: { qualifier: "pushed", lookbackDays: 365 },
          sort: "updated",
          order: "desc",
          perPage: 100,
          pageLimit: 3,
          resultLimit: 300,
          includeArchived: false,
          includeForks: false,
        },
        {
          id: "image-generation",
          query: '"image generation" in:name,description,readme',
          starsThreshold: 50,
          timeWindow: { qualifier: "pushed", lookbackDays: 365 },
          sort: "updated",
          order: "desc",
          perPage: 100,
          pageLimit: 3,
          resultLimit: 300,
          includeArchived: false,
          includeForks: false,
        },
        {
          id: "video-ai",
          query: '"video generation" in:name,description,readme',
          starsThreshold: 50,
          timeWindow: { qualifier: "pushed", lookbackDays: 365 },
          sort: "updated",
          order: "desc",
          perPage: 100,
          pageLimit: 3,
          resultLimit: 300,
          includeArchived: false,
          includeForks: false,
        },
        {
          id: "audio-ai",
          query: '"audio ai" in:name,description,readme',
          starsThreshold: 50,
          timeWindow: { qualifier: "pushed", lookbackDays: 365 },
          sort: "updated",
          order: "desc",
          perPage: 100,
          pageLimit: 3,
          resultLimit: 300,
          includeArchived: false,
          includeForks: false,
        },
        {
          id: "ai-infrastructure",
          query: '"ai infrastructure" in:name,description,readme',
          starsThreshold: 50,
          timeWindow: { qualifier: "pushed", lookbackDays: 365 },
          sort: "updated",
          order: "desc",
          perPage: 100,
          pageLimit: 3,
          resultLimit: 300,
          includeArchived: false,
          includeForks: false,
        },
        {
          id: "ai-tools",
          query: '"ai tools" in:name,description,readme',
          starsThreshold: 50,
          timeWindow: { qualifier: "pushed", lookbackDays: 365 },
          sort: "updated",
          order: "desc",
          perPage: 100,
          pageLimit: 3,
          resultLimit: 300,
          includeArchived: false,
          includeForks: false,
        },
      ],
    });
  });

  it("keeps the published registry deeply immutable at runtime", () => {
    const registry = getGithubSearchProfileRegistry();

    expect(Object.isFrozen(registry)).toBe(true);
    expect(Object.isFrozen(registry.profiles)).toBe(true);

    for (const profile of registry.profiles) {
      expect(Object.isFrozen(profile)).toBe(true);
      expect(Object.isFrozen(profile.timeWindow)).toBe(true);
    }

    expect(
      Reflect.set(registry.profiles[0], "query", "token-bearing-query"),
    ).toBe(false);
    expect(registry.profiles[0].query).toBe(
      '"large language model" in:name,description,readme',
    );
  });

  it("resolves deterministic server-side acquisition input with its version", () => {
    const first = resolveGithubSearchProfileAcquisition({ scheduledFor });
    const second = resolveGithubSearchProfileAcquisition({ scheduledFor });

    expect(first).toEqual(second);
    expect(first.registryVersion).toBe(registryVersion);
    expect(first.scheduledFor).toBe(scheduledFor);
    expect(first.profiles.map(({ id }) => id)).toEqual([
      "ai-llm",
      "agent",
      "coding-ai",
      "image-generation",
      "video-ai",
      "audio-ai",
      "ai-infrastructure",
      "ai-tools",
    ]);
    expect(first.profiles[0]).toEqual({
      id: "ai-llm",
      query:
        '"large language model" in:name,description,readme stars:>=50 pushed:>=2025-08-11 archived:false fork:false',
      sort: "updated",
      order: "desc",
      perPage: 100,
      pageLimit: 3,
      resultLimit: 300,
    });
    expect(Object.isFrozen(first)).toBe(true);
    expect(Object.isFrozen(first.profiles)).toBe(true);
    expect(first.profiles.every(Object.isFrozen)).toBe(true);
  });

  it("selects only trusted profile IDs while preserving registry order", () => {
    const result = resolveGithubSearchProfileAcquisition({
      scheduledFor,
      profileIds: ["ai-tools", "ai-llm"],
    });

    expect(result.registryVersion).toBe(registryVersion);
    expect(result.profiles.map(({ id }) => id)).toEqual([
      "ai-llm",
      "ai-tools",
    ]);
  });

  it("keeps discovery profiles independent from category semantics", () => {
    const registry = getGithubSearchProfileRegistry();

    for (const profile of registry.profiles) {
      expect(profile).not.toHaveProperty("category");
      expect(profile).not.toHaveProperty("categorySlug");
      expect(profile).not.toHaveProperty("primaryCategory");
    }
  });

  it.each([
    { scheduledFor: "" },
    { scheduledFor: "not-a-date" },
    { scheduledFor, profileIds: [] },
    { scheduledFor, profileIds: ["ai-llm", "ai-llm"] },
  ])("rejects invalid acquisition configuration", (input) => {
    expect(() => resolveGithubSearchProfileAcquisition(input)).toThrowError(
      expect.objectContaining({
        code: "GITHUB_SEARCH_PROFILE_REGISTRY_CONFIGURATION_ERROR",
      }),
    );
  });

  it.each([
    "github-ai-search-profiles-secret-version",
    "toString",
    "__proto__",
  ])("rejects an unknown registry version without exposing it", (unknownVersion) => {

    try {
      getGithubSearchProfileRegistry(unknownVersion);
    } catch (error) {
      expect(error).toBeInstanceOf(GithubSearchProfileRegistryError);
      expect(error).toMatchObject({
        code: "GITHUB_SEARCH_PROFILE_REGISTRY_VERSION_NOT_FOUND",
      });
      expect(JSON.stringify(error)).not.toContain(unknownVersion);
      expect((error as Error).message).not.toContain(unknownVersion);
      return;
    }

    throw new Error("Expected an unknown registry version to fail.");
  });

  it("rejects an unknown profile without exposing caller input", () => {
    const unknownProfile = "github_pat_should_not_be_exposed";

    try {
      resolveGithubSearchProfileAcquisition({
        scheduledFor,
        profileIds: [unknownProfile],
      });
    } catch (error) {
      expect(error).toBeInstanceOf(GithubSearchProfileRegistryError);
      expect(error).toMatchObject({
        code: "GITHUB_SEARCH_PROFILE_NOT_FOUND",
      });
      expect(JSON.stringify(error)).not.toContain(unknownProfile);
      expect((error as Error).message).not.toContain(unknownProfile);
      return;
    }

    throw new Error("Expected an unknown search profile to fail.");
  });
});
