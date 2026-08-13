import "server-only";

export const AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION =
  "ai-discovery-category-projection-taxonomy-v1" as const;
export const AI_DISCOVERY_CATEGORY_CLASSIFIER_V1_VERSION =
  "ai-discovery-category-classifier-v1" as const;
export const AI_DISCOVERY_CATEGORY_PROJECTION_V1_VERSION =
  "ai-discovery-category-projection-v1" as const;

export const AI_DISCOVERY_CATEGORY_IDS = Object.freeze([
  "agent",
  "llm",
  "coding_ai",
  "image_ai",
  "video_ai",
  "audio_ai",
  "framework",
  "developer_tools",
] as const);

export type AiDiscoveryCategoryId =
  (typeof AI_DISCOVERY_CATEGORY_IDS)[number];

export type AiDiscoveryCategorySignal =
  | "repository-name"
  | "description"
  | "github-topic"
  | "language"
  | "metadata";

export type AiDiscoveryCategoryRule = Readonly<{
  ruleId: string;
  categoryId: AiDiscoveryCategoryId;
  signal: AiDiscoveryCategorySignal;
  matcher: "contains-phrase" | "exact";
  terms: readonly string[];
  weight: number;
  corroboratingOnly: boolean;
}>;

export type AiDiscoveryCategoryDefinition = Readonly<{
  categoryId: AiDiscoveryCategoryId;
  categoryName: string;
  description: string;
  registryOrder: number;
  taxonomyVersion: typeof AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION;
  rules: readonly AiDiscoveryCategoryRule[];
}>;

export type AiDiscoveryCategoryTaxonomy = Readonly<{
  taxonomyVersion: typeof AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION;
  classifierVersion: typeof AI_DISCOVERY_CATEGORY_CLASSIFIER_V1_VERSION;
  projectionVersion: typeof AI_DISCOVERY_CATEGORY_PROJECTION_V1_VERSION;
  normalizationVersion: "unicode-nfkc-lowercase-separators-to-space-v1";
  membershipThreshold: 0.55;
  strongConfidenceThreshold: 0.75;
  maximumConfidence: 1;
  maximumMatchedRulesPerCategory: 16;
  categories: readonly AiDiscoveryCategoryDefinition[];
}>;

export class AiDiscoveryCategoryTaxonomyError extends Error {
  readonly code = "AI_DISCOVERY_CATEGORY_TAXONOMY_INVALID_VERSION" as const;

  constructor() {
    super("AI Discovery category Taxonomy version is not supported.");
    this.name = "AiDiscoveryCategoryTaxonomyError";
  }
}

type RuleInput = Omit<AiDiscoveryCategoryRule, "categoryId">;

function defineRule(
  categoryId: AiDiscoveryCategoryId,
  rule: RuleInput,
): AiDiscoveryCategoryRule {
  return Object.freeze({
    ...rule,
    categoryId,
    terms: Object.freeze([...rule.terms]),
  });
}

function defineCategory(input: {
  categoryId: AiDiscoveryCategoryId;
  categoryName: string;
  description: string;
  registryOrder: number;
  rules: readonly RuleInput[];
}): AiDiscoveryCategoryDefinition {
  return Object.freeze({
    categoryId: input.categoryId,
    categoryName: input.categoryName,
    description: input.description,
    registryOrder: input.registryOrder,
    taxonomyVersion:
      AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION,
    rules: Object.freeze(
      input.rules.map((rule) => defineRule(input.categoryId, rule)),
    ),
  });
}

