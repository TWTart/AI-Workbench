import "server-only";

import type {
  GithubAiCategorySlug,
  GithubAiTaxonomyCategoryDefinition,
  GithubAiTaxonomyRegistryDefinition,
  GithubAiTaxonomyRuleDefinition,
} from "@/features/ai-intelligence-center/intelligence/taxonomy/github-ai-taxonomy-contract";
import type { GithubAiSearchProfileV1Id } from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry-v1";

export const GITHUB_AI_TAXONOMY_V1_VERSION =
  "github-ai-taxonomy-v1" as const;

type V1Rule = GithubAiTaxonomyRuleDefinition<
  GithubAiCategorySlug,
  GithubAiSearchProfileV1Id
>;

function rule<Rule extends V1Rule>(definition: Rule): Rule {
  return Object.freeze({
    ...definition,
    terms: Object.freeze([...definition.terms]),
  }) as Rule;
}

function category(
  definition: Omit<
    GithubAiTaxonomyCategoryDefinition<
      GithubAiCategorySlug,
      GithubAiSearchProfileV1Id
    >,
    "rules"
  > & { rules: readonly V1Rule[] },
) {
  return Object.freeze({
    ...definition,
    rules: Object.freeze(definition.rules.map(rule)),
  });
}

const categories = [
  category({
    slug: "ai-art",
    displayName: "AI Art",
    description:
      "Image generation models, workflows, plugins, and creative tooling.",
    registryOrder: 0,
    rules: [
      {
        id: "ai-art.repository-name.core",
        category: "ai-art",
        signal: "repository-name",
        matcher: "contains-phrase",
        terms: [
          "image generation",
          "text to image",
          "stable diffusion",
          "comfyui",
          "generative art",
        ],
        weight: 0.55,
      },
      {
        id: "ai-art.description.core",
        category: "ai-art",
        signal: "description",
        matcher: "contains-phrase",
        terms: [
          "image generation",
          "text to image",
          "stable diffusion",
          "image diffusion",
          "generative art",
          "lora workflow",
        ],
        weight: 0.35,
      },
      {
        id: "ai-art.github-topic.core",
        category: "ai-art",
        signal: "github-topic",
        matcher: "exact",
        terms: [
          "ai-art",
          "comfyui",
          "generative-art",
          "image-generation",
          "stable-diffusion",
          "text-to-image",
        ],
        weight: 0.45,
      },
      {
        id: "ai-art.search-profile.discovery",
        category: "ai-art",
        signal: "search-profile",
        matcher: "exact",
        terms: ["image-generation"],
        weight: 0.25,
      },
    ],
  }),
  category({
    slug: "video-generation",
    displayName: "Video Generation",
    description:
      "Video generation models, AI editing, and video production workflows.",
    registryOrder: 1,
    rules: [
      {
        id: "video-generation.repository-name.core",
        category: "video-generation",
        signal: "repository-name",
        matcher: "contains-phrase",
        terms: [
          "video generation",
          "text to video",
          "ai video",
          "video diffusion",
        ],
        weight: 0.55,
      },
      {
        id: "video-generation.description.core",
        category: "video-generation",
        signal: "description",
        matcher: "contains-phrase",
        terms: [
          "video generation",
          "text to video",
          "ai video",
          "video diffusion",
          "generative video",
        ],
        weight: 0.35,
      },
      {
        id: "video-generation.github-topic.core",
        category: "video-generation",
        signal: "github-topic",
        matcher: "exact",
        terms: [
          "ai-video",
          "generative-video",
          "text-to-video",
          "video-diffusion",
          "video-generation",
        ],
        weight: 0.45,
      },
      {
        id: "video-generation.search-profile.discovery",
        category: "video-generation",
        signal: "search-profile",
        matcher: "exact",
        terms: ["video-ai"],
        weight: 0.25,
      },
    ],
  }),
  category({
    slug: "ai-coding",
    displayName: "AI Coding",
    description:
      "Code generation, coding agents, IDE assistants, and developer tooling.",
    registryOrder: 2,
    rules: [
      {
        id: "ai-coding.repository-name.core",
        category: "ai-coding",
        signal: "repository-name",
        matcher: "contains-phrase",
        terms: [
          "ai coding",
          "code generation",
          "code assistant",
          "coding agent",
          "developer assistant",
        ],
        weight: 0.55,
      },
      {
        id: "ai-coding.description.core",
        category: "ai-coding",
        signal: "description",
        matcher: "contains-phrase",
        terms: [
          "ai coding",
          "code generation",
          "coding assistant",
          "coding agent",
          "developer assistant",
          "programming assistant",
        ],
        weight: 0.35,
      },
      {
        id: "ai-coding.github-topic.core",
        category: "ai-coding",
        signal: "github-topic",
        matcher: "exact",
        terms: [
          "ai-coding",
          "code-assistant",
          "code-generation",
          "coding-agent",
          "copilot",
          "developer-tools",
        ],
        weight: 0.45,
      },
      {
        id: "ai-coding.search-profile.discovery",
        category: "ai-coding",
        signal: "search-profile",
        matcher: "exact",
        terms: ["coding-ai"],
        weight: 0.25,
      },
    ],
  }),
  category({
    slug: "agent",
    displayName: "Agent",
    description:
      "AI agent frameworks, multi-agent systems, runtimes, and autonomous agents.",
    registryOrder: 3,
    rules: [
      {
        id: "agent.repository-name.core",
        category: "agent",
        signal: "repository-name",
        matcher: "contains-phrase",
        terms: [
          "ai agent",
          "autonomous agent",
          "multi agent",
          "agent framework",
          "agent runtime",
        ],
        weight: 0.55,
      },
      {
        id: "agent.description.core",
        category: "agent",
        signal: "description",
        matcher: "contains-phrase",
        terms: [
          "ai agent",
          "autonomous agent",
          "multi agent",
          "agent framework",
          "agent runtime",
          "agentic workflow",
        ],
        weight: 0.35,
      },
      {
        id: "agent.github-topic.core",
        category: "agent",
        signal: "github-topic",
        matcher: "exact",
        terms: [
          "agent-framework",
          "agent-runtime",
          "agentic-ai",
          "ai-agent",
          "autonomous-agents",
          "multi-agent",
        ],
        weight: 0.45,
      },
      {
        id: "agent.search-profile.discovery",
        category: "agent",
        signal: "search-profile",
        matcher: "exact",
        terms: ["agent"],
        weight: 0.25,
      },
    ],
  }),
  category({
    slug: "automation",
    displayName: "Automation",
    description:
      "Workflow automation, RPA, orchestration, and automated task tooling.",
    registryOrder: 4,
    rules: [
      {
        id: "automation.repository-name.core",
        category: "automation",
        signal: "repository-name",
        matcher: "contains-phrase",
        terms: [
          "workflow automation",
          "task automation",
          "automated workflow",
          "rpa",
        ],
        weight: 0.55,
      },
      {
        id: "automation.description.core",
        category: "automation",
        signal: "description",
        matcher: "contains-phrase",
        terms: [
          "workflow automation",
          "task automation",
          "automated workflow",
          "robotic process automation",
          "rpa",
        ],
        weight: 0.35,
      },
      {
        id: "automation.github-topic.core",
        category: "automation",
        signal: "github-topic",
        matcher: "exact",
        terms: [
          "automation",
          "automated-workflows",
          "rpa",
          "task-automation",
          "workflow-automation",
        ],
        weight: 0.45,
      },
    ],
  }),
  category({
    slug: "skill-discovery",
    displayName: "Skill Discovery",
    description:
      "Public AI skills, skill collections, marketplaces, and development frameworks.",
    registryOrder: 5,
    rules: [
      {
        id: "skill-discovery.repository-name.core",
        category: "skill-discovery",
        signal: "repository-name",
        matcher: "contains-phrase",
        terms: [
          "agent skill",
          "ai skill",
          "codex skill",
          "skill collection",
          "skill marketplace",
        ],
        weight: 0.55,
      },
      {
        id: "skill-discovery.description.core",
        category: "skill-discovery",
        signal: "description",
        matcher: "contains-phrase",
        terms: [
          "agent skill",
          "ai skill",
          "codex skill",
          "skill collection",
          "skill framework",
          "skill marketplace",
        ],
        weight: 0.35,
      },
      {
        id: "skill-discovery.github-topic.core",
        category: "skill-discovery",
        signal: "github-topic",
        matcher: "exact",
        terms: [
          "agent-skills",
          "ai-skills",
          "claude-skills",
          "codex-skills",
          "skill-discovery",
          "skills",
        ],
        weight: 0.45,
      },
    ],
  }),
] as const;

