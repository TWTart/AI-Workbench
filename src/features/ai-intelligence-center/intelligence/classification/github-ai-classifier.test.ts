import { describe, expect, it, vi } from "vitest";

import {
  classifyGithubAiRepository,
  GITHUB_AI_CLASSIFIER_V1_VERSION,
  GithubAiClassifierError,
  type GithubAiClassifierInput,
} from "@/features/ai-intelligence-center/intelligence/classification/github-ai-classifier";
import type { NormalizedGithubRepository } from "@/features/ai-intelligence-center/ingestion/github-repository-domain";

vi.mock("server-only", () => ({}));

function repository(
  overrides: Partial<NormalizedGithubRepository> = {},
): NormalizedGithubRepository {
  return {
    githubRepositoryId: 123456789,
    ownerLogin: "owner",
    repositoryName: "ordinary-repository",
    fullName: "owner/ordinary-repository",
    htmlUrl: "https://github.com/owner/ordinary-repository",
    description: null,
    language: "TypeScript",
    githubTopics: [],
    licenseSpdx: "MIT",
    isArchived: false,
    isFork: false,
    githubCreatedAt: "2025-01-01T00:00:00.000Z",
    githubUpdatedAt: "2026-08-11T00:00:00.000Z",
    githubPushedAt: "2026-08-11T00:00:00.000Z",
    ...overrides,
  };
}

function input(
  repositoryOverrides: Partial<NormalizedGithubRepository> = {},
  matchedProfileIds: readonly string[] = [],
): GithubAiClassifierInput {
  return {
    taxonomyVersion: "github-ai-taxonomy-v1",
    repository: repository(repositoryOverrides),
    matchedProfileIds,
  };
}

