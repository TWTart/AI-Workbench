import "server-only";

import type { GithubAiSearchProfileV3Id } from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry-v3";

export const GITHUB_AI_SEARCH_PROFILE_CLASSIFIER_COMPATIBILITY_V1_VERSION =
  "github-ai-search-profile-classifier-compatibility-v1" as const;

type ClassifierV1ProfileId =
  | "ai-llm"
  | "agent"
  | "coding-ai"
  | "image-generation"
  | "video-ai"
  | "audio-ai"
  | "ai-infrastructure"
  | "ai-tools";

export class GithubSearchProfileClassifierCompatibilityError extends Error {
  readonly code =
    "GITHUB_SEARCH_PROFILE_CLASSIFIER_COMPATIBILITY_INVALID_INPUT" as const;

  constructor() {
    super("GitHub search profile classifier compatibility input is invalid.");
    this.name = "GithubSearchProfileClassifierCompatibilityError";
  }
}

const classifierV1ProfileOrder: readonly ClassifierV1ProfileId[] = [
  "ai-llm",
  "agent",
  "coding-ai",
  "image-generation",
  "video-ai",
  "audio-ai",
  "ai-infrastructure",
  "ai-tools",
];

const classifierSignalByV3Profile = Object.freeze({
  "llm-primary-v3": "ai-llm",
  "llm-topic-supplement-v3": "ai-llm",
  "agent-primary-v3": "agent",
  "agentic-ai-supplement-v3": "agent",
  "coding-ai-primary-v3": "coding-ai",
  "code-assistant-supplement-v3": "coding-ai",
  "image-generation-primary-v3": "image-generation",
  "text-to-image-supplement-v3": "image-generation",
  "video-generation-primary-v3": "video-ai",
  "text-to-video-supplement-v3": "video-ai",
  "audio-ai-primary-v3": "audio-ai",
  "text-to-speech-supplement-v3": "audio-ai",
  "ai-infrastructure-primary-v3": "ai-infrastructure",
  "ml-framework-supplement-v3": "ai-infrastructure",
  "ai-tools-primary-v3": "ai-tools",
  "ai-developer-tools-supplement-v3": "ai-tools",
} as const satisfies Readonly<
  Record<GithubAiSearchProfileV3Id, ClassifierV1ProfileId>
>);

export function mapV3ProfilesToClassifierV1Signals(
  matchedProfileIds: readonly string[],
): readonly ClassifierV1ProfileId[] {
  if (
    !Array.isArray(matchedProfileIds) ||
    matchedProfileIds.length === 0 ||
    new Set(matchedProfileIds).size !== matchedProfileIds.length
  ) {
    throw new GithubSearchProfileClassifierCompatibilityError();
  }

  const mapped = new Set<ClassifierV1ProfileId>();

  for (const profileId of matchedProfileIds) {
    if (!Object.prototype.hasOwnProperty.call(classifierSignalByV3Profile, profileId)) {
      throw new GithubSearchProfileClassifierCompatibilityError();
    }

    mapped.add(
      classifierSignalByV3Profile[
        profileId as GithubAiSearchProfileV3Id
      ],
    );
  }

  return Object.freeze(
    classifierV1ProfileOrder.filter((profileId) => mapped.has(profileId)),
  );
}
