import { describe, expect, it, vi } from "vitest";

import { classifyGithubAiRepository } from "@/features/ai-intelligence-center/intelligence/classification/github-ai-classifier";
import { calculateGithubAiRepositoryGrowth } from "@/features/ai-intelligence-center/intelligence/growth/github-ai-growth-calculator";
import { createGithubAiPublicationManifest } from "@/features/ai-intelligence-center/intelligence/manifest/github-ai-publication-manifest";
import { rankGithubAiRepositories } from "@/features/ai-intelligence-center/intelligence/ranking/github-ai-ranking-engine";
import {
  createGithubAiRankingSnapshot,
  type GithubAiSnapshotCandidate,
} from "@/features/ai-intelligence-center/intelligence/snapshot/github-ai-ranking-snapshot";
import type { NormalizedGithubRepository } from "@/features/ai-intelligence-center/ingestion/github-repository-domain";
import {
  GITHUB_AI_MANIFEST_PAYLOAD_MAX_BYTES,
  GITHUB_AI_SNAPSHOT_PAYLOAD_MAX_BYTES,
  serializedGithubAiArtifactBytes,
} from "@/features/ai-intelligence-center/repositories/github-artifact-capacity";

vi.mock("server-only", () => ({}));

const analysisAt = "2026-08-11T00:00:00.000Z";
const analysisDate = "2026-08-11";
const registryVersion = "github-ai-search-profiles-v1";
const taxonomyVersion = "github-ai-taxonomy-v1";
const allProfiles = [
  "ai-llm",
  "agent",
  "coding-ai",
  "image-generation",
  "video-ai",
  "audio-ai",
  "ai-infrastructure",
  "ai-tools",
];

function repository(id: number, maximumMetadata: boolean): NormalizedGithubRepository {
  const name = maximumMetadata
    ? `stable-diffusion-video-code-agent-workflow-skills-${id}`
    : `code-generation-toolkit-${id}`;

  return {
    githubRepositoryId: id,
    ownerLogin: `owner-${id}`,
    repositoryName: name,
    fullName: `owner-${id}/${name}`,
    htmlUrl: `https://github.com/owner-${id}/${name}`,
    description: maximumMetadata
      ? "image generation text to video coding assistant autonomous agent workflow automation skill marketplace"
      : "deterministic coding assistant and code generation toolkit",
    language: "TypeScript",
    githubTopics: maximumMetadata
      ? [
          "image-generation",
          "video-ai",
          "coding-ai",
          "agent",
          "automation",
          "skills",
        ]
      : ["coding-ai", "code-generation"],
    licenseSpdx: "MIT",
    isArchived: false,
    isFork: false,
    githubCreatedAt: "2025-01-01T00:00:00.000Z",
    githubUpdatedAt: analysisAt,
    githubPushedAt: analysisAt,
  };
}

function candidate(id: number, maximumMetadata: boolean): GithubAiSnapshotCandidate {
  const normalizedRepository = repository(id, maximumMetadata);
  const matchedProfileIds = maximumMetadata ? allProfiles : ["coding-ai"];
  const classification = classifyGithubAiRepository({
    taxonomyVersion,
    repository: normalizedRepository,
    matchedProfileIds,
  });
  const metricsHistory = [
    {
      githubRepositoryId: id,
      stars: 10_000 + id,
      forks: 1_000 + id,
      openIssues: 100 + id,
      observedAt: "2026-08-10T00:00:00.000Z",
    },
    {
      githubRepositoryId: id,
      stars: 20_000 + id,
      forks: 2_000 + id,
      openIssues: 200 + id,
      observedAt: analysisAt,
    },
  ];
  const growth = calculateGithubAiRepositoryGrowth({
    classification,
    analysisDate,
    repositoryFirstSeenAt: "2025-01-01T00:00:00.000Z",
    sourceCoverage: "complete",
    metricsHistory,
  });

  return {
    repository: normalizedRepository,
    classification,
    growth,
    matchedProfileIds,
    repositoryFirstSeenAt: "2025-01-01T00:00:00.000Z",
    metricsHistory,
  };
}

function artifact(count: number, maximumMetadata: boolean) {
  const candidates = Array.from({ length: count }, (_, index) =>
    candidate(index + 1, maximumMetadata),
  );
  const rankingResult = rankGithubAiRepositories({
    taxonomyVersion,
    analysisAt,
    analysisDate,
    sourceCoverage: "complete",
    candidates,
  });
  const snapshot = createGithubAiRankingSnapshot({
    searchProfileRegistryVersion: registryVersion,
    rankingResult,
    candidates,
  });
  const manifest = createGithubAiPublicationManifest(snapshot);

  return { snapshot, manifest };
}

describe("H-4 JSONB Capacity Gate measurement", () => {
  it("locks the representative Top10 Snapshot and Manifest size", () => {
    const top10 = artifact(10, false);

    expect(serializedGithubAiArtifactBytes(top10.snapshot)).toBe(19_561);
    expect(serializedGithubAiArtifactBytes(top10.manifest)).toBe(787);
  });

  it("keeps the representative Top100 Payload comfortably bounded", () => {
    const top100 = artifact(100, false);

    expect(serializedGithubAiArtifactBytes(top100.snapshot)).toBe(187_923);
    expect(serializedGithubAiArtifactBytes(top100.manifest)).toBe(787);
    expect(serializedGithubAiArtifactBytes(top100.snapshot)).toBeLessThan(
      GITHUB_AI_SNAPSHOT_PAYLOAD_MAX_BYTES,
    );
  });

  it("keeps the current Registry 2400-candidate high-metadata upper bound safe", () => {
    const upper = artifact(2_400, true);

    expect(serializedGithubAiArtifactBytes(upper.snapshot)).toBe(27_266_160);
    expect(serializedGithubAiArtifactBytes(upper.manifest)).toBe(787);
    expect(serializedGithubAiArtifactBytes(upper.snapshot)).toBeLessThan(
      GITHUB_AI_SNAPSHOT_PAYLOAD_MAX_BYTES,
    );
    expect(serializedGithubAiArtifactBytes(upper.manifest)).toBeLessThan(
      GITHUB_AI_MANIFEST_PAYLOAD_MAX_BYTES,
    );
  });
});
