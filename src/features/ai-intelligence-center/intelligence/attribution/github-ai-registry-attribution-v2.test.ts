import { describe, expect, it, vi } from "vitest";

import {
  canonicalizeGithubAiRegistryAttributionV2Payload,
  createGithubAiRegistryAttributionV2,
  digestGithubAiRegistryAttributionV2,
  GITHUB_AI_REGISTRY_ATTRIBUTION_V2_PROFILE_DEFINITION_DIGESTS,
  GITHUB_AI_REGISTRY_ATTRIBUTION_V2_PROFILE_IDS,
  GITHUB_AI_REGISTRY_ATTRIBUTION_V2_REGISTRY_DEFINITION_DIGEST,
  GithubAiRegistryAttributionV2Error,
  serializeGithubAiRegistryAttributionV2,
  validateGithubAiRegistryAttributionV2,
  type GithubAiRegistryAttributionV2Input,
} from "@/features/ai-intelligence-center/intelligence/attribution/github-ai-registry-attribution-v2";

vi.mock("server-only", () => ({}));

const analysisAt = "2026-08-21T00:00:00.000Z";
const executionContextReference = "cccccccc-cccc-4ccc-8ccc-000000000023";
const sourceArtifactDigest = "a".repeat(64);

function input(
  overrides: Partial<GithubAiRegistryAttributionV2Input> = {},
): GithubAiRegistryAttributionV2Input {
  return {
    sourceArtifactDigest,
    analysisAt,
    executionContextReference,
    coverageStatus: "complete",
    profiles: [
      {
        profileId: "ai-tools-primary-v3",
        pagesRequested: 2,
        candidatesCount: 20,
        coverageIncomplete: false,
        stopReason: "TRUSTED_TOTAL_COUNT_REACHED",
      },
      {
        profileId: "agent-primary-v3",
        pagesRequested: 1,
        candidatesCount: 7,
        coverageIncomplete: false,
        stopReason: "EMPTY_PAGE",
      },
      {
        profileId: "llm-primary-v3",
        pagesRequested: 3,
        candidatesCount: 30,
        coverageIncomplete: false,
        stopReason: "TRUSTED_TOTAL_COUNT_REACHED",
      },
    ],
    repositories: [
      {
        githubRepositoryId: 42,
        selectedFrom: {
          profileId: "ai-tools-primary-v3",
          page: 1,
          itemOrder: 2,
        },
        matchedProfileIds: ["ai-tools-primary-v3", "llm-primary-v3"],
        attributions: [
          {
            profileId: "ai-tools-primary-v3",
            page: 1,
            itemOrder: 2,
          },
          { profileId: "llm-primary-v3", page: 2, itemOrder: 3 },
        ],
      },
      {
        githubRepositoryId: 7,
        selectedFrom: {
          profileId: "agent-primary-v3",
          page: 1,
          itemOrder: 1,
        },
        matchedProfileIds: ["agent-primary-v3"],
        attributions: [
          { profileId: "agent-primary-v3", page: 1, itemOrder: 1 },
        ],
      },
    ],
    ...overrides,
  };
}

