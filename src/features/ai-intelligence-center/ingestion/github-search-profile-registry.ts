import "server-only";

import type {
  GithubSearchProfileAcquisitionSelection,
  GithubSearchProfileDefinition,
  GithubSearchProfileRegistryDefinition,
  ResolvedGithubSearchProfile,
} from "@/features/ai-intelligence-center/ingestion/github-search-profile-contract";
import {
  GITHUB_AI_SEARCH_PROFILE_REGISTRY_V1,
  GITHUB_AI_SEARCH_PROFILE_REGISTRY_V1_VERSION,
  type GithubAiSearchProfileV1Id,
} from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry-v1";
import {
  GITHUB_AI_SEARCH_PROFILE_REGISTRY_V2,
  GITHUB_AI_SEARCH_PROFILE_REGISTRY_V2_VERSION,
  type GithubAiSearchProfileV2Id,
} from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry-v2";
import {
  GITHUB_AI_SEARCH_PROFILE_REGISTRY_V3,
  GITHUB_AI_SEARCH_PROFILE_REGISTRY_V3_VERSION,
  type GithubAiSearchProfileV3Id,
} from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry-v3";

export type GithubAiSearchProfileRegistryVersion =
  | typeof GITHUB_AI_SEARCH_PROFILE_REGISTRY_V1_VERSION
  | typeof GITHUB_AI_SEARCH_PROFILE_REGISTRY_V2_VERSION
  | typeof GITHUB_AI_SEARCH_PROFILE_REGISTRY_V3_VERSION;

export type GithubAiSearchProfileId =
  | GithubAiSearchProfileV1Id
  | GithubAiSearchProfileV2Id
  | GithubAiSearchProfileV3Id;

export type GithubSearchProfileRegistryErrorCode =
  | "GITHUB_SEARCH_PROFILE_REGISTRY_CONFIGURATION_ERROR"
  | "GITHUB_SEARCH_PROFILE_REGISTRY_VERSION_NOT_FOUND"
  | "GITHUB_SEARCH_PROFILE_NOT_FOUND";

const registryErrorMessages: Record<
  GithubSearchProfileRegistryErrorCode,
  string
> = {
  GITHUB_SEARCH_PROFILE_REGISTRY_CONFIGURATION_ERROR:
    "GitHub search profile registry configuration is invalid.",
  GITHUB_SEARCH_PROFILE_REGISTRY_VERSION_NOT_FOUND:
    "GitHub search profile registry version was not found.",
  GITHUB_SEARCH_PROFILE_NOT_FOUND: "GitHub search profile was not found.",
};

export class GithubSearchProfileRegistryError extends Error {
  readonly code: GithubSearchProfileRegistryErrorCode;

  constructor(code: GithubSearchProfileRegistryErrorCode) {
    super(registryErrorMessages[code]);
    this.name = "GithubSearchProfileRegistryError";
    this.code = code;
  }
}

export const ACTIVE_GITHUB_AI_SEARCH_PROFILE_REGISTRY_VERSION =
  GITHUB_AI_SEARCH_PROFILE_REGISTRY_V1_VERSION;

const registries = Object.freeze({
  [GITHUB_AI_SEARCH_PROFILE_REGISTRY_V1_VERSION]:
    GITHUB_AI_SEARCH_PROFILE_REGISTRY_V1,
  [GITHUB_AI_SEARCH_PROFILE_REGISTRY_V2_VERSION]:
    GITHUB_AI_SEARCH_PROFILE_REGISTRY_V2,
  [GITHUB_AI_SEARCH_PROFILE_REGISTRY_V3_VERSION]:
    GITHUB_AI_SEARCH_PROFILE_REGISTRY_V3,
});

function requirePositiveInteger(value: number, maximum: number) {
  return Number.isSafeInteger(value) && value > 0 && value <= maximum;
}

function isValidProfileDefinition(
  profile: GithubSearchProfileDefinition,
) {
  return (
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(profile.id) &&
    profile.query === profile.query.trim() &&
    profile.query.length > 0 &&
    profile.query.length <= 256 &&
    Number.isSafeInteger(profile.starsThreshold) &&
    profile.starsThreshold >= 0 &&
    profile.timeWindow.qualifier === "pushed" &&
    requirePositiveInteger(profile.timeWindow.lookbackDays, 3_650) &&
    ["stars", "forks", "help-wanted-issues", "updated"].includes(
      profile.sort,
    ) &&
    ["asc", "desc"].includes(profile.order) &&
    requirePositiveInteger(profile.perPage, 100) &&
    requirePositiveInteger(profile.pageLimit, 10) &&
    requirePositiveInteger(
      profile.resultLimit,
      profile.perPage * profile.pageLimit,
    ) &&
    profile.includeArchived === false &&
    profile.includeForks === false &&
    Object.isFrozen(profile) &&
    Object.isFrozen(profile.timeWindow)
  );
}

function validateRegistry(
  registry: GithubSearchProfileRegistryDefinition,
) {
  const profileIds = new Set<string>();

  if (
    !/^github-ai-search-profiles-v[1-9][0-9]*$/.test(registry.version) ||
    registry.profiles.length === 0 ||
    !Object.isFrozen(registry) ||
    !Object.isFrozen(registry.profiles)
  ) {
    throw new GithubSearchProfileRegistryError(
      "GITHUB_SEARCH_PROFILE_REGISTRY_CONFIGURATION_ERROR",
    );
  }

  for (const profile of registry.profiles) {
    if (!isValidProfileDefinition(profile) || profileIds.has(profile.id)) {
      throw new GithubSearchProfileRegistryError(
        "GITHUB_SEARCH_PROFILE_REGISTRY_CONFIGURATION_ERROR",
      );
    }

    profileIds.add(profile.id);
  }
}

