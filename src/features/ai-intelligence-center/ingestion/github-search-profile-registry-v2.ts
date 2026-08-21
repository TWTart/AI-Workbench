import "server-only";

import type {
  GithubSearchProfileDefinition,
  GithubSearchProfileRegistryDefinition,
} from "@/features/ai-intelligence-center/ingestion/github-search-profile-contract";

/**
 * Append-only coverage registry contract.
 *
 * V2 deliberately narrows every immutable query to a high-signal repository
 * universe that GitHub Search can enumerate within its 1,000-result ceiling.
 * Each discovery family has a primary query and a non-overwriting supplement;
 * downstream Repository ID deduplication remains authoritative.
 *
 * Do not edit this version after publication. Query, threshold, window, sort,
 * pagination, or supplement changes require a new registry version.
 */
export const GITHUB_AI_SEARCH_PROFILE_REGISTRY_V2_VERSION =
  "github-ai-search-profiles-v2" as const;

const profileDefinitions = [
  {
    id: "llm-primary-v2",
    query: '"large language model" in:name,description,readme',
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
    id: "llm-topic-supplement-v2",
    query: "llm in:name,description,readme",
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
    id: "agent-primary-v2",
    query: '"ai agent" in:name,description,readme',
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
    id: "agentic-ai-supplement-v2",
    query: '"agentic ai" in:name,description,readme',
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
    id: "coding-ai-primary-v2",
    query: '"ai coding" in:name,description,readme',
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
    id: "code-assistant-supplement-v2",
    query: '"code assistant" in:name,description,readme',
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
    id: "image-generation-primary-v2",
    query: '"image generation" in:name,description,readme',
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
    id: "text-to-image-supplement-v2",
    query: '"text to image" in:name,description,readme',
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
    id: "video-generation-primary-v2",
    query: '"video generation" in:name,description,readme',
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
    id: "text-to-video-supplement-v2",
    query: '"text to video" in:name,description,readme',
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
    id: "audio-ai-primary-v2",
    query: '"audio ai" in:name,description,readme',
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
    id: "text-to-speech-supplement-v2",
    query: '"text to speech" in:name,description,readme',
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
    id: "ai-infrastructure-primary-v2",
    query: '"ai infrastructure" in:name,description,readme',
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
    id: "ml-framework-supplement-v2",
    query: '"machine learning framework" in:name,description,readme',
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
    id: "ai-tools-primary-v2",
    query: '"ai tools" in:name,description,readme',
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
    id: "ai-developer-tools-supplement-v2",
    query: '"ai developer tools" in:name,description,readme',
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

export type GithubAiSearchProfileV2Id =
  (typeof profileDefinitions)[number]["id"];

function freezeProfile<ProfileId extends GithubAiSearchProfileV2Id>(
  profile: GithubSearchProfileDefinition<ProfileId>,
) {
  return Object.freeze({
    ...profile,
    timeWindow: Object.freeze({ ...profile.timeWindow }),
  });
}

export const GITHUB_AI_SEARCH_PROFILE_REGISTRY_V2 = Object.freeze({
  version: GITHUB_AI_SEARCH_PROFILE_REGISTRY_V2_VERSION,
  profiles: Object.freeze(profileDefinitions.map(freezeProfile)),
}) satisfies GithubSearchProfileRegistryDefinition<
  typeof GITHUB_AI_SEARCH_PROFILE_REGISTRY_V2_VERSION,
  GithubAiSearchProfileV2Id
>;
