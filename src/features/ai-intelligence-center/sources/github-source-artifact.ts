import "server-only";

import { createHash } from "node:crypto";

import {
  getGithubSearchProfileRegistry,
  type GithubAiSearchProfileRegistryVersion,
} from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry";
import {
  GITHUB_AI_SOURCE_ADAPTER_V1_VERSION,
  GITHUB_AI_SOURCE_IDENTIFIER,
  type GithubSourceAdapterResult,
} from "@/features/ai-intelligence-center/sources/github-source-adapter";
import type { Json } from "@/lib/supabase/database.types";

export const GITHUB_AI_SOURCE_ARTIFACT_V1_VERSION =
  "github-ai-source-artifact-v1" as const;
export const GITHUB_AI_SOURCE_ARTIFACT_MAX_SERIALIZED_BYTES =
  16 * 1024 * 1024;

export type GithubAiSourceArtifact = Readonly<{
  artifactVersion: typeof GITHUB_AI_SOURCE_ARTIFACT_V1_VERSION;
  sourceIdentifier: typeof GITHUB_AI_SOURCE_IDENTIFIER;
  sourceVersion: typeof GITHUB_AI_SOURCE_ADAPTER_V1_VERSION;
  registryVersion: GithubAiSearchProfileRegistryVersion;
  collectedAt: string;
  executionContextReference: string;
  coverageStatus: "complete" | "partial";
  candidateCount: number;
  payloadDigest: string;
  acquisitionMetadata: Json;
  artifactPayload: Json;
  serializedBytes: number;
}>;

export type GithubAiSourceArtifactErrorCode =
  | "GITHUB_AI_SOURCE_ARTIFACT_INVALID_INPUT"
  | "GITHUB_AI_SOURCE_ARTIFACT_CAPACITY_EXCEEDED";

const errorMessages: Record<GithubAiSourceArtifactErrorCode, string> = {
  GITHUB_AI_SOURCE_ARTIFACT_INVALID_INPUT:
    "GitHub AI Source Artifact input is invalid.",
  GITHUB_AI_SOURCE_ARTIFACT_CAPACITY_EXCEEDED:
    "GitHub AI Source Artifact exceeds the capacity boundary.",
};

export class GithubAiSourceArtifactError extends Error {
  readonly code: GithubAiSourceArtifactErrorCode;

  constructor(code: GithubAiSourceArtifactErrorCode) {
    super(errorMessages[code]);
    this.name = "GithubAiSourceArtifactError";
    this.code = code;
  }
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const maximumCandidates = 100_000;

function invalidInput(): never {
  throw new GithubAiSourceArtifactError(
    "GITHUB_AI_SOURCE_ARTIFACT_INVALID_INPUT",
  );
}

function requireNonNegativeInteger(value: unknown) {
  if (!Number.isSafeInteger(value) || (value as number) < 0) {
    invalidInput();
  }

  return value as number;
}

function requirePositiveInteger(value: unknown) {
  const integer = requireNonNegativeInteger(value);

  if (integer === 0) {
    invalidInput();
  }

  return integer;
}

function requireTimestamp(value: unknown) {
  if (typeof value !== "string") {
    return invalidInput();
  }

  const epoch = Date.parse(value);

  if (!Number.isFinite(epoch) || new Date(epoch).toISOString() !== value) {
    return invalidInput();
  }

  return value;
}

function canonicalize(value: unknown): Json {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return value;
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      return invalidInput();
    }

    return Object.is(value, -0) ? 0 : value;
  }

  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }

  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const result: { [key: string]: Json | undefined } = {};

    for (const key of Object.keys(record).sort()) {
      if (record[key] === undefined) {
        return invalidInput();
      }

      result[key] = canonicalize(record[key]);
    }

    return result;
  }

  return invalidInput();
}

function canonicalStringify(value: unknown) {
  return JSON.stringify(canonicalize(value));
}

function copyRateLimit(
  value: GithubSourceAdapterResult["rateLimitSnapshot"],
) {
  if (value === null) {
    return null;
  }

  return {
    limit: value.limit,
    remaining: value.remaining,
    used: value.used,
    resetAt: value.resetAt,
    resource: value.resource,
    retryAfterSeconds: value.retryAfterSeconds,
  };
}

