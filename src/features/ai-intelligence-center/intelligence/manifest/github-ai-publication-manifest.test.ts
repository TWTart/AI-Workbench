import { describe, expect, it, vi } from "vitest";

import { classifyGithubAiRepository } from "@/features/ai-intelligence-center/intelligence/classification/github-ai-classifier";
import {
  calculateGithubAiRepositoryGrowth,
  type GithubAiGrowthSourceCoverage,
} from "@/features/ai-intelligence-center/intelligence/growth/github-ai-growth-calculator";
import {
  createGithubAiPublicationManifest,
  GITHUB_AI_PUBLICATION_MANIFEST_V1_VERSION,
  GithubAiPublicationManifestError,
} from "@/features/ai-intelligence-center/intelligence/manifest/github-ai-publication-manifest";
import { rankGithubAiRepositories } from "@/features/ai-intelligence-center/intelligence/ranking/github-ai-ranking-engine";
import {
  createGithubAiRankingSnapshot,
  type GithubAiRankingSnapshot,
  type GithubAiSnapshotCandidate,
} from "@/features/ai-intelligence-center/intelligence/snapshot/github-ai-ranking-snapshot";
import type { NormalizedGithubRepository } from "@/features/ai-intelligence-center/ingestion/github-repository-domain";

vi.mock("server-only", () => ({}));

const analysisAt = "2026-08-11T00:00:00.000Z";
const analysisDate = "2026-08-11";

type CandidateOptions = Readonly<{
  id: number;
  coverage?: GithubAiGrowthSourceCoverage;
  missingCurrent?: boolean;
  firstObservation?: boolean;
}>;

function repository(id: number): NormalizedGithubRepository {
  return {
    githubRepositoryId: id,
    ownerLogin: `owner-${id}`,
    repositoryName: "code-generation-toolkit",
    fullName: `owner-${id}/code-generation-toolkit`,
    htmlUrl: `https://github.com/owner-${id}/code-generation-toolkit`,
    description: "A deterministic coding assistant",
    language: "TypeScript",
    githubTopics: ["code-generation"],
    licenseSpdx: "MIT",
    isArchived: false,
    isFork: false,
    githubCreatedAt: "2025-01-01T00:00:00.000Z",
    githubUpdatedAt: analysisAt,
    githubPushedAt: analysisAt,
  };
}

function candidate(options: CandidateOptions): GithubAiSnapshotCandidate {
  const normalizedRepository = repository(options.id);
  const matchedProfileIds = ["coding-ai"];
  const classification = classifyGithubAiRepository({
    taxonomyVersion: "github-ai-taxonomy-v1",
    repository: normalizedRepository,
    matchedProfileIds,
  });
  const baselineMetrics = {
    githubRepositoryId: options.id,
    stars: 90 + options.id,
    forks: 19 + options.id,
    openIssues: 4,
    observedAt: "2026-08-10T09:00:00.000Z",
  };
  const currentMetrics = {
    githubRepositoryId: options.id,
    stars: 100 + options.id,
    forks: 20 + options.id,
    openIssues: 5,
    observedAt: "2026-08-11T09:00:00.000Z",
  };
  const repositoryFirstSeenAt = options.firstObservation
    ? "2026-08-11T00:00:00.000Z"
    : "2026-08-01T00:00:00.000Z";
  const metricsHistory = options.missingCurrent
    ? [baselineMetrics]
    : options.firstObservation
      ? [currentMetrics]
      : [baselineMetrics, currentMetrics];
  const growth = calculateGithubAiRepositoryGrowth({
    classification,
    analysisDate,
    repositoryFirstSeenAt,
    sourceCoverage: options.coverage ?? "complete",
    metricsHistory,
  });

  return {
    repository: normalizedRepository,
    classification,
    growth,
    matchedProfileIds,
    repositoryFirstSeenAt,
    metricsHistory,
  };
}

