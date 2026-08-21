import "server-only";

import { createHash } from "node:crypto";

import type { AiDiscoveryCategoryId } from "@/features/ai-intelligence-center/intelligence/projection/ai-discovery-category-taxonomy";
import { getGithubSearchProfileRegistry } from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry";
import {
  GITHUB_AI_SOURCE_ADAPTER_V1_VERSION,
  GITHUB_AI_SOURCE_IDENTIFIER,
} from "@/features/ai-intelligence-center/sources/github-source-adapter";
import { GITHUB_AI_SOURCE_ARTIFACT_V1_VERSION } from "@/features/ai-intelligence-center/sources/github-source-artifact";
import type { Json } from "@/lib/supabase/database.types";

export type GithubDashboardSourceAttribution = Readonly<{
  sourceArtifactDigest: string;
  categoriesByRepositoryId: ReadonlyMap<
    number,
    readonly AiDiscoveryCategoryId[]
  >;
}>;

export class GithubDashboardSourceAttributionError extends Error {
  readonly code = "AI_DISCOVERY_DASHBOARD_SOURCE_ATTRIBUTION_INVALID" as const;

  constructor() {
    super("AI Discovery Dashboard Source attribution is invalid.");
    this.name = "GithubDashboardSourceAttributionError";
  }
}

type SourceAttributionInput = Readonly<{
  artifactPayload: Json;
  payloadDigest: string;
  registryVersion: string;
  collectedAt: string;
  candidateCount: number;
  requestedRepositoryIds: readonly number[];
}>;

const digestPattern = /^[a-f0-9]{64}$/;
const categoryOrder: readonly AiDiscoveryCategoryId[] = Object.freeze([
  "agent",
  "llm",
  "coding_ai",
  "image_ai",
  "video_ai",
  "audio_ai",
  "framework",
  "developer_tools",
]);