function validateSourceEnvelope(source: GithubSourceAdapterResult) {
  if (
    typeof source !== "object" ||
    source === null ||
    source.sourceIdentifier !== GITHUB_AI_SOURCE_IDENTIFIER ||
    source.sourceAdapterVersion !== GITHUB_AI_SOURCE_ADAPTER_V1_VERSION ||
    !uuidPattern.test(source.executionMetadata.executionId)
  ) {
    return invalidInput();
  }

  const registry = getGithubSearchProfileRegistry(source.registryVersion);
  const knownProfileIds = new Set(registry.profiles.map(({ id }) => id));
  const scheduledFor = requireTimestamp(source.analysisContext.scheduledFor);
  const analysisAt = requireTimestamp(source.analysisContext.analysisAt);
  const candidateCount = source.repositoryCandidates.length;
  const profileIds = new Set(source.profiles.map(({ profileId }) => profileId));

  if (
    scheduledFor !== analysisAt ||
    source.analysisContext.analysisDate !== analysisAt.slice(0, 10) ||
    candidateCount > maximumCandidates ||
    requireNonNegativeInteger(
      source.acquisitionSummary.uniqueRepositoriesCount,
    ) !== candidateCount ||
    source.acquisitionSummary.outcome !==
      (source.coverageStatus === "complete" ? "succeeded" : "partial") ||
    source.safeStatistics.registryVersion !== source.registryVersion ||
    source.safeStatistics.uniqueRepositoriesCount !== candidateCount ||
    source.safeStatistics.profilesAttempted !==
      source.acquisitionSummary.profilesAttempted ||
    source.safeStatistics.profilesCompleted !==
      source.acquisitionSummary.profilesCompleted ||
    source.safeStatistics.pagesRequested !==
      source.acquisitionSummary.pagesRequested ||
    source.safeStatistics.candidatesCount !==
      source.acquisitionSummary.candidatesCount ||
    source.safeStatistics.duplicateRepositoriesCount !==
      source.acquisitionSummary.duplicateRepositoriesCount ||
    source.profiles.length !== source.acquisitionSummary.profilesAttempted ||
    profileIds.size !== source.profiles.length ||
    source.profiles.reduce(
      (total, profile) => total + profile.pagesRequested,
      0,
    ) !== source.acquisitionSummary.pagesRequested ||
    source.profiles.reduce(
      (total, profile) => total + profile.candidatesCount,
      0,
    ) !== source.acquisitionSummary.candidatesCount ||
    source.acquisitionSummary.candidatesCount - candidateCount !==
      source.acquisitionSummary.duplicateRepositoriesCount ||
    source.acquisitionSummary.profilesCompleted >
      source.acquisitionSummary.profilesAttempted ||
    (source.coverageStatus === "complete" &&
      source.coverageIncompleteReasons.length !== 0) ||
    (source.coverageStatus === "partial" &&
      source.coverageIncompleteReasons.length === 0) ||
    JSON.stringify(copyRateLimit(source.rateLimitSnapshot)) !==
      JSON.stringify(copyRateLimit(source.safeStatistics.rateLimit))
  ) {
    return invalidInput();
  }

  const repositoryIds = new Set<number>();

  for (const profile of source.profiles) {
    if (
      !knownProfileIds.has(profile.profileId) ||
      !Number.isSafeInteger(profile.pagesRequested) ||
      profile.pagesRequested < 0 ||
      !Number.isSafeInteger(profile.candidatesCount) ||
      profile.candidatesCount < 0
    ) {
      return invalidInput();
    }
  }

  for (const candidate of source.repositoryCandidates) {
    if (
      !Number.isSafeInteger(candidate.githubRepositoryId) ||
      candidate.githubRepositoryId <= 0 ||
      repositoryIds.has(candidate.githubRepositoryId) ||
      candidate.repository.githubRepositoryId !== candidate.githubRepositoryId ||
      candidate.currentMetrics.githubRepositoryId !==
        candidate.githubRepositoryId ||
      candidate.currentMetrics.observedAt !== analysisAt ||
      requireNonNegativeInteger(candidate.currentMetrics.stars) < 0 ||
      requireNonNegativeInteger(candidate.currentMetrics.forks) < 0 ||
      requireNonNegativeInteger(candidate.currentMetrics.openIssues) < 0 ||
      candidate.matchedProfileIds.length === 0 ||
      new Set(candidate.matchedProfileIds).size !==
        candidate.matchedProfileIds.length ||
      candidate.matchedProfileIds.some(
        (profileId) => !knownProfileIds.has(profileId),
      ) ||
      !knownProfileIds.has(candidate.selectedFrom.profileId) ||
      requirePositiveInteger(candidate.selectedFrom.page) < 1 ||
      requirePositiveInteger(candidate.selectedFrom.itemOrder) < 1 ||
      candidate.attributions.length === 0 ||
      candidate.attributions.some(
        (attribution) =>
          !knownProfileIds.has(attribution.profileId) ||
          !Number.isSafeInteger(attribution.page) ||
          attribution.page < 1 ||
          !Number.isSafeInteger(attribution.itemOrder) ||
          attribution.itemOrder < 1,
      )
    ) {
      return invalidInput();
    }

    repositoryIds.add(candidate.githubRepositoryId);
  }

  return {
    analysisAt,
    candidateCount,
    executionContextReference:
      source.executionMetadata.executionId.toLowerCase(),
  };
}