function snapshot(
  candidates: readonly GithubAiSnapshotCandidate[],
  coverage: GithubAiGrowthSourceCoverage = "complete",
) {
  const rankingResult = rankGithubAiRepositories({
    taxonomyVersion: "github-ai-taxonomy-v1",
    analysisAt,
    analysisDate,
    sourceCoverage: coverage,
    candidates,
  });

  return createGithubAiRankingSnapshot({
    searchProfileRegistryVersion: "github-ai-search-profiles-v1",
    rankingResult,
    candidates,
  });
}

function mutableSnapshot(value: GithubAiRankingSnapshot) {
  return structuredClone(value) as unknown as {
    [key: string]: unknown;
    categories: Array<{
      category: string;
      repositories: Array<{
        rank: number;
        score: number;
        scoreBreakdown: { persistedScore: number };
      }>;
    }>;
    publicationEligibility: {
      status: string;
      canonicalPublicationEligible: boolean;
      requiresExplicitPublication: boolean;
      automaticPublicationPerformed: boolean;
    };
  };
}

describe("GitHub AI Publication Manifest contract", () => {
  it("creates a stable eligible Manifest from a complete Snapshot", () => {
    const rankingSnapshot = snapshot([candidate({ id: 1 })]);
    const manifest = createGithubAiPublicationManifest(rankingSnapshot);

    expect(manifest).toEqual({
      manifestVersion: GITHUB_AI_PUBLICATION_MANIFEST_V1_VERSION,
      semanticContractVersion: "github-ai-intelligence-semantics-v1",
      searchProfileRegistryVersion: "github-ai-search-profiles-v1",
      snapshotVersion: "github-ai-ranking-snapshot-v1",
      classifierVersion: "github-ai-classifier-v1",
      taxonomyVersion: "github-ai-taxonomy-v1",
      algorithmVersion: "github-ai-ranking-v1",
      rankingVersion: "github-ai-ranking-v1",
      weightVersion: "github-ai-ranking-v1",
      scoreBreakdownVersion: "github-ai-score-breakdown-v1",
      snapshotDigest: rankingSnapshot.snapshotDigest,
      inputDigest: rankingSnapshot.inputDigest,
      analysisAt,
      analysisDate,
      coverageStatus: "complete",
      publicationStatus: "eligible",
    });
  });

  it("maps Partial coverage only to the existing shadow_only status", () => {
    const rankingSnapshot = snapshot(
      [candidate({ id: 1, coverage: "partial" })],
      "partial",
    );
    const manifest = createGithubAiPublicationManifest(rankingSnapshot);

    expect(manifest).toMatchObject({
      coverageStatus: "partial",
      publicationStatus: "shadow_only",
    });
  });

  it("maps complete but ineligible input only to the existing blocked status", () => {
    const rankingSnapshot = snapshot([
      candidate({ id: 1, missingCurrent: true }),
    ]);
    const manifest = createGithubAiPublicationManifest(rankingSnapshot);

    expect(manifest).toMatchObject({
      coverageStatus: "complete",
      publicationStatus: "blocked",
    });
  });

  it("keeps complete first-observation input eligible", () => {
    const manifest = createGithubAiPublicationManifest(
      snapshot([candidate({ id: 1, firstObservation: true })]),
    );

    expect(manifest.publicationStatus).toBe("eligible");
  });

  it("produces the same deeply frozen Manifest for the same Snapshot", () => {
    const rankingSnapshot = snapshot([candidate({ id: 1 })]);
    const first = createGithubAiPublicationManifest(rankingSnapshot);
    const second = createGithubAiPublicationManifest(rankingSnapshot);

    expect(first).toEqual(second);
    expect(Object.isFrozen(first)).toBe(true);
  });

  it("accepts a structurally valid serialized Snapshot", () => {
    const serialized = JSON.parse(
      JSON.stringify(snapshot([candidate({ id: 1 })])),
    ) as GithubAiRankingSnapshot;

    expect(createGithubAiPublicationManifest(serialized).publicationStatus).toBe(
      "eligible",
    );
  });

  it("validates the Snapshot digest before producing a Manifest", () => {
    const changed = mutableSnapshot(snapshot([candidate({ id: 1 })]));
    changed.snapshotDigest = "0".repeat(64);

    expect(() =>
      createGithubAiPublicationManifest(
        changed as unknown as GithubAiRankingSnapshot,
      ),
    ).toThrowError(GithubAiPublicationManifestError);
  });

  it("rejects a missing input digest", () => {
    const changed = mutableSnapshot(snapshot([candidate({ id: 1 })]));
    changed.inputDigest = "";

    expect(() =>
      createGithubAiPublicationManifest(
        changed as unknown as GithubAiRankingSnapshot,
      ),
    ).toThrowError(GithubAiPublicationManifestError);
  });

  it("rejects incomplete or unknown version information", () => {
    const changed = mutableSnapshot(snapshot([candidate({ id: 1 })]));
    changed.algorithmVersion = "future-ranking";

    expect(() =>
      createGithubAiPublicationManifest(
        changed as unknown as GithubAiRankingSnapshot,
      ),
    ).toThrowError(GithubAiPublicationManifestError);
  });

  it("rejects a Coverage and publication status mismatch", () => {
    const changed = mutableSnapshot(snapshot([candidate({ id: 1 })]));
    changed.publicationEligibility.status = "shadow_only";
    changed.publicationEligibility.canonicalPublicationEligible = false;

    expect(() =>
      createGithubAiPublicationManifest(
        changed as unknown as GithubAiRankingSnapshot,
      ),
    ).toThrowError(GithubAiPublicationManifestError);
  });

  it("rejects non-contiguous Ranking trace data", () => {
    const changed = mutableSnapshot(snapshot([candidate({ id: 1 })]));
    const coding = changed.categories.find(
      ({ category }) => category === "ai-coding",
    );

    if (coding === undefined || coding.repositories[0] === undefined) {
      throw new Error("Test fixture did not produce an AI Coding ranking.");
    }

    coding.repositories[0].rank = 2;

    expect(() =>
      createGithubAiPublicationManifest(
        changed as unknown as GithubAiRankingSnapshot,
      ),
    ).toThrowError(GithubAiPublicationManifestError);
  });

  it("rejects candidate coverage that cannot be traced to Ranking or exclusions", () => {
    const changed = mutableSnapshot(snapshot([candidate({ id: 1 })]));
    changed.candidateCount = 2;

    expect(() =>
      createGithubAiPublicationManifest(
        changed as unknown as GithubAiRankingSnapshot,
      ),
    ).toThrowError(GithubAiPublicationManifestError);
  });

  it("uses one stable credential-safe Error Contract", () => {
    const changed = mutableSnapshot(snapshot([candidate({ id: 1 })]));
    changed.snapshotDigest = "Authorization: Bearer secret-token";

    try {
      createGithubAiPublicationManifest(
        changed as unknown as GithubAiRankingSnapshot,
      );
    } catch (error) {
      expect(error).toMatchObject({
        code: "GITHUB_AI_MANIFEST_INVALID_INPUT",
        message: "GitHub AI publication manifest input is invalid.",
      });
      expect(JSON.stringify(error)).not.toContain("Authorization");
      expect(JSON.stringify(error)).not.toContain("secret-token");
      expect(JSON.stringify(error)).not.toContain("credential");
    }
  });

  it("does not use wall time, randomness, network, or publication side effects", () => {
    const now = vi.spyOn(Date, "now");
    const random = vi.spyOn(Math, "random");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const rankingSnapshot = snapshot([candidate({ id: 1 })]);

    createGithubAiPublicationManifest(rankingSnapshot);

    expect(now).not.toHaveBeenCalled();
    expect(random).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(rankingSnapshot.publicationEligibility.automaticPublicationPerformed).toBe(
      false,
    );
  });
});