export type GithubAiTaxonomyV1CategorySlug =
  (typeof categories)[number]["slug"];

export type GithubAiTaxonomyV1RuleId =
  (typeof categories)[number]["rules"][number]["id"];

export const GITHUB_AI_TAXONOMY_V1 = Object.freeze({
  version: GITHUB_AI_TAXONOMY_V1_VERSION,
  semanticContractVersion: "github-ai-intelligence-semantics-v1",
  textNormalization: "unicode-nfkc-lowercase-separators-to-space",
  categories: Object.freeze(categories),
  classificationPolicy: Object.freeze({
    confidenceAggregation: "capped-sum-distinct-rules",
    maximumConfidence: 1,
    primaryMinimumConfidence: 0.6,
    secondaryMinimumConfidence: 0.4,
    primarySelection: "highest-confidence-then-registry-order",
    secondarySelection: "all-qualified-except-primary",
    multipleTermsInOneRuleCountOnce: true,
    requirePrimaryForSecondary: true,
  }),
  matchedSignalPolicy: Object.freeze({
    maximumSignalsPerCategory: 32,
    storesRuleId: true,
    storesSignalType: true,
    storesBoundedEvidenceIdentifier: true,
    storesRawQuery: false,
    storesRawRepositoryText: false,
  }),
  unclassifiedPolicy: Object.freeze({
    representation: "empty-category-set",
    persistedCategoryValue: false,
    confidence: null,
  }),
}) satisfies GithubAiTaxonomyRegistryDefinition<
  typeof GITHUB_AI_TAXONOMY_V1_VERSION,
  GithubAiTaxonomyV1CategorySlug,
  GithubAiSearchProfileV1Id
>;