function standardRules(
  categoryId: AiDiscoveryCategoryId,
  terms: Readonly<{
    repositoryName: readonly string[];
    description: readonly string[];
    topics: readonly string[];
    metadata: readonly string[];
    languages?: readonly string[];
  }>,
): readonly RuleInput[] {
  return Object.freeze([
    {
      ruleId: `${categoryId}.repository-name.v1`,
      signal: "repository-name",
      matcher: "contains-phrase",
      terms: terms.repositoryName,
      weight: 0.45,
      corroboratingOnly: false,
    },
    {
      ruleId: `${categoryId}.description.v1`,
      signal: "description",
      matcher: "contains-phrase",
      terms: terms.description,
      weight: 0.3,
      corroboratingOnly: false,
    },
    {
      ruleId: `${categoryId}.github-topic.v1`,
      signal: "github-topic",
      matcher: "exact",
      terms: terms.topics,
      weight: 0.4,
      corroboratingOnly: false,
    },
    {
      ruleId: `${categoryId}.metadata.v1`,
      signal: "metadata",
      matcher: "exact",
      terms: terms.metadata,
      weight: 0.25,
      corroboratingOnly: false,
    },
    ...(terms.languages && terms.languages.length > 0
      ? [
          {
            ruleId: `${categoryId}.language.v1`,
            signal: "language" as const,
            matcher: "exact" as const,
            terms: terms.languages,
            weight: 0.1,
            corroboratingOnly: true,
          },
        ]
      : []),
  ]);
}