function invalidInput(): never {
  throw new GithubDashboardSourceAttributionError();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function canonicalJson(value: Json): Json {
  if (Array.isArray(value)) {
    return value.map(canonicalJson);
  }

  if (value !== null && typeof value === "object") {
    const result: { [key: string]: Json | undefined } = {};

    for (const key of Object.keys(value).sort()) {
      const child = value[key];

      if (child !== undefined) {
        result[key] = canonicalJson(child);
      }
    }

    return result;
  }

  return value;
}

function sameInstant(left: unknown, right: string) {
  if (typeof left !== "string") {
    return false;
  }

  const leftEpoch = Date.parse(left);
  const rightEpoch = Date.parse(right);

  return (
    Number.isFinite(leftEpoch) &&
    Number.isFinite(rightEpoch) &&
    leftEpoch === rightEpoch
  );
}

function categoryForProfile(profileId: string): AiDiscoveryCategoryId {
  if (
    profileId === "agent" ||
    profileId.startsWith("agent-") ||
    profileId.startsWith("agentic-ai-")
  ) {
    return "agent";
  }

  if (profileId === "ai-llm" || profileId.startsWith("llm-")) {
    return "llm";
  }

  if (
    profileId === "coding-ai" ||
    profileId.startsWith("coding-ai-") ||
    profileId.startsWith("code-assistant-")
  ) {
    return "coding_ai";
  }

  if (
    profileId === "image-generation" ||
    profileId.startsWith("image-generation-") ||
    profileId.startsWith("text-to-image-")
  ) {
    return "image_ai";
  }

  if (
    profileId === "video-ai" ||
    profileId.startsWith("video-generation-") ||
    profileId.startsWith("text-to-video-")
  ) {
    return "video_ai";
  }

  if (
    profileId === "audio-ai" ||
    profileId.startsWith("audio-ai-") ||
    profileId.startsWith("text-to-speech-")
  ) {
    return "audio_ai";
  }

  if (
    profileId === "ai-infrastructure" ||
    profileId.startsWith("ai-infrastructure-") ||
    profileId.startsWith("ml-framework-")
  ) {
    return "framework";
  }

  if (
    profileId === "ai-tools" ||
    profileId.startsWith("ai-tools-") ||
    profileId.startsWith("ai-developer-tools-")
  ) {
    return "developer_tools";
  }

  return invalidInput();
}

function normalizedCategories(profileIds: readonly string[]) {
  const selected = new Set(
    profileIds.map((profileId) => categoryForProfile(profileId)),
  );

  return Object.freeze(
    categoryOrder.filter((category) => selected.has(category)),
  );
}

export function readGithubDashboardSourceAttribution(
  input: SourceAttributionInput,
): GithubDashboardSourceAttribution {
  try {
    if (
      !isRecord(input) ||
      !isRecord(input.artifactPayload) ||
      !digestPattern.test(input.payloadDigest) ||
      !Number.isSafeInteger(input.candidateCount) ||
      input.candidateCount < 0 ||
      !Array.isArray(input.requestedRepositoryIds) ||
      new Set(input.requestedRepositoryIds).size !==
        input.requestedRepositoryIds.length ||
      input.requestedRepositoryIds.some(
        (repositoryId) =>
          !Number.isSafeInteger(repositoryId) || repositoryId <= 0,
      )
    ) {
      return invalidInput();
    }

    const payload = input.artifactPayload;
    const registry = getGithubSearchProfileRegistry(input.registryVersion);
    const knownProfileIds = new Set<string>(
      registry.profiles.map(({ id }) => id),
    );
    const candidates = payload.candidates;
    const actualDigest = createHash("sha256")
      .update(JSON.stringify(canonicalJson(payload as Json)), "utf8")
      .digest("hex");

    if (
      payload.artifactVersion !== GITHUB_AI_SOURCE_ARTIFACT_V1_VERSION ||
      payload.sourceIdentifier !== GITHUB_AI_SOURCE_IDENTIFIER ||
      payload.sourceVersion !== GITHUB_AI_SOURCE_ADAPTER_V1_VERSION ||
      payload.registryVersion !== input.registryVersion ||
      !sameInstant(payload.collectedAt, input.collectedAt) ||
      !Array.isArray(candidates) ||
      candidates.length !== input.candidateCount ||
      actualDigest !== input.payloadDigest
    ) {
      return invalidInput();
    }

    const requestedIds = new Set(input.requestedRepositoryIds);
    const categoriesByRepositoryId = new Map<
      number,
      readonly AiDiscoveryCategoryId[]
    >();
    const candidateIds = new Set<number>();

    for (const candidate of candidates) {
      if (!isRecord(candidate)) {
        return invalidInput();
      }

      const repositoryId = candidate.githubRepositoryId;
      const matchedProfileIds = candidate.matchedProfileIds;

      if (
        typeof repositoryId !== "number" ||
        !Number.isSafeInteger(repositoryId) ||
        repositoryId <= 0 ||
        candidateIds.has(repositoryId) ||
        !Array.isArray(matchedProfileIds) ||
        matchedProfileIds.length === 0 ||
        new Set(matchedProfileIds).size !== matchedProfileIds.length ||
        matchedProfileIds.some(
          (profileId) =>
            typeof profileId !== "string" ||
            !knownProfileIds.has(profileId),
        )
      ) {
        return invalidInput();
      }

      const profileIds = matchedProfileIds as string[];
      candidateIds.add(repositoryId);

      if (requestedIds.has(repositoryId)) {
        categoriesByRepositoryId.set(
          repositoryId,
          normalizedCategories(profileIds),
        );
      }
    }

    if (
      categoriesByRepositoryId.size !== requestedIds.size ||
      [...requestedIds].some(
        (repositoryId) => !categoriesByRepositoryId.has(repositoryId),
      )
    ) {
      return invalidInput();
    }

    return Object.freeze({
      sourceArtifactDigest: input.payloadDigest,
      categoriesByRepositoryId,
    });
  } catch (error) {
    if (error instanceof GithubDashboardSourceAttributionError) {
      throw error;
    }

    throw new GithubDashboardSourceAttributionError();
  }
}