function acquisitionMetadata(
  source: GithubSourceAdapterResult,
  executionContextReference: string,
): Json {
  return canonicalize({
    analysisContext: {
      scheduledFor: source.analysisContext.scheduledFor,
      analysisAt: source.analysisContext.analysisAt,
      analysisDate: source.analysisContext.analysisDate,
    },
    executionContextReference,
    acquisitionSummary: source.acquisitionSummary,
    coverageStatus: source.coverageStatus,
    coverageIncompleteReasons: source.coverageIncompleteReasons,
    profiles: source.profiles,
    rateLimitSnapshot: copyRateLimit(source.rateLimitSnapshot),
    safeStatistics: {
      ...source.safeStatistics,
      rateLimit: copyRateLimit(source.safeStatistics.rateLimit),
    },
  });
}

function candidatePayload(source: GithubSourceAdapterResult): Json {
  return canonicalize(
    source.repositoryCandidates.map((candidate) => ({
      githubRepositoryId: candidate.githubRepositoryId,
      repository: {
        ...candidate.repository,
        githubTopics: [...candidate.repository.githubTopics],
      },
      currentMetrics: candidate.currentMetrics,
      selectedFrom: candidate.selectedFrom,
      matchedProfileIds: [...candidate.matchedProfileIds],
      attributions: candidate.attributions,
    })),
  );
}

export function createGithubAiSourceArtifact(
  source: GithubSourceAdapterResult,
): GithubAiSourceArtifact {
  try {
    const { analysisAt, candidateCount, executionContextReference } =
      validateSourceEnvelope(source);
    const metadata = acquisitionMetadata(source, executionContextReference);
    const payload = canonicalize({
      artifactVersion: GITHUB_AI_SOURCE_ARTIFACT_V1_VERSION,
      sourceIdentifier: GITHUB_AI_SOURCE_IDENTIFIER,
      sourceVersion: GITHUB_AI_SOURCE_ADAPTER_V1_VERSION,
      registryVersion: source.registryVersion,
      collectedAt: analysisAt,
      executionContextReference,
      acquisitionMetadata: metadata,
      candidates: candidatePayload(source),
    });
    const serialized = canonicalStringify(payload);
    const serializedBytes = Buffer.byteLength(serialized, "utf8");

    if (serializedBytes > GITHUB_AI_SOURCE_ARTIFACT_MAX_SERIALIZED_BYTES) {
      throw new GithubAiSourceArtifactError(
        "GITHUB_AI_SOURCE_ARTIFACT_CAPACITY_EXCEEDED",
      );
    }

    return Object.freeze({
      artifactVersion: GITHUB_AI_SOURCE_ARTIFACT_V1_VERSION,
      sourceIdentifier: GITHUB_AI_SOURCE_IDENTIFIER,
      sourceVersion: GITHUB_AI_SOURCE_ADAPTER_V1_VERSION,
      registryVersion: source.registryVersion,
      collectedAt: analysisAt,
      executionContextReference,
      coverageStatus: source.coverageStatus,
      candidateCount,
      payloadDigest: createHash("sha256")
        .update(serialized, "utf8")
        .digest("hex"),
      acquisitionMetadata: metadata,
      artifactPayload: payload,
      serializedBytes,
    });
  } catch (error) {
    if (error instanceof GithubAiSourceArtifactError) {
      throw error;
    }

    throw new GithubAiSourceArtifactError(
      "GITHUB_AI_SOURCE_ARTIFACT_INVALID_INPUT",
    );
  }
}