const categories = Object.freeze([
  defineCategory({
    categoryId: "agent",
    categoryName: "AI Agent",
    description:
      "Autonomous agents, multi-agent systems, agent runtimes, and agent-oriented applications.",
    registryOrder: 0,
    rules: standardRules("agent", {
      repositoryName: [
        "ai agent",
        "autonomous agent",
        "multi agent",
        "agent runtime",
        "agentic workflow",
      ],
      description: [
        "ai agent",
        "autonomous agent",
        "multi agent",
        "agent runtime",
        "agentic workflow",
      ],
      topics: [
        "ai-agent",
        "autonomous-agents",
        "multi-agent",
        "agent-runtime",
        "agentic-ai",
      ],
      metadata: ["agent", "agent-runtime", "agentic-workflow"],
    }),
  }),
  defineCategory({
    categoryId: "llm",
    categoryName: "LLM",
    description:
      "Large language models, LLM inference, serving, fine-tuning, and evaluation.",
    registryOrder: 1,
    rules: standardRules("llm", {
      repositoryName: [
        "large language model",
        "llm inference",
        "llm serving",
        "llm fine tuning",
      ],
      description: [
        "large language model",
        "llm inference",
        "llm serving",
        "transformer language model",
        "llm fine tuning",
      ],
      topics: [
        "large-language-models",
        "llm",
        "llm-inference",
        "llm-serving",
        "llm-fine-tuning",
      ],
      metadata: ["llm", "llm-inference", "llm-serving"],
      languages: ["python", "c++", "rust"],
    }),
  }),
  defineCategory({
    categoryId: "coding_ai",
    categoryName: "Coding AI",
    description:
      "Code generation, coding agents, IDE assistants, code review, and programming copilots.",
    registryOrder: 2,
    rules: standardRules("coding_ai", {
      repositoryName: [
        "code generation",
        "coding agent",
        "code assistant",
        "ai coding",
        "programming assistant",
      ],
      description: [
        "code generation",
        "coding agent",
        "code assistant",
        "ai coding",
        "programming assistant",
      ],
      topics: [
        "ai-coding",
        "code-generation",
        "coding-agent",
        "code-assistant",
        "copilot",
      ],
      metadata: ["coding-ai", "code-generation", "code-assistant"],
      languages: ["typescript", "python", "rust", "go"],
    }),
  }),
  defineCategory({
    categoryId: "image_ai",
    categoryName: "Image AI",
    description:
      "Image generation, diffusion, image editing, and visual generation workflows.",
    registryOrder: 3,
    rules: standardRules("image_ai", {
      repositoryName: [
        "image generation",
        "text to image",
        "stable diffusion",
        "image diffusion",
      ],
      description: [
        "image generation",
        "text to image",
        "stable diffusion",
        "image diffusion",
        "generative image",
      ],
      topics: [
        "image-generation",
        "text-to-image",
        "stable-diffusion",
        "image-diffusion",
        "comfyui",
      ],
      metadata: ["image-ai", "image-generation", "stable-diffusion"],
      languages: ["python"],
    }),
  }),
  defineCategory({
    categoryId: "video_ai",
    categoryName: "Video AI",
    description:
      "Video generation, text-to-video, video diffusion, and AI video production models.",
    registryOrder: 4,
    rules: standardRules("video_ai", {
      repositoryName: [
        "video generation",
        "text to video",
        "video diffusion",
        "generative video",
      ],
      description: [
        "video generation",
        "text to video",
        "video diffusion",
        "generative video",
        "ai video",
      ],
      topics: [
        "video-generation",
        "text-to-video",
        "video-diffusion",
        "generative-video",
        "ai-video",
      ],
      metadata: ["video-ai", "video-generation", "text-to-video"],
      languages: ["python"],
    }),
  }),
  defineCategory({
    categoryId: "audio_ai",
    categoryName: "Audio AI",
    description:
      "Speech recognition, speech synthesis, voice, music, and audio generation models.",
    registryOrder: 5,
    rules: standardRules("audio_ai", {
      repositoryName: [
        "speech recognition",
        "text to speech",
        "voice synthesis",
        "audio generation",
        "music generation",
      ],
      description: [
        "speech recognition",
        "automatic speech recognition",
        "text to speech",
        "voice synthesis",
        "audio generation",
        "music generation",
      ],
      topics: [
        "speech-recognition",
        "automatic-speech-recognition",
        "text-to-speech",
        "voice-synthesis",
        "audio-generation",
        "music-generation",
      ],
      metadata: ["audio-ai", "speech-recognition", "text-to-speech"],
      languages: ["python", "c++"],
    }),
  }),
  defineCategory({
    categoryId: "framework",
    categoryName: "AI Framework",
    description:
      "General AI/ML application, training, inference, orchestration, and model-serving frameworks.",
    registryOrder: 6,
    rules: standardRules("framework", {
      repositoryName: [
        "ai framework",
        "machine learning framework",
        "inference framework",
        "training framework",
        "model serving framework",
      ],
      description: [
        "ai framework",
        "machine learning framework",
        "inference framework",
        "training framework",
        "model serving framework",
      ],
      topics: [
        "ai-framework",
        "machine-learning-framework",
        "inference-framework",
        "training-framework",
        "model-serving",
      ],
      metadata: ["ai-framework", "ml-framework", "model-serving"],
      languages: ["python", "c++", "rust"],
    }),
  }),
  defineCategory({
    categoryId: "developer_tools",
    categoryName: "Developer Tools",
    description:
      "SDKs, CLIs, observability, evaluation, prompt tooling, testing, and infrastructure for AI developers.",
    registryOrder: 7,
    rules: standardRules("developer_tools", {
      repositoryName: [
        "ai sdk",
        "developer toolkit",
        "prompt management",
        "llm observability",
        "model evaluation",
        "ai cli",
      ],
      description: [
        "ai sdk",
        "developer toolkit",
        "prompt management",
        "llm observability",
        "model evaluation",
        "ai cli",
      ],
      topics: [
        "ai-sdk",
        "developer-tools",
        "prompt-management",
        "llm-observability",
        "model-evaluation",
        "ai-cli",
      ],
      metadata: ["developer-tools", "ai-sdk", "llm-observability"],
      languages: ["typescript", "python", "rust", "go"],
    }),
  }),
]);

export const AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1: AiDiscoveryCategoryTaxonomy =
  Object.freeze({
    taxonomyVersion:
      AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION,
    classifierVersion: AI_DISCOVERY_CATEGORY_CLASSIFIER_V1_VERSION,
    projectionVersion: AI_DISCOVERY_CATEGORY_PROJECTION_V1_VERSION,
    normalizationVersion:
      "unicode-nfkc-lowercase-separators-to-space-v1",
    membershipThreshold: 0.55,
    strongConfidenceThreshold: 0.75,
    maximumConfidence: 1,
    maximumMatchedRulesPerCategory: 16,
    categories,
  });

export function getAiDiscoveryCategoryProjectionTaxonomy(
  version: string,
): AiDiscoveryCategoryTaxonomy {
  if (version !== AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION) {
    throw new AiDiscoveryCategoryTaxonomyError();
  }

  return AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1;
}
