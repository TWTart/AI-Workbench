import "server-only";

import type {
  GithubSearchProfileDefinition,
  GithubSearchProfileRegistryDefinition,
} from "@/features/ai-intelligence-center/ingestion/github-search-profile-contract";

/**
 * Append-only registry contract:
 *
 * This published version is an immutable acquisition definition. Do not edit
 * its profiles or reuse one of its profile IDs with different semantics.
 * Query, thresholds, windows, sorting, and limits must evolve in a new
 * registry version instead.
 */
export const GITHUB_AI_SEARCH_PROFILE_REGISTRY_V1_VERSION =
  "github-ai-search-profiles-v1" as const;

const profileDefinitions = [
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
] as const satisfies readonly GithubSearchProfileDefinition[];

export type GithubAiSearchProfileV1Id =
  (typeof profileDefinitions)[number]["id"];

function freezeProfile<ProfileId extends GithubAiSearchProfileV1Id>(
  profile: GithubSearchProfileDefinition<ProfileId>,
) {
  return Object.freeze({
    ...profile,
    timeWindow: Object.freeze({ ...profile.timeWindow }),
  });
}

export const GITHUB_AI_SEARCH_PROFILE_REGISTRY_V1 = Object.freeze({
  version: GITHUB_AI_SEARCH_PROFILE_REGISTRY_V1_VERSION,
  profiles: Object.freeze(profileDefinitions.map(freezeProfile)),
}) satisfies GithubSearchProfileRegistryDefinition<
  typeof GITHUB_AI_SEARCH_PROFILE_REGISTRY_V1_VERSION,
  GithubAiSearchProfileV1Id
>;
