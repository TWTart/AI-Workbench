import { describe, expect, it, vi } from "vitest";

import {
  AiDiscoveryCategoryClassifierError,
  classifyAiDiscoveryCategory,
  type AiDiscoveryCategoryClassifierInput,
} from "@/features/ai-intelligence-center/intelligence/projection/ai-discovery-category-classifier";
import {
  AI_DISCOVERY_CATEGORY_CLASSIFIER_V1_VERSION,
  AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION,
} from "@/features/ai-intelligence-center/intelligence/projection/ai-discovery-category-taxonomy";

vi.mock("server-only", () => ({}));

function input(
  overrides: Partial<AiDiscoveryCategoryClassifierInput> = {},
): AiDiscoveryCategoryClassifierInput {
  return {
    taxonomyVersion:
      AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION,
    githubRepositoryId: 1001,
    repositoryName: "ordinary-repository",
    description: null,
    language: "TypeScript",
    topics: [],
    metadata: [],
    ...overrides,
  };
}

describe("AI Discovery Category Projection classifier", () => {
  it.each([
    ["agent", "ai-agent-runtime", "ai-agent"],
    ["llm", "llm-inference-server", "llm-inference"],
    ["coding_ai", "code-generation-assistant", "code-generation"],
    ["image_ai", "image-generation-workbench", "image-generation"],
    ["video_ai", "text-to-video-lab", "text-to-video"],
    ["audio_ai", "text-to-speech-engine", "text-to-speech"],
    ["framework", "ai-framework-runtime", "ai-framework"],
    ["developer_tools", "ai-sdk-toolkit", "ai-sdk"],
  ] as const)(
    "classifies deterministic high-signal evidence into %s",
    (category, repositoryName, topic) => {
      const result = classifyAiDiscoveryCategory(
        input({ repositoryName, language: null, topics: [topic] }),
      );
      const classification = result.classifications.find(
        (entry) => entry.category === category,
      );

      expect(classification).toMatchObject({
        category,
        confidence: 0.85,
        confidenceBand: "strong",
        reasonCode: "DASHBOARD_CATEGORY_RULE_THRESHOLD_MET",
        classifierVersion: AI_DISCOVERY_CATEGORY_CLASSIFIER_V1_VERSION,
        taxonomyVersion:
          AI_DISCOVERY_CATEGORY_PROJECTION_TAXONOMY_V1_VERSION,
      });
      expect(classification?.matchedRules).toHaveLength(2);
    },
  );

  it("supports deterministic multi-label Projection membership", () => {
    const result = classifyAiDiscoveryCategory(
      input({
        repositoryName: "ai-agent-ai-framework",
        description: "An AI agent runtime and AI framework",
        topics: ["ai-framework", "ai-agent"],
      }),
    );

    expect(
      result.classifications.map(({ category }) => category),
    ).toEqual(["agent", "framework"]);
    expect(result.classifications.every(({ confidence }) => confidence === 1)).toBe(
      true,
    );
  });

  it("uses corroborating language only after semantic evidence", () => {
    const qualified = classifyAiDiscoveryCategory(
      input({ repositoryName: "llm-inference", language: "Python" }),
    );
    const languageOnly = classifyAiDiscoveryCategory(
      input({ repositoryName: "ordinary-repository", language: "Python" }),
    );

    expect(qualified.classifications).toEqual([
      expect.objectContaining({
        category: "llm",
        confidence: 0.55,
        confidenceBand: "qualified",
      }),
    ]);
    expect(languageOnly).toMatchObject({
      unclassified: true,
      classifications: [],
    });
  });

  it("supports bounded allowlisted metadata identifiers without raw README", () => {
    const result = classifyAiDiscoveryCategory(
      input({
        description: "A model evaluation platform",
        language: null,
        metadata: ["developer-tools"],
      }),
    );

    expect(result.classifications).toEqual([
      expect.objectContaining({
        category: "developer_tools",
        confidence: 0.55,
        matchedRules: [
          "developer_tools.description.v1",
          "developer_tools.metadata.v1",
        ],
      }),
    ]);
  });

  it("does not classify generic AI, model, tool, framework, or language evidence", () => {
    const result = classifyAiDiscoveryCategory(
      input({
        repositoryName: "framework-tool",
        description: "An AI model tool",
        language: "Python",
        topics: ["ai", "model", "tool"],
      }),
    );

    expect(result).toMatchObject({
      unclassified: true,
      classifications: [],
    });
  });

  it("normalizes case, separators, duplicates, and input ordering", () => {
    const first = classifyAiDiscoveryCategory(
      input({
        repositoryName: "TEXT_TO_VIDEO-LAB",
        description: "A GENERATIVE—VIDEO toolkit",
        topics: ["VIDEO_GENERATION", "text-to-video", "VIDEO_GENERATION"],
        metadata: ["video-ai", "video-generation"],
      }),
    );
    const second = classifyAiDiscoveryCategory(
      input({
        repositoryName: "text-to-video-lab",
        description: "a generative-video toolkit",
        topics: ["text-to-video", "video-generation"],
        metadata: ["video-generation", "video-ai"],
      }),
    );

    expect(second).toEqual(first);
    expect(first.classifications[0].category).toBe("video_ai");
  });

  it("is deterministic, server-only, and independent from network or wall clock", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const classifierInput = input({
      repositoryName: "ai-agent-runtime",
      topics: ["ai-agent"],
    });

    const first = classifyAiDiscoveryCategory(classifierInput);
    const second = classifyAiDiscoveryCategory(classifierInput);

    expect(second).toEqual(first);
    expect(first.evidenceDigest).toMatch(/^[a-f0-9]{64}$/);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("returns bounded reasons without copying raw Repository text", () => {
    const secretText = "private-sensitive-readme-content";
    const result = classifyAiDiscoveryCategory(
      input({
        repositoryName: "ai-agent-runtime",
        description: `${secretText} AI agent runtime`,
        topics: ["ai-agent"],
      }),
    );

    expect(JSON.stringify(result)).not.toContain(secretText);
    expect(result.classifications[0].matchedSignals).toEqual([
      {
        signalType: "repository-name",
        evidenceIdentifier: "repository-name:ai agent",
      },
      {
        signalType: "description",
        evidenceIdentifier: "description:ai agent",
      },
      {
        signalType: "github-topic",
        evidenceIdentifier: "github-topic:ai agent",
      },
    ]);
  });

  it("deep-freezes the result and Classification evidence", () => {
    const result = classifyAiDiscoveryCategory(
      input({
        repositoryName: "image-generation-workbench",
        topics: ["image-generation"],
      }),
    );

    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.classifications)).toBe(true);
    expect(result.classifications.every(Object.isFrozen)).toBe(true);
    expect(
      result.classifications.every(
        ({ matchedRules, matchedSignals }) =>
          Object.isFrozen(matchedRules) && Object.isFrozen(matchedSignals),
      ),
    ).toBe(true);
  });

  it("rejects unknown Taxonomy versions and unsafe metadata identifiers", () => {
    expect(() =>
      classifyAiDiscoveryCategory(
        input({ taxonomyVersion: "projection-taxonomy-latest" }),
      ),
    ).toThrow(AiDiscoveryCategoryClassifierError);
    expect(() =>
      classifyAiDiscoveryCategory(
        input({ metadata: ["raw README content is not allowed"] }),
      ),
    ).toThrow(AiDiscoveryCategoryClassifierError);
  });
});
