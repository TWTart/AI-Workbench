import { describe, expect, it, vi } from "vitest";

import {
  ACTIVE_GITHUB_AI_SEARCH_PROFILE_REGISTRY_VERSION,
  GithubSearchProfileRegistryError,
  getGithubSearchProfileRegistry,
  resolveGithubSearchProfileAcquisition,
} from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry";

vi.mock("server-only", () => ({}));

const registryVersion = "github-ai-search-profiles-v1";
const coverageRegistryVersion = "github-ai-search-profiles-v2";
const highSignalCoverageRegistryVersion = "github-ai-search-profiles-v3";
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
    const registry = getGithubSearchProfileRegistry(registryVersion);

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
    const first = resolveGithubSearchProfileAcquisition({
      scheduledFor,
      registryVersion,
    });
    const second = resolveGithubSearchProfileAcquisition({
      scheduledFor,
      registryVersion,
    });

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
      registryVersion,
      profileIds: ["ai-tools", "ai-llm"],
    });

    expect(result.registryVersion).toBe(registryVersion);
    expect(result.profiles.map(({ id }) => id)).toEqual([
      "ai-llm",
      "ai-tools",
    ]);
  });

  it("keeps discovery profiles independent from category semantics", () => {
    const registries = [
      getGithubSearchProfileRegistry(registryVersion),
      getGithubSearchProfileRegistry(coverageRegistryVersion),
      getGithubSearchProfileRegistry(highSignalCoverageRegistryVersion),
    ];

    for (const registry of registries) {
      for (const profile of registry.profiles) {
        expect(profile).not.toHaveProperty("category");
        expect(profile).not.toHaveProperty("categorySlug");
        expect(profile).not.toHaveProperty("primaryCategory");
      }
    }
  });

  it("publishes v2 as an append-only coverage registry", () => {
    const v1 = getGithubSearchProfileRegistry(registryVersion);
    const v2 = getGithubSearchProfileRegistry(coverageRegistryVersion);
    const v1ProfileIds = new Set(v1.profiles.map(({ id }) => id));

    expect(v2.version).toBe(coverageRegistryVersion);
    expect(v2.profiles).toHaveLength(16);
    expect(v2.profiles.every(({ id }) => !v1ProfileIds.has(id))).toBe(true);
    expect(
      v2.profiles.every(
        (profile) =>
          profile.perPage === 100 &&
          profile.pageLimit === 10 &&
          profile.resultLimit === 1_000,
      ),
    ).toBe(true);
    expect(new Set(v2.profiles.map(({ id }) => id)).size).toBe(16);
    expect(Object.isFrozen(v2)).toBe(true);
    expect(Object.isFrozen(v2.profiles)).toBe(true);
    expect(
      v2.profiles.every(
        (profile) =>
          Object.isFrozen(profile) && Object.isFrozen(profile.timeWindow),
      ),
    ).toBe(true);
  });

  it("resolves v2 primary and supplemental profiles deterministically", () => {
    const first = resolveGithubSearchProfileAcquisition({
      scheduledFor,
      registryVersion: coverageRegistryVersion,
    });
    const second = resolveGithubSearchProfileAcquisition({
      scheduledFor,
      registryVersion: coverageRegistryVersion,
    });

    expect(first).toEqual(second);
    expect(first.registryVersion).toBe(coverageRegistryVersion);
    expect(first.profiles.map(({ id }) => id)).toEqual([
      "llm-primary-v2",
      "llm-topic-supplement-v2",
      "agent-primary-v2",
      "agentic-ai-supplement-v2",
      "coding-ai-primary-v2",
      "code-assistant-supplement-v2",
      "image-generation-primary-v2",
      "text-to-image-supplement-v2",
      "video-generation-primary-v2",
      "text-to-video-supplement-v2",
      "audio-ai-primary-v2",
      "text-to-speech-supplement-v2",
      "ai-infrastructure-primary-v2",
      "ml-framework-supplement-v2",
      "ai-tools-primary-v2",
      "ai-developer-tools-supplement-v2",
    ]);
    expect(first.profiles[0]).toEqual({
      id: "llm-primary-v2",
      query:
        '"large language model" in:name,description,readme stars:>=1500 pushed:>=2025-08-11 archived:false fork:false',
      sort: "updated",
      order: "desc",
      perPage: 100,
      pageLimit: 10,
      resultLimit: 1_000,
    });
  });

  it("allows a trusted v2 subset while preserving registry order", () => {
    const result = resolveGithubSearchProfileAcquisition({
      scheduledFor,
      registryVersion: coverageRegistryVersion,
      profileIds: ["ai-developer-tools-supplement-v2", "agent-primary-v2"],
    });

    expect(result.profiles.map(({ id }) => id)).toEqual([
      "agent-primary-v2",
      "ai-developer-tools-supplement-v2",
    ]);
  });

  it("publishes v3 as a distinct append-only high-signal coverage registry", () => {
    const v1 = getGithubSearchProfileRegistry(registryVersion);
    const v2 = getGithubSearchProfileRegistry(coverageRegistryVersion);
    const v3 = getGithubSearchProfileRegistry(
      highSignalCoverageRegistryVersion,
    );
    const publishedIds = new Set(
      [...v1.profiles, ...v2.profiles].map(({ id }) => id),
    );

    expect(v3.version).toBe(highSignalCoverageRegistryVersion);
    expect(v3.profiles).toHaveLength(16);
    expect(v3.profiles.every(({ id }) => !publishedIds.has(id))).toBe(true);
    expect(
      v3.profiles.every(
        (profile) =>
          profile.query.includes("in:name,description") &&
          !profile.query.includes("readme") &&
          profile.perPage === 100 &&
          profile.pageLimit === 10 &&
          profile.resultLimit === 1_000,
      ),
    ).toBe(true);
    expect(new Set(v3.profiles.map(({ id }) => id)).size).toBe(16);
    expect(Object.isFrozen(v3)).toBe(true);
    expect(Object.isFrozen(v3.profiles)).toBe(true);
    expect(
      v3.profiles.every(
        (profile) =>
          Object.isFrozen(profile) && Object.isFrozen(profile.timeWindow),
      ),
    ).toBe(true);
  });

  it("resolves v3 high-signal profiles deterministically", () => {
    const first = resolveGithubSearchProfileAcquisition({
      scheduledFor,
      registryVersion: highSignalCoverageRegistryVersion,
    });
    const second = resolveGithubSearchProfileAcquisition({
      scheduledFor,
      registryVersion: highSignalCoverageRegistryVersion,
    });

    expect(first).toEqual(second);
    expect(first.registryVersion).toBe(highSignalCoverageRegistryVersion);
    expect(first.profiles.map(({ id }) => id)).toEqual([
      "llm-primary-v3",
      "llm-topic-supplement-v3",
      "agent-primary-v3",
      "agentic-ai-supplement-v3",
      "coding-ai-primary-v3",
      "code-assistant-supplement-v3",
      "image-generation-primary-v3",
      "text-to-image-supplement-v3",
      "video-generation-primary-v3",
      "text-to-video-supplement-v3",
      "audio-ai-primary-v3",
      "text-to-speech-supplement-v3",
      "ai-infrastructure-primary-v3",
      "ml-framework-supplement-v3",
      "ai-tools-primary-v3",
      "ai-developer-tools-supplement-v3",
    ]);
    expect(first.profiles[0]).toEqual({
      id: "llm-primary-v3",
      query:
        '"large language model" in:name,description stars:>=1500 pushed:>=2025-08-11 archived:false fork:false',
      sort: "updated",
      order: "desc",
      perPage: 100,
      pageLimit: 10,
      resultLimit: 1_000,
    });
  });

  it("allows a trusted v3 subset while preserving registry order", () => {
    const result = resolveGithubSearchProfileAcquisition({
      scheduledFor,
      registryVersion: highSignalCoverageRegistryVersion,
      profileIds: [
        "ai-developer-tools-supplement-v3",
        "agent-primary-v3",
      ],
    });

    expect(result.profiles.map(({ id }) => id)).toEqual([
      "agent-primary-v3",
      "ai-developer-tools-supplement-v3",
    ]);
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