describe("GitHub AI Registry Attribution v2", () => {
  it("builds the exact Bundle v2 and Registry v3 provenance envelope", () => {
    const result = createGithubAiRegistryAttributionV2(input());

    expect(result).toMatchObject({
      attributionVersion: "github-ai-registry-attribution-v2",
      bundleVersion: "github-ai-semantic-bundle-v2",
      canonicalizationVersion: "github-ai-canonical-json-v1",
      digestAlgorithm: "sha256",
      repositoryCount: 2,
      sourceRegistryProvenance: {
        registryDefinitionDigest:
          GITHUB_AI_REGISTRY_ATTRIBUTION_V2_REGISTRY_DEFINITION_DIGEST,
        registryVersion: "github-ai-search-profiles-v3",
        sourceAdapterVersion: "github-ai-source-adapter-v1",
        sourceArtifactDigest,
        sourceArtifactVersion: "github-ai-source-artifact-v1",
        sourceIdentifier: "github-api",
      },
    });
    expect(result.bundleDigest).toMatch(/^[a-f0-9]{64}$/);
    expect(result.attributionDigest).toMatch(/^[a-f0-9]{64}$/);
  });

  it("freezes Registry v3 order and definition commitments", () => {
    const result = createGithubAiRegistryAttributionV2(input());

    expect(GITHUB_AI_REGISTRY_ATTRIBUTION_V2_PROFILE_IDS).toHaveLength(16);
    expect(result.acquisitionAttribution.profiles.map(({ profileId }) => profileId)).toEqual([
      "llm-primary-v3",
      "agent-primary-v3",
      "ai-tools-primary-v3",
    ]);
    expect(
      result.acquisitionAttribution.profiles.map(
        ({ profileId, profileOrder, profileDefinitionDigest }) => ({
          profileId,
          profileOrder,
          profileDefinitionDigest,
        }),
      ),
    ).toEqual([
      {
        profileId: "llm-primary-v3",
        profileOrder: 0,
        profileDefinitionDigest:
          GITHUB_AI_REGISTRY_ATTRIBUTION_V2_PROFILE_DEFINITION_DIGESTS[
            "llm-primary-v3"
          ],
      },
      {
        profileId: "agent-primary-v3",
        profileOrder: 2,
        profileDefinitionDigest:
          GITHUB_AI_REGISTRY_ATTRIBUTION_V2_PROFILE_DEFINITION_DIGESTS[
            "agent-primary-v3"
          ],
      },
      {
        profileId: "ai-tools-primary-v3",
        profileOrder: 14,
        profileDefinitionDigest:
          GITHUB_AI_REGISTRY_ATTRIBUTION_V2_PROFILE_DEFINITION_DIGESTS[
            "ai-tools-primary-v3"
          ],
      },
    ]);
  });

  it("canonicalizes repositories, matched profiles, and hits deterministically", () => {
    const result = createGithubAiRegistryAttributionV2(input());

    expect(result.repositories.map(({ githubRepositoryId }) => githubRepositoryId)).toEqual([
      7, 42,
    ]);
    expect(result.repositories[1]).toMatchObject({
      matchedProfileIds: ["llm-primary-v3", "ai-tools-primary-v3"],
      selectedFrom: {
        profileId: "ai-tools-primary-v3",
        profileOrder: 14,
        page: 1,
        itemOrder: 2,
      },
      attributions: [
        {
          profileId: "llm-primary-v3",
          profileOrder: 0,
          page: 2,
          itemOrder: 3,
        },
        {
          profileId: "ai-tools-primary-v3",
          profileOrder: 14,
          page: 1,
          itemOrder: 2,
        },
      ],
    });
  });

  it("is independent of input profile, repository, and attribution order", () => {
    const forward = createGithubAiRegistryAttributionV2(input());
    const original = input();
    const reversed = createGithubAiRegistryAttributionV2(
      input({
        profiles: [...original.profiles].reverse(),
        repositories: [...original.repositories]
          .reverse()
          .map((repository) => ({
            ...repository,
            matchedProfileIds: [...repository.matchedProfileIds].reverse(),
            attributions: [...repository.attributions].reverse(),
          })),
      }),
    );

    expect(reversed).toEqual(forward);
    expect(serializeGithubAiRegistryAttributionV2(reversed)).toBe(
      serializeGithubAiRegistryAttributionV2(forward),
    );
  });

  it("matches the frozen Attribution v2 golden digest", () => {
    expect(digestGithubAiRegistryAttributionV2(createGithubAiRegistryAttributionV2(input()))).toBe(
      "340fd53cbadbe0d75c081d1ab3d7897d7d4467730dab46b2b979f7e01e2fb749",
    );
  });

  it("binds changes in Source Artifact provenance into the digest", () => {
    const first = createGithubAiRegistryAttributionV2(input());
    const second = createGithubAiRegistryAttributionV2(
      input({ sourceArtifactDigest: "b".repeat(64) }),
    );

    expect(second.attributionDigest).not.toBe(first.attributionDigest);
  });

  it("validates and canonicalizes an insertion-order-independent envelope", () => {
    const result = createGithubAiRegistryAttributionV2(input());
    const reordered = Object.fromEntries(Object.entries(result).reverse());

    expect(validateGithubAiRegistryAttributionV2(reordered)).toEqual(result);
    expect(canonicalizeGithubAiRegistryAttributionV2Payload(reordered)).toBe(
      canonicalizeGithubAiRegistryAttributionV2Payload(result),
    );
  });

  it.each([
    "ai-llm",
    "agent",
    "unknown-v3-profile",
    "future-profile-v4",
  ])("fails closed instead of upcasting unsupported profile %s", (profileId) => {
    expect(() =>
      createGithubAiRegistryAttributionV2(
        input({
          profiles: [
            {
              profileId,
              pagesRequested: 1,
              candidatesCount: 1,
              coverageIncomplete: false,
              stopReason: "TRUSTED_TOTAL_COUNT_REACHED",
            },
          ],
          repositories: [],
        }),
      ),
    ).toThrow(GithubAiRegistryAttributionV2Error);
  });

  it("rejects selectedFrom that is not a real acquisition hit", () => {
    const original = input();
    const repository = original.repositories[0];

    expect(() =>
      createGithubAiRegistryAttributionV2(
        input({
          repositories: [
            {
              ...repository,
              selectedFrom: {
                profileId: "ai-tools-primary-v3",
                page: 9,
                itemOrder: 9,
              },
            },
          ],
        }),
      ),
    ).toThrow(GithubAiRegistryAttributionV2Error);
  });

  it("rejects attribution/matched-profile disagreement and duplicate hits", () => {
    const repository = input().repositories[0];

    expect(() =>
      createGithubAiRegistryAttributionV2(
        input({
          repositories: [
            { ...repository, matchedProfileIds: ["llm-primary-v3"] },
          ],
        }),
      ),
    ).toThrow(GithubAiRegistryAttributionV2Error);

    expect(() =>
      createGithubAiRegistryAttributionV2(
        input({
          repositories: [
            {
              ...repository,
              attributions: [
                repository.attributions[0],
                repository.attributions[0],
              ],
            },
          ],
        }),
      ),
    ).toThrow(GithubAiRegistryAttributionV2Error);
  });

  it("rejects complete coverage when a Profile is incomplete", () => {
    const original = input();

    expect(() =>
      createGithubAiRegistryAttributionV2(
        input({
          profiles: original.profiles.map((profile, index) =>
            index === 0 ? { ...profile, coverageIncomplete: true } : profile,
          ),
        }),
      ),
    ).toThrow(GithubAiRegistryAttributionV2Error);
  });

  it("fails closed for version, definition, order, count, and digest tampering", () => {
    const original = createGithubAiRegistryAttributionV2(input());
    const tamperedValues = [
      { ...original, attributionVersion: "github-ai-registry-attribution-v3" },
      {
        ...original,
        sourceRegistryProvenance: {
          ...original.sourceRegistryProvenance,
          registryDefinitionDigest: "b".repeat(64),
        },
      },
      {
        ...original,
        acquisitionAttribution: {
          ...original.acquisitionAttribution,
          profiles: original.acquisitionAttribution.profiles.map(
            (profile, index) =>
              index === 0 ? { ...profile, profileOrder: 99 } : profile,
          ),
        },
      },
      { ...original, repositoryCount: 99 },
      { ...original, attributionDigest: "b".repeat(64) },
    ];

    for (const tampered of tamperedValues) {
      expect(() => validateGithubAiRegistryAttributionV2(tampered)).toThrow(
        GithubAiRegistryAttributionV2Error,
      );
    }
  });

  it("does not serialize raw query or credential-shaped extra input", () => {
    const unsafe = {
      ...input(),
      rawQuery: "private query",
      token: "github_pat_sensitive",
      authorizationHeader: "Bearer sensitive",
    } as GithubAiRegistryAttributionV2Input;

    try {
      createGithubAiRegistryAttributionV2(unsafe);
    } catch (error) {
      const serialized = JSON.stringify(error);

      expect(serialized).not.toContain("private query");
      expect(serialized).not.toContain("github_pat_sensitive");
      expect(serialized).not.toContain("Bearer sensitive");
      return;
    }

    throw new Error("Expected extra sensitive input to fail closed.");
  });

  it("returns deeply frozen attribution evidence", () => {
    const result = createGithubAiRegistryAttributionV2(input());

    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.acquisitionAttribution)).toBe(true);
    expect(Object.isFrozen(result.acquisitionAttribution.profiles)).toBe(true);
    expect(Object.isFrozen(result.repositories)).toBe(true);
    expect(Object.isFrozen(result.repositories[0])).toBe(true);
    expect(Object.isFrozen(result.repositories[0].attributions)).toBe(true);
  });
});
