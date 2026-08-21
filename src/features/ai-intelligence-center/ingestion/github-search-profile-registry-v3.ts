import "server-only";

import type {
  GithubSearchProfileDefinition,
  GithubSearchProfileRegistryDefinition,
} from "@/features/ai-intelligence-center/ingestion/github-search-profile-contract";

/**
 * Append-only coverage registry contract.
 *
 * V3 deliberately narrows every immutable query to a high-signal repository
 * universe that GitHub Search can enumerate within its 1,000-result ceiling.
 * Each discovery family has a high-signal name/description primary query and a non-overwriting supplement;
 * downstream Repository ID deduplication remains authoritative.
 *
 * Do not edit this version after publication. Query, threshold, window, sort,
 * pagination, or supplement changes require a new registry version.
 */
export const GITHUB_AI_SEARCH_PROFILE_REGISTRY_V3_VERSION =
  "github-ai-search-profiles-v3" as const;

const profileDefinitions = [
  {
    id: "llm-primary-v3",
    query: '"large language model" in:name,description',
    starsThreshold: 1_500,
    timeWindow: {
      qualifier: "pushed",
      lookbackDays: 365,
    },
    sort: "updated",
    order: "desc",
    perPage: 100,
    pageLimit: 10,
    resultLimit: 1_000,
    includeArchived: false,
    includeForks: false,
  },
  {
    id: "llm-topic-supplement-v3",
    query: "llm in:name,description",
    starsThreshold: 10_000,
    timeWindow: {
      qualifier: "pushed",
      lookbackDays: 365,
    },
    sort: "updated",
    order: "desc",
    perPage: 100,
    pageLimit: 10,
    resultLimit: 1_000,
    includeArchived: false,
    includeForks: false,
  },
  {
    id: "agent-primary-v3",
    query: '"ai agent" in:name,description',
    starsThreshold: 7_500,
    timeWindow: {
      qualifier: "pushed",
      lookbackDays: 365,
    },
    sort: "updated",
    order: "desc",
    perPage: 100,
    pageLimit: 10,
    resultLimit: 1_000,
    includeArchived: false,
    includeForks: false,
  },
  {
    id: "agentic-ai-supplement-v3",
    query: '"agentic ai" in:name,description',
    starsThreshold: 1_000,
    timeWindow: {
      qualifier: "pushed",
      lookbackDays: 365,
    },
    sort: "updated",
    order: "desc",
    perPage: 100,
    pageLimit: 10,
    resultLimit: 1_000,
    includeArchived: false,
    includeForks: false,
  },
  {
    id: "coding-ai-primary-v3",
    query: '"ai coding" in:name,description',
    starsThreshold: 1_500,
    timeWindow: {
      qualifier: "pushed",
      lookbackDays: 365,
    },
    sort: "updated",
    order: "desc",
    perPage: 100,
    pageLimit: 10,
    resultLimit: 1_000,
    includeArchived: false,
    includeForks: false,
  },
  {
    id: "code-assistant-supplement-v3",
    query: '"code assistant" in:name,description',
    starsThreshold: 1_000,
    timeWindow: {
      qualifier: "pushed",
      lookbackDays: 365,
    },
    sort: "updated",
    order: "desc",
    perPage: 100,
    pageLimit: 10,
    resultLimit: 1_000,
    includeArchived: false,
    includeForks: false,
  },
  {
    id: "image-generation-primary-v3",
    query: '"image generation" in:name,description',
    starsThreshold: 750,
    timeWindow: {
      qualifier: "pushed",
      lookbackDays: 365,
    },
    sort: "updated",
    order: "desc",
    perPage: 100,
    pageLimit: 10,
    resultLimit: 1_000,
    includeArchived: false,
    includeForks: false,
  },
  {
    id: "text-to-image-supplement-v3",
    query: '"text to image" in:name,description',
    starsThreshold: 1_000,
    timeWindow: {
      qualifier: "pushed",
      lookbackDays: 365,
    },
    sort: "updated",
    order: "desc",
    perPage: 100,
    pageLimit: 10,
    resultLimit: 1_000,
    includeArchived: false,
    includeForks: false,
  },
  {
    id: "video-generation-primary-v3",
    query: '"video generation" in:name,description',
    starsThreshold: 400,
    timeWindow: {
      qualifier: "pushed",
      lookbackDays: 365,
    },
    sort: "updated",
    order: "desc",
    perPage: 100,
    pageLimit: 10,
    resultLimit: 1_000,
    includeArchived: false,
    includeForks: false,
  },
  {
    id: "text-to-video-supplement-v3",
    query: '"text to video" in:name,description',
    starsThreshold: 500,
    timeWindow: {
      qualifier: "pushed",
      lookbackDays: 365,
    },
    sort: "updated",
    order: "desc",
    perPage: 100,
    pageLimit: 10,
    resultLimit: 1_000,
    includeArchived: false,
    includeForks: false,
  },
  {
    id: "audio-ai-primary-v3",
    query: '"audio ai" in:name,description',
    starsThreshold: 50,
    timeWindow: {
      qualifier: "pushed",
      lookbackDays: 365,
    },
    sort: "updated",
    order: "desc",
    perPage: 100,
    pageLimit: 10,
    resultLimit: 1_000,
    includeArchived: false,
    includeForks: false,
  },
  {
    id: "text-to-speech-supplement-v3",
    query: '"text to speech" in:name,description',
    starsThreshold: 500,
    timeWindow: {
      qualifier: "pushed",
      lookbackDays: 365,
    },
    sort: "updated",
    order: "desc",
    perPage: 100,
    pageLimit: 10,
    resultLimit: 1_000,
    includeArchived: false,
    includeForks: false,
  },
  {
    id: "ai-infrastructure-primary-v3",
    query: '"ai infrastructure" in:name,description',
    starsThreshold: 50,
    timeWindow: {
      qualifier: "pushed",
      lookbackDays: 365,
    },
    sort: "updated",
    order: "desc",
    perPage: 100,
    pageLimit: 10,
    resultLimit: 1_000,
    includeArchived: false,
    includeForks: false,
  },
  {
    id: "ml-framework-supplement-v3",
    query: '"machine learning framework" in:name,description',
    starsThreshold: 500,
    timeWindow: {
      qualifier: "pushed",
      lookbackDays: 365,
    },
    sort: "updated",
    order: "desc",
    perPage: 100,
    pageLimit: 10,
    resultLimit: 1_000,
    includeArchived: false,
    includeForks: false,
  },
  {
    id: "ai-tools-primary-v3",
    query: '"ai tools" in:name,description',
    starsThreshold: 750,
    timeWindow: {
      qualifier: "pushed",
      lookbackDays: 365,
    },
    sort: "updated",
    order: "desc",
    perPage: 100,
    pageLimit: 10,
    resultLimit: 1_000,
    includeArchived: false,
    includeForks: false,
  },
  {
    id: "ai-developer-tools-supplement-v3",
    query: '"ai developer tools" in:name,description',
    starsThreshold: 250,
    timeWindow: {
      qualifier: "pushed",
      lookbackDays: 365,
    },
    sort: "updated",
    order: "desc",
    perPage: 100,
    pageLimit: 10,
    resultLimit: 1_000,
    includeArchived: false,
    includeForks: false,
  },
] as const satisfies readonly GithubSearchProfileDefinition[];

export type GithubAiSearchProfileV3Id =
  (typeof profileDefinitions)[number]["id"];

function freezeProfile<ProfileId extends GithubAiSearchProfileV3Id>(
  profile: GithubSearchProfileDefinition<ProfileId>,
) {
  return Object.freeze({
    ...profile,
    timeWindow: Object.freeze({ ...profile.timeWindow }),
  });
}

export const GITHUB_AI_SEARCH_PROFILE_REGISTRY_V3 = Object.freeze({
  version: GITHUB_AI_SEARCH_PROFILE_REGISTRY_V3_VERSION,
  profiles: Object.freeze(profileDefinitions.map(freezeProfile)),
}) satisfies GithubSearchProfileRegistryDefinition<
  typeof GITHUB_AI_SEARCH_PROFILE_REGISTRY_V3_VERSION,
  GithubAiSearchProfileV3Id
>;
