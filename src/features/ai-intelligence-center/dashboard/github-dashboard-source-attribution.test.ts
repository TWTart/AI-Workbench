import { createHash } from "node:crypto";

import { describe, expect, it, vi } from "vitest";

import {
  GithubDashboardSourceAttributionError,
  readGithubDashboardSourceAttribution,
} from "@/features/ai-intelligence-center/dashboard/github-dashboard-source-attribution";
import type { Json } from "@/lib/supabase/database.types";

vi.mock("server-only", () => ({}));

const collectedAt = "2026-08-21T00:00:00.000Z";

function canonicalize(value: Json): Json {
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }

  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, canonicalize(value[key] as Json)]),
    ) as Json;
  }

  return value;
}

function fixture(
  registryVersion = "github-ai-search-profiles-v3",
  matchedProfileIds: readonly string[] = [
    "agent-primary-v3",
    "agentic-ai-supplement-v3",
    "llm-primary-v3",
    "coding-ai-primary-v3",
    "image-generation-primary-v3",
    "video-generation-primary-v3",
    "text-to-speech-supplement-v3",
    "ai-infrastructure-primary-v3",
    "ai-tools-primary-v3",
  ],
) {
  const artifactPayload: Json = {
    artifactVersion: "github-ai-source-artifact-v1",
    sourceIdentifier: "github-api",
    sourceVersion: "github-ai-source-adapter-v1",
    registryVersion,
    collectedAt,
    executionContextReference: "11111111-1111-4111-8111-111111111111",
    acquisitionMetadata: {},
    candidates: [
      {
        githubRepositoryId: 101,
        matchedProfileIds: [...matchedProfileIds],
      },
    ],
  };
  const payloadDigest = createHash("sha256")
    .update(JSON.stringify(canonicalize(artifactPayload)), "utf8")
    .digest("hex");

  return {
    artifactPayload,
    payloadDigest,
    registryVersion,
    collectedAt,
    candidateCount: 1,
    requestedRepositoryIds: [101],
  } as const;
}

describe("GitHub Dashboard Source attribution", () => {
  it("maps Registry v3 provenance into all eight deterministic categories", () => {
    const input = fixture();
    const first = readGithubDashboardSourceAttribution(input);
    const second = readGithubDashboardSourceAttribution(input);

    expect(first.sourceArtifactDigest).toBe(input.payloadDigest);
    expect(first.categoriesByRepositoryId.get(101)).toEqual([
      "agent",
      "llm",
      "coding_ai",
      "image_ai",
      "video_ai",
      "audio_ai",
      "framework",
      "developer_tools",
    ]);
    expect(second.categoriesByRepositoryId.get(101)).toEqual(
      first.categoriesByRepositoryId.get(101),
    );
  });

  it("keeps historical Registry v1 attribution readable", () => {
    const result = readGithubDashboardSourceAttribution(
      fixture("github-ai-search-profiles-v1", ["ai-llm", "ai-tools"]),
    );

    expect(result.categoriesByRepositoryId.get(101)).toEqual([
      "llm",
      "developer_tools",
    ]);
  });

  it("fails closed for digest mismatch, unknown Profiles, or missing ranked Repository", () => {
    expect(() =>
      readGithubDashboardSourceAttribution({
        ...fixture(),
        payloadDigest: "f".repeat(64),
      }),
    ).toThrow(GithubDashboardSourceAttributionError);
    expect(() =>
      readGithubDashboardSourceAttribution(
        fixture("github-ai-search-profiles-v3", ["unknown-profile"]),
      ),
    ).toThrow(GithubDashboardSourceAttributionError);
    expect(() =>
      readGithubDashboardSourceAttribution({
        ...fixture(),
        requestedRepositoryIds: [999],
      }),
    ).toThrow(GithubDashboardSourceAttributionError);
  });

  it("uses a stable sanitized Error contract", () => {
    let thrown: unknown;

    try {
      readGithubDashboardSourceAttribution({
        ...fixture(),
        registryVersion: "secret-registry-token",
      });
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(GithubDashboardSourceAttributionError);
    expect(JSON.stringify(thrown)).not.toContain("secret-registry-token");
    expect((thrown as GithubDashboardSourceAttributionError).code).toBe(
      "AI_DISCOVERY_DASHBOARD_SOURCE_ATTRIBUTION_INVALID",
    );
  });
});