validateRegistry(GITHUB_AI_SEARCH_PROFILE_REGISTRY_V1);
validateRegistry(GITHUB_AI_SEARCH_PROFILE_REGISTRY_V2);
validateRegistry(GITHUB_AI_SEARCH_PROFILE_REGISTRY_V3);

function validateProfileIdsAreAppendOnly() {
  const publishedProfileIds = new Set<string>();

  for (const registry of Object.values(registries)) {
    for (const profile of registry.profiles) {
      if (publishedProfileIds.has(profile.id)) {
        throw new GithubSearchProfileRegistryError(
          "GITHUB_SEARCH_PROFILE_REGISTRY_CONFIGURATION_ERROR",
        );
      }

      publishedProfileIds.add(profile.id);
    }
  }
}

validateProfileIdsAreAppendOnly();

export function getGithubSearchProfileRegistry(
  version: string = ACTIVE_GITHUB_AI_SEARCH_PROFILE_REGISTRY_VERSION,
): GithubSearchProfileRegistryDefinition<
  GithubAiSearchProfileRegistryVersion,
  GithubAiSearchProfileId
> {
  if (!Object.prototype.hasOwnProperty.call(registries, version)) {
    throw new GithubSearchProfileRegistryError(
      "GITHUB_SEARCH_PROFILE_REGISTRY_VERSION_NOT_FOUND",
    );
  }

  return registries[version as GithubAiSearchProfileRegistryVersion];
}

function normalizeScheduledFor(value: string) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new GithubSearchProfileRegistryError(
      "GITHUB_SEARCH_PROFILE_REGISTRY_CONFIGURATION_ERROR",
    );
  }

  const scheduledFor = new Date(value);

  if (!Number.isFinite(scheduledFor.getTime())) {
    throw new GithubSearchProfileRegistryError(
      "GITHUB_SEARCH_PROFILE_REGISTRY_CONFIGURATION_ERROR",
    );
  }

  return scheduledFor.toISOString();
}

function resolvePushedAfter(scheduledFor: string, lookbackDays: number) {
  const pushedAfter = new Date(scheduledFor);
  pushedAfter.setUTCDate(pushedAfter.getUTCDate() - lookbackDays);
  return pushedAfter.toISOString().slice(0, 10);
}

function resolveProfile(
  profile: GithubSearchProfileDefinition<GithubAiSearchProfileId>,
  scheduledFor: string,
): ResolvedGithubSearchProfile<GithubAiSearchProfileId> {
  const pushedAfter = resolvePushedAfter(
    scheduledFor,
    profile.timeWindow.lookbackDays,
  );
  return Object.freeze({
    id: profile.id,
    query: [
      profile.query,
      `stars:>=${profile.starsThreshold}`,
      `${profile.timeWindow.qualifier}:>=${pushedAfter}`,
      "archived:false",
      "fork:false",
    ].join(" "),
    sort: profile.sort,
    order: profile.order,
    perPage: profile.perPage,
    pageLimit: profile.pageLimit,
    resultLimit: profile.resultLimit,
  });
}

export function resolveGithubSearchProfileAcquisition(
  input: Readonly<{
    scheduledFor: string;
    registryVersion?: string;
    profileIds?: readonly string[];
  }>,
): GithubSearchProfileAcquisitionSelection<
  GithubAiSearchProfileRegistryVersion,
  GithubAiSearchProfileId
> {
  const registry = getGithubSearchProfileRegistry(input.registryVersion);
  const scheduledFor = normalizeScheduledFor(input.scheduledFor);
  const requestedProfileIds = input.profileIds
    ? new Set(input.profileIds)
    : null;

  if (
    requestedProfileIds !== null &&
    (requestedProfileIds.size === 0 ||
      requestedProfileIds.size !== input.profileIds?.length)
  ) {
    throw new GithubSearchProfileRegistryError(
      "GITHUB_SEARCH_PROFILE_REGISTRY_CONFIGURATION_ERROR",
    );
  }

  if (requestedProfileIds !== null) {
    const knownProfileIds = new Set(
      registry.profiles.map((profile) => profile.id),
    );

    for (const profileId of requestedProfileIds) {
      if (!knownProfileIds.has(profileId as GithubAiSearchProfileId)) {
        throw new GithubSearchProfileRegistryError(
          "GITHUB_SEARCH_PROFILE_NOT_FOUND",
        );
      }
    }
  }

  const profiles = registry.profiles
    .filter(
      (profile) =>
        requestedProfileIds === null || requestedProfileIds.has(profile.id),
    )
    .map((profile) => resolveProfile(profile, scheduledFor));

  return Object.freeze({
    registryVersion: registry.version,
    scheduledFor,
    profiles: Object.freeze(profiles),
  });
}

export type {
  GithubSearchProfileAcquisitionSelection,
  GithubSearchProfileDefinition,
  GithubSearchProfileRegistryDefinition,
  ResolvedGithubSearchProfile,
} from "@/features/ai-intelligence-center/ingestion/github-search-profile-contract";