describe("GitHub AI deterministic classifier", () => {
  it("classifies one Primary Category with versioned bounded signals", () => {
    const result = classifyGithubAiRepository(
      input(
        {
          repositoryName: "image-generation-workbench",
          description: "A stable diffusion workflow toolkit",
          githubTopics: ["text-to-image"],
        },
        ["image-generation"],
      ),
    );

    expect(result).toMatchObject({
      githubRepositoryId: 123456789,
      classifierVersion: GITHUB_AI_CLASSIFIER_V1_VERSION,
      taxonomyVersion: "github-ai-taxonomy-v1",
      primaryCategory: "ai-art",
      unclassified: false,
    });
    expect(result.classifications).toHaveLength(1);
    expect(result.classifications[0]).toMatchObject({
      category: "ai-art",
      isPrimary: true,
      confidence: 1,
      classifierVersion: "github-ai-classifier-v1",
      taxonomyVersion: "github-ai-taxonomy-v1",
    });
    expect(result.classifications[0].matchedSignals).toEqual([
      {
        ruleId: "ai-art.repository-name.core",
        signal: "repository-name",
        evidenceIdentifier: "repository-name:image generation",
      },
      {
        ruleId: "ai-art.description.core",
        signal: "description",
        evidenceIdentifier: "description:stable diffusion",
      },
      {
        ruleId: "ai-art.github-topic.core",
        signal: "github-topic",
        evidenceIdentifier: "github-topic:text-to-image",
      },
      {
        ruleId: "ai-art.search-profile.discovery",
        signal: "search-profile",
        evidenceIdentifier: "search-profile:image-generation",
      },
    ]);
  });

  it("does not equate one Search Profile hit with a Category", () => {
    const result = classifyGithubAiRepository(
      input({}, ["image-generation"]),
    );

    expect(result).toMatchObject({
      primaryCategory: null,
      unclassified: true,
      classifications: [],
    });
  });

  it("classifies from deterministic Repository metadata without a Profile hit", () => {
    const result = classifyGithubAiRepository(
      input({
        repositoryName: "coding-agent-toolkit",
        githubTopics: ["code-generation"],
      }),
    );

    expect(result.primaryCategory).toBe("ai-coding");
    expect(result.classifications[0]).toMatchObject({
      category: "ai-coding",
      confidence: 1,
      isPrimary: true,
    });
  });

  it("selects one Primary and deterministic Secondary Categories", () => {
    const result = classifyGithubAiRepository(
      input({
        repositoryName: "ai-agent-workflow-automation",
        description:
          "An AI agent framework for workflow automation",
        githubTopics: ["ai-agent", "workflow-automation"],
      }),
    );

    expect(result.primaryCategory).toBe("agent");
    expect(result.classifications.map((classification) => ({
      category: classification.category,
      isPrimary: classification.isPrimary,
      confidence: classification.confidence,
    }))).toEqual([
      { category: "agent", isPrimary: true, confidence: 1 },
      { category: "automation", isPrimary: false, confidence: 1 },
    ]);
  });

  it("uses Registry order as the stable Primary confidence tie-break", () => {
    const result = classifyGithubAiRepository(
      input({
        description:
          "AI coding assistant and AI agent runtime",
        githubTopics: ["ai-coding", "ai-agent"],
      }),
    );

    expect(result.classifications.map(({ category, isPrimary }) => ({
      category,
      isPrimary,
    }))).toEqual([
      { category: "ai-coding", isPrimary: true },
      { category: "agent", isPrimary: false },
    ]);
  });

  it("normalizes case and separators without relying on input order", () => {
    const first = classifyGithubAiRepository(
      input(
        {
          repositoryName: "TEXT_TO_VIDEO-LAB",
          description: "A GENERATIVE—VIDEO toolkit",
          githubTopics: ["VIDEO_GENERATION", "text-to-video"],
        },
        ["video-ai"],
      ),
    );
    const second = classifyGithubAiRepository({
      ...input(
        {
          repositoryName: "text-to-video-lab",
          description: "a generative-video toolkit",
          githubTopics: ["text-to-video", "video-generation"],
        },
        ["video-ai"],
      ),
    });

    expect(second).toEqual(first);
    expect(first.primaryCategory).toBe("video-generation");
  });

  it("returns a stable explicit unclassified result", () => {
    const result = classifyGithubAiRepository(input());

    expect(result).toEqual({
      githubRepositoryId: 123456789,
      classifierVersion: "github-ai-classifier-v1",
      taxonomyVersion: "github-ai-taxonomy-v1",
      primaryCategory: null,
      unclassified: true,
      classifications: [],
    });
  });

  it("is deterministic and does not use network or wall-clock input", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const classifierInput = input(
      {
        description: "A coding assistant for code generation",
        githubTopics: ["code-generation"],
      },
      ["coding-ai"],
    );

    const first = classifyGithubAiRepository(classifierInput);
    const second = classifyGithubAiRepository(classifierInput);

    expect(second).toEqual(first);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("deep-freezes the result and matched signals", () => {
    const result = classifyGithubAiRepository(
      input(
        {
          repositoryName: "agent-runtime",
          githubTopics: ["ai-agent"],
        },
        ["agent"],
      ),
    );

    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.classifications)).toBe(true);
    expect(Object.isFrozen(result.classifications[0])).toBe(true);
    expect(Object.isFrozen(result.classifications[0].matchedSignals)).toBe(
      true,
    );
    expect(
      result.classifications[0].matchedSignals.every(Object.isFrozen),
    ).toBe(true);
  });

  it("rejects unknown Taxonomy versions with a stable error", () => {
    expect(() =>
      classifyGithubAiRepository({
        ...input(),
        taxonomyVersion: "github-ai-taxonomy-v2",
      }),
    ).toThrow(GithubAiClassifierError);
  });

  it("rejects a missing outer input with the stable error contract", () => {
    expect(() =>
      classifyGithubAiRepository(
        null as unknown as GithubAiClassifierInput,
      ),
    ).toThrow(GithubAiClassifierError);
  });

  it("rejects unknown or repeated Profile attribution", () => {
    expect(() =>
      classifyGithubAiRepository(input({}, ["unknown-profile"])),
    ).toThrow(GithubAiClassifierError);
    expect(() =>
      classifyGithubAiRepository(input({}, ["agent", "agent"])),
    ).toThrow(GithubAiClassifierError);
  });

  it("does not serialize unmatched raw Repository text or credentials", () => {
    const token = "github_pat_classifier_must_not_leak";
    const result = classifyGithubAiRepository(
      input({
        description: `Authorization: Bearer ${token}`,
      }),
    );

    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain(token);
    expect(serialized).not.toContain("Authorization");
    expect(serialized).not.toContain("Bearer");
  });

  it("rejects unbounded text without echoing it in the error", () => {
    const secret = "github_pat_unbounded_classifier_secret";

    try {
      classifyGithubAiRepository(
        input({ description: `${secret}${"x".repeat(10_000)}` }),
      );
    } catch (error) {
      expect(error).toBeInstanceOf(GithubAiClassifierError);
      expect(JSON.stringify(error)).not.toContain(secret);
      expect((error as Error).message).not.toContain(secret);
      return;
    }

    throw new Error("Expected GithubAiClassifierError.");
  });
});
