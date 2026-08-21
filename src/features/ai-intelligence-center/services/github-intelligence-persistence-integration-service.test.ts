import { readFileSync } from "node:fs";

import { describe, expect, it, vi } from "vitest";

import {
  GithubAiIntelligencePersistenceIntegrationError,
  GithubAiIntelligencePersistenceIntegrationService,
  type GithubAiIntelligencePersistenceIntegrationRequest,
} from "@/features/ai-intelligence-center/services/github-intelligence-persistence-integration-service";
import { GithubAiManifestRecoveryRequiredError } from "@/features/ai-intelligence-center/repositories/github-analysis-manifest-lifecycle-repository";
import type {
  GithubAiAnalysisManifestRow,
  GithubAiRankingSnapshotRow,
  Json,
} from "@/lib/supabase/database.types";
import type { GithubAiRankingSnapshot } from "@/features/ai-intelligence-center/intelligence/snapshot/github-ai-ranking-snapshot";
import type { GithubAiPublicationManifest } from "@/features/ai-intelligence-center/intelligence/manifest/github-ai-publication-manifest";
import { classifyGithubAiRepository } from "@/features/ai-intelligence-center/intelligence/classification/github-ai-classifier";

vi.mock("server-only", () => ({}));

const ownerId = "11111111-1111-4111-8111-111111111111";
const otherOwnerId = "22222222-2222-4222-8222-222222222222";
const runA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const runB = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
const analysisAt = "2026-08-11T00:00:00.000Z";
const analysisDate = "2026-08-11";
const startedAt = "2026-08-11T00:01:00.000Z";
const finishedAt = "2026-08-11T00:02:00.000Z";

function request(
  options: Readonly<{
    sourceIngestionRunId?: string;
    sourceCoverage?: "complete" | "partial";
    repositoryId?: number;
    missingCurrent?: boolean;
    searchProfileRegistryVersion?: string;
    matchedProfileIds?: readonly string[];
  }> = {},
): GithubAiIntelligencePersistenceIntegrationRequest {
  const id = options.repositoryId ?? 1;
  const sourceCoverage = options.sourceCoverage ?? "complete";
  const baseline = {
    githubRepositoryId: id,
    stars: 90 + id,
    forks: 9 + id,
    openIssues: 4,
    observedAt: "2026-08-10T00:00:00.000Z",
  };
  const current = {
    githubRepositoryId: id,
    stars: 100 + id,
    forks: 10 + id,
    openIssues: 5,
    observedAt: analysisAt,
  };

  return {
    sourceIngestionRunId: options.sourceIngestionRunId ?? runA,
    sourceCoverage,
    analysisContext: {
      semanticContractVersion: "github-ai-intelligence-semantics-v1",
      searchProfileRegistryVersion:
        options.searchProfileRegistryVersion ??
        "github-ai-search-profiles-v1",
      taxonomyVersion: "github-ai-taxonomy-v1",
      classifierVersion: "github-ai-classifier-v1",
      growthVersion: "github-ai-intelligence-semantics-v1",
      rankingVersion: "github-ai-ranking-v1",
      algorithmVersion: "github-ai-ranking-v1",
      snapshotVersion: "github-ai-ranking-snapshot-v1",
      manifestVersion: "github-ai-publication-manifest-v1",
      analysisAt,
      analysisDate,
    },
    lifecycle: { startedAt, finishedAt },
    candidates: [
      {
        repository: {
          githubRepositoryId: id,
          ownerLogin: `owner-${id}`,
          repositoryName: `code-generation-toolkit-${id}`,
          fullName: `owner-${id}/code-generation-toolkit-${id}`,
          htmlUrl: `https://github.com/owner-${id}/code-generation-toolkit-${id}`,
          description: "A deterministic coding assistant",
          language: "TypeScript",
          githubTopics: ["coding-ai", "code-generation"],
          licenseSpdx: "MIT",
          isArchived: false,
          isFork: false,
          githubCreatedAt: "2025-01-01T00:00:00.000Z",
          githubUpdatedAt: analysisAt,
          githubPushedAt: analysisAt,
        },
        matchedProfileIds: options.matchedProfileIds ?? ["coding-ai"],
        repositoryFirstSeenAt: "2026-08-01T00:00:00.000Z",
        metricsHistory: options.missingCurrent
          ? [baseline]
          : [baseline, current],
      },
    ],
  };
}

function json(value: unknown) {
  return JSON.parse(JSON.stringify(value)) as Json;
}

function manifestIdentity(sourceRunId: string, taxonomyVersion: string) {
  return `${sourceRunId}:${taxonomyVersion}`;
}

type HarnessOptions = {
  ownerId?: string;
  readbackOwnerId?: string;
  failManifestCreate?: boolean;
  failPublishBeforeCommit?: boolean;
  failAfterSnapshotInsert?: boolean;
  failAfterManifestAttachment?: boolean;
  failPublishAfterCommit?: boolean;
  persistentFinalizationFailure?: boolean;
  failManifestFailure?: boolean;
  failReadbackAfterFinalization?: boolean;
  failLastKnownGood?: boolean;
};

function persistenceHarness(options: HarnessOptions = {}) {
  const manifests = new Map<string, GithubAiAnalysisManifestRow>();
  const snapshots = new Map<string, GithubAiRankingSnapshotRow>();
  let lastKnownGood: {
    manifest: GithubAiAnalysisManifestRow;
    snapshot: GithubAiRankingSnapshotRow;
  } | null = null;
  let snapshotSequence = 0;
  let manifestSequence = 0;
  let finalizationCompleted = false;
  const activeOwnerId = options.ownerId ?? ownerId;

  function snapshotRow(
    sourceIngestionRunId: string,
    snapshot: GithubAiRankingSnapshot,
  ): GithubAiRankingSnapshotRow {
    snapshotSequence += 1;
    return {
      id: `bbbbbbbb-bbbb-4bbb-8bbb-${snapshotSequence.toString().padStart(12, "0")}`,
      owner_id: activeOwnerId,
      source_ingestion_run_id: sourceIngestionRunId,
      snapshot_version: snapshot.snapshotVersion,
      semantic_contract_version: snapshot.semanticContractVersion,
      search_profile_registry_version:
        snapshot.searchProfileRegistryVersion,
      classifier_version: snapshot.classifierVersion,
      taxonomy_version: snapshot.taxonomyVersion,
      algorithm_version: snapshot.algorithmVersion,
      ranking_version: snapshot.algorithmVersion,
      weight_version: snapshot.weightVersion,
      score_breakdown_version: snapshot.scoreBreakdownVersion,
      input_digest: snapshot.inputDigest,
      snapshot_digest: snapshot.snapshotDigest,
      analysis_at: snapshot.analysisAt,
      analysis_date: snapshot.analysisDate,
      coverage_status: snapshot.coverageStatus,
      publication_status: snapshot.publicationEligibility.status,
      candidate_count: snapshot.candidateCount,
      snapshot_payload: json(snapshot),
      created_at: finishedAt,
    };
  }

  function runningManifest(
    input: Parameters<
      typeof dependencies.createRunningManifest
    >[0],
  ): GithubAiAnalysisManifestRow {
    manifestSequence += 1;
    return {
      id: `cccccccc-cccc-4ccc-8ccc-${manifestSequence.toString().padStart(12, "0")}`,
      owner_id: activeOwnerId,
      source_ingestion_run_id: input.sourceIngestionRunId,
      snapshot_id: null,
      mode: input.mode,
      lifecycle_status: "running",
      manifest_version: "github-ai-publication-manifest-v1",
      semantic_contract_version: "github-ai-intelligence-semantics-v1",
      search_profile_registry_version: input.searchProfileRegistryVersion,
      snapshot_version: "github-ai-ranking-snapshot-v1",
      classifier_version: "github-ai-classifier-v1",
      taxonomy_version: input.taxonomyVersion,
      algorithm_version: "github-ai-ranking-v1",
      ranking_version: "github-ai-ranking-v1",
      weight_version: "github-ai-ranking-v1",
      score_breakdown_version: "github-ai-score-breakdown-v1",
      input_digest: null,
      snapshot_digest: null,
      analysis_at: input.analysisAt,
      analysis_date: input.analysisDate,
      coverage_status: null,
      publication_status: null,
      manifest_payload: null,
      started_at: input.startedAt,
      finished_at: null,
      published_at: null,
      failure_code: null,
      failure_summary: null,
      created_at: input.startedAt,
    };
  }

  function terminalManifest(
    manifestId: string,
    snapshot: GithubAiRankingSnapshot,
    publicationManifest: GithubAiPublicationManifest,
    status: "published" | "shadow_complete",
  ) {
    const entry = [...manifests.entries()].find(
      ([, manifest]) => manifest.id === manifestId,
    );
    const existingSnapshot = snapshots.get(snapshot.snapshotDigest);

    if (!entry) {
      throw new Error("raw SQL credential should not escape");
    }

    const [key, current] = entry;
    const snapshotRecord =
      existingSnapshot ??
      snapshotRow(current.source_ingestion_run_id, snapshot);

    if (options.failAfterSnapshotInsert) {
      throw new Error("raw database failure after Snapshot insert");
    }

    const terminal: GithubAiAnalysisManifestRow = {
      ...current,
      snapshot_id: snapshotRecord.id,
      lifecycle_status: status,
      input_digest: snapshot.inputDigest,
      snapshot_digest: snapshot.snapshotDigest,
      coverage_status: snapshot.coverageStatus,
      publication_status: publicationManifest.publicationStatus,
      manifest_payload: json(publicationManifest),
      finished_at: finishedAt,
      published_at: status === "published" ? finishedAt : null,
    };

    if (options.failAfterManifestAttachment) {
      throw new Error("raw database failure after Manifest attachment");
    }

    if (!existingSnapshot) {
      snapshots.set(snapshot.snapshotDigest, snapshotRecord);
    }
    manifests.set(key, terminal);
    finalizationCompleted = true;

    if (status === "published") {
      lastKnownGood = { manifest: terminal, snapshot: snapshotRecord };
    }

    return terminal;
  }

  const dependencies = {
    findManifestByIdentity: vi.fn(
      async ({ sourceIngestionRunId, taxonomyVersion }) =>
        manifests.get(
          manifestIdentity(sourceIngestionRunId, taxonomyVersion),
        ) ?? null,
    ),
    createRunningManifest: vi.fn(async (input) => {
      if (options.failManifestCreate) {
        throw new Error("database password=secret SQL insert failed");
      }

      const key = manifestIdentity(
        input.sourceIngestionRunId,
        input.taxonomyVersion,
      );
      const existing = manifests.get(key);

      if (existing) {
        return existing;
      }

      const created = runningManifest(input);
      manifests.set(key, created);
      return created;
    }),
    findManifestById: vi.fn(async (manifestId) => {
      if (options.failReadbackAfterFinalization && finalizationCompleted) {
        throw new Error("database unavailable credential=secret");
      }

      const manifest =
        [...manifests.values()].find(({ id }) => id === manifestId) ?? null;

      return manifest && options.readbackOwnerId
        ? { ...manifest, owner_id: options.readbackOwnerId }
        : manifest;
    }),
    completeShadow: vi.fn(
      async ({ manifestId, snapshot, publicationManifest }) =>
        terminalManifest(
          manifestId,
          snapshot,
          publicationManifest,
          "shadow_complete",
        ),
    ),
    publish: vi.fn(
      async ({ manifestId, snapshot, publicationManifest }) => {
        if (options.persistentFinalizationFailure) {
          throw new GithubAiManifestRecoveryRequiredError(manifestId);
        }

        if (options.failPublishBeforeCommit) {
          throw new Error("raw database transaction failure");
        }

        if (
          lastKnownGood &&
          lastKnownGood.manifest.analysis_date === snapshot.analysisDate &&
          lastKnownGood.snapshot.snapshot_digest !== snapshot.snapshotDigest
        ) {
          throw new Error("GITHUB_AI_SAME_DAY_DIFFERENT_DIGEST");
        }

        const terminal = terminalManifest(
          manifestId,
          snapshot,
          publicationManifest,
          "published",
        );

        if (options.failPublishAfterCommit) {
          throw new Error("database response lost Authorization: secret");
        }

        return terminal;
      },
    ),
    failManifest: vi.fn(async ({ manifestId, failureCode, failureSummary }) => {
      if (options.failManifestFailure) {
        throw new GithubAiManifestRecoveryRequiredError(manifestId);
      }

      const entry = [...manifests.entries()].find(
        ([, manifest]) => manifest.id === manifestId,
      );

      if (!entry || entry[1].lifecycle_status !== "running") {
        throw new Error("invalid transition");
      }

      const [key, current] = entry;
      const failed: GithubAiAnalysisManifestRow = {
        ...current,
        lifecycle_status: "failed",
        finished_at: finishedAt,
        failure_code: failureCode,
        failure_summary: failureSummary,
      };
      manifests.set(key, failed);
      return failed;
    }),
    getLastKnownGood: vi.fn(async () => {
      if (options.failLastKnownGood) {
        throw new Error("raw SQL and password secret");
      }

      return lastKnownGood;
    }),
  };

  return {
    dependencies,
    manifests,
    snapshots,
    getLastKnownGood: () => lastKnownGood,
  };
}

function integrationError(error: unknown) {
  expect(error).toBeInstanceOf(
    GithubAiIntelligencePersistenceIntegrationError,
  );
  return error as GithubAiIntelligencePersistenceIntegrationError;
}

describe("Task 2.1.3-H-5 intelligence persistence integration", () => {
  it("maps Registry v3 attribution only at the Classifier v1 input boundary", async () => {
    const harness = persistenceHarness();
    const classifyRepository = vi.fn(classifyGithubAiRepository);
    const service = new GithubAiIntelligencePersistenceIntegrationService({
      ...harness.dependencies,
      classifyRepository,
    });

    await service.run(
      request({
        searchProfileRegistryVersion: "github-ai-search-profiles-v3",
        matchedProfileIds: [
          "coding-ai-primary-v3",
          "code-assistant-supplement-v3",
        ],
      }),
    );

    expect(classifyRepository).toHaveBeenCalledWith(
      expect.objectContaining({ matchedProfileIds: ["coding-ai"] }),
    );
    const [snapshot] = [...harness.snapshots.values()];
    expect(snapshot.search_profile_registry_version).toBe(
      "github-ai-search-profiles-v3",
    );
  });

  it("runs the complete deterministic pipeline and publishes with authoritative readback", async () => {
    const harness = persistenceHarness();
    const service = new GithubAiIntelligencePersistenceIntegrationService(
      harness.dependencies,
    );

    const result = await service.run(request());

    expect(result).toMatchObject({
      sourceIngestionRunId: runA,
      analysisAt,
      analysisDate,
      coverageStatus: "complete",
      publicationStatus: "eligible",
      lifecycleStatus: "published",
      lastKnownGood: {
        manifestId: result.manifestId,
        snapshotId: result.snapshotId,
        snapshotDigest: result.snapshotDigest,
      },
    });
    expect(result.snapshotDigest).toMatch(/^[a-f0-9]{64}$/);
    expect(harness.dependencies.createRunningManifest).toHaveBeenCalledOnce();
    expect(harness.dependencies.publish).toHaveBeenCalledOnce();
    expect(harness.dependencies.findManifestById).toHaveBeenCalled();
    expect(harness.snapshots).toHaveLength(1);
    expect(
      harness.dependencies.createRunningManifest.mock.invocationCallOrder[0],
    ).toBeLessThan(harness.dependencies.publish.mock.invocationCallOrder[0]);
  });

  it("routes Partial Coverage only to Shadow and leaves Last Known Good empty", async () => {
    const harness = persistenceHarness();
    const service = new GithubAiIntelligencePersistenceIntegrationService(
      harness.dependencies,
    );

    const result = await service.run(
      request({ sourceCoverage: "partial", missingCurrent: true }),
    );

    expect(result).toMatchObject({
      coverageStatus: "partial",
      publicationStatus: "shadow_only",
      lifecycleStatus: "shadow_complete",
      lastKnownGood: null,
    });
    expect(harness.dependencies.completeShadow).toHaveBeenCalledOnce();
    expect(harness.dependencies.publish).not.toHaveBeenCalled();
  });

  it("routes blocked complete analysis to Shadow rather than Published", async () => {
    const harness = persistenceHarness();
    const service = new GithubAiIntelligencePersistenceIntegrationService(
      harness.dependencies,
    );

    const result = await service.run(request({ missingCurrent: true }));

    expect(result).toMatchObject({
      coverageStatus: "complete",
      publicationStatus: "blocked",
      lifecycleStatus: "shadow_complete",
    });
    expect(harness.dependencies.publish).not.toHaveBeenCalled();
  });

  it("is idempotent for identical source, canonical input, and Snapshot Digest", async () => {
    const harness = persistenceHarness();
    const service = new GithubAiIntelligencePersistenceIntegrationService(
      harness.dependencies,
    );

    const first = await service.run(request());
    const second = await service.run(request());

    expect(second).toEqual(first);
    expect(harness.snapshots).toHaveLength(1);
    expect(harness.manifests).toHaveLength(1);
    expect(harness.dependencies.createRunningManifest).toHaveBeenCalledOnce();
  });

  it("rejects a different same-day Digest without replacing Published history", async () => {
    const harness = persistenceHarness();
    const service = new GithubAiIntelligencePersistenceIntegrationService(
      harness.dependencies,
    );
    const published = await service.run(request());

    await expect(
      service.run(
        request({ sourceIngestionRunId: runB, repositoryId: 2 }),
      ),
    ).rejects.toMatchObject({
      code: "GITHUB_AI_INTEGRATION_MANIFEST_FINALIZATION_FAILED",
      recoveryRequired: false,
    });
    expect(harness.getLastKnownGood()?.snapshot.snapshot_digest).toBe(
      published.snapshotDigest,
    );
  });

  it.each([
    [
      "classification",
      "classifyRepository",
      "GITHUB_AI_INTEGRATION_CLASSIFICATION_FAILED",
    ],
    ["growth", "calculateGrowth", "GITHUB_AI_INTEGRATION_GROWTH_FAILED"],
    ["ranking", "rankRepositories", "GITHUB_AI_INTEGRATION_RANKING_FAILED"],
    [
      "Snapshot validation",
      "createSnapshot",
      "GITHUB_AI_INTEGRATION_SNAPSHOT_VALIDATION_FAILED",
    ],
    [
      "Manifest validation",
      "createPublicationManifest",
      "GITHUB_AI_INTEGRATION_MANIFEST_VALIDATION_FAILED",
    ],
  ] as const)(
    "does not enter persistence when %s fails",
    async (_label, dependencyName, expectedCode) => {
      const harness = persistenceHarness();
      const dependency = vi.fn(() => {
        throw new Error("Authorization: Bearer secret raw database SQL");
      });
      const service = new GithubAiIntelligencePersistenceIntegrationService({
        ...harness.dependencies,
        [dependencyName]: dependency,
      });

      let caught: unknown;

      try {
        await service.run(request());
      } catch (error) {
        caught = error;
      }

      expect(integrationError(caught).code).toBe(expectedCode);
      expect(JSON.stringify(caught)).not.toContain("secret");
      expect(harness.dependencies.createRunningManifest).not.toHaveBeenCalled();
      expect(harness.snapshots).toHaveLength(0);
    },
  );

  it("returns a stable sanitized error when running Manifest creation fails", async () => {
    const harness = persistenceHarness({ failManifestCreate: true });
    const service = new GithubAiIntelligencePersistenceIntegrationService(
      harness.dependencies,
    );

    let caught: unknown;

    try {
      await service.run(request());
    } catch (error) {
      caught = error;
    }

    expect(integrationError(caught)).toMatchObject({
      code: "GITHUB_AI_INTEGRATION_MANIFEST_CREATION_FAILED",
      manifestId: null,
    });
    expect(JSON.stringify(caught)).not.toMatch(/password|secret|sql/i);
    expect(harness.snapshots).toHaveLength(0);
  });

  it("rolls back Snapshot insertion when the atomic transaction fails after insert", async () => {
    const harness = persistenceHarness({ failAfterSnapshotInsert: true });
    const service = new GithubAiIntelligencePersistenceIntegrationService(
      harness.dependencies,
    );

    await expect(service.run(request())).rejects.toMatchObject({
      code: "GITHUB_AI_INTEGRATION_MANIFEST_FINALIZATION_FAILED",
      recoveryRequired: false,
    });
    expect(harness.snapshots).toHaveLength(0);
    expect([...harness.manifests.values()][0]).toMatchObject({
      lifecycle_status: "failed",
      snapshot_id: null,
      finished_at: finishedAt,
    });
  });

  it("rolls back Snapshot and Manifest attachment when the atomic transaction fails after attachment", async () => {
    const harness = persistenceHarness({ failAfterManifestAttachment: true });
    const service = new GithubAiIntelligencePersistenceIntegrationService(
      harness.dependencies,
    );

    await expect(service.run(request())).rejects.toMatchObject({
      code: "GITHUB_AI_INTEGRATION_MANIFEST_FINALIZATION_FAILED",
      recoveryRequired: false,
    });
    expect(harness.snapshots).toHaveLength(0);
    expect([...harness.manifests.values()][0]).toMatchObject({
      lifecycle_status: "failed",
      snapshot_id: null,
      manifest_payload: null,
      snapshot_digest: null,
    });
  });

  it("finalizes the running Manifest as failed after a definite transaction failure", async () => {
    const harness = persistenceHarness({ failPublishBeforeCommit: true });
    const service = new GithubAiIntelligencePersistenceIntegrationService(
      harness.dependencies,
    );

    await expect(service.run(request())).rejects.toMatchObject({
      code: "GITHUB_AI_INTEGRATION_MANIFEST_FINALIZATION_FAILED",
      recoveryRequired: false,
    });
    expect([...harness.manifests.values()][0]).toMatchObject({
      lifecycle_status: "failed",
      finished_at: finishedAt,
      failure_code: "GITHUB_AI_INTEGRATION_FINALIZATION_FAILED",
    });
  });

  it("recovers an uncertain RPC response through authoritative readback", async () => {
    const harness = persistenceHarness({ failPublishAfterCommit: true });
    const service = new GithubAiIntelligencePersistenceIntegrationService(
      harness.dependencies,
    );

    const result = await service.run(request());

    expect(result.lifecycleStatus).toBe("published");
    expect(result.lastKnownGood?.snapshotDigest).toBe(result.snapshotDigest);
  });

  it("returns safe Recovery Required for sustained transaction failure", async () => {
    const harness = persistenceHarness({
      persistentFinalizationFailure: true,
    });
    const service = new GithubAiIntelligencePersistenceIntegrationService(
      harness.dependencies,
    );

    let caught: unknown;

    try {
      await service.run(request());
    } catch (error) {
      caught = error;
    }

    const error = integrationError(caught);
    expect(error).toMatchObject({
      code: "GITHUB_AI_INTEGRATION_MANIFEST_FINALIZATION_FAILED",
      recoveryRequired: true,
    });
    expect(error.manifestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(JSON.stringify(error)).not.toMatch(
      /authorization|credential|password|sql/i,
    );
  });

  it("returns Recovery Required when finalization failure cannot be persisted", async () => {
    const harness = persistenceHarness({
      failPublishBeforeCommit: true,
      failManifestFailure: true,
    });
    const service = new GithubAiIntelligencePersistenceIntegrationService(
      harness.dependencies,
    );

    await expect(service.run(request())).rejects.toMatchObject({
      code: "GITHUB_AI_INTEGRATION_MANIFEST_FINALIZATION_FAILED",
      recoveryRequired: true,
    });
  });

  it("does not claim success when authoritative readback is unavailable", async () => {
    const harness = persistenceHarness({
      failReadbackAfterFinalization: true,
    });
    const service = new GithubAiIntelligencePersistenceIntegrationService(
      harness.dependencies,
    );

    await expect(service.run(request())).rejects.toMatchObject({
      code: "GITHUB_AI_INTEGRATION_AUTHORITATIVE_READBACK_FAILED",
      recoveryRequired: true,
    });
  });

  it("keeps a prior Published Last Known Good after a later Shadow run", async () => {
    const harness = persistenceHarness();
    const service = new GithubAiIntelligencePersistenceIntegrationService(
      harness.dependencies,
    );
    const published = await service.run(request());
    const shadow = await service.run(
      request({
        sourceIngestionRunId: runB,
        sourceCoverage: "partial",
        repositoryId: 2,
        missingCurrent: true,
      }),
    );

    expect(shadow.lifecycleStatus).toBe("shadow_complete");
    expect(shadow.lastKnownGood?.snapshotDigest).toBe(
      published.snapshotDigest,
    );
  });

  it("keeps a prior Published Last Known Good after a later failed run", async () => {
    const harness = persistenceHarness();
    const service = new GithubAiIntelligencePersistenceIntegrationService(
      harness.dependencies,
    );
    const published = await service.run(request());
    harness.dependencies.publish.mockRejectedValueOnce(
      new Error("transaction failed"),
    );

    await expect(
      service.run(
        request({ sourceIngestionRunId: runB, repositoryId: 2 }),
      ),
    ).rejects.toBeInstanceOf(
      GithubAiIntelligencePersistenceIntegrationError,
    );
    expect(harness.getLastKnownGood()?.snapshot.snapshot_digest).toBe(
      published.snapshotDigest,
    );
  });

  it("rejects invalid unified Context before any domain or persistence work", async () => {
    const harness = persistenceHarness();
    const service = new GithubAiIntelligencePersistenceIntegrationService(
      harness.dependencies,
    );
    const invalid = {
      ...request(),
      analysisContext: {
        ...request().analysisContext,
        classifierVersion: "future-classifier",
      },
    } as unknown as GithubAiIntelligencePersistenceIntegrationRequest;

    await expect(service.run(invalid)).rejects.toMatchObject({
      code: "GITHUB_AI_INTEGRATION_INVALID_INPUT",
    });
    expect(harness.snapshots).toHaveLength(0);
  });

  it("sanitizes a raw Owner mismatch returned by the atomic transaction", async () => {
    const harness = persistenceHarness();
    harness.dependencies.publish.mockRejectedValueOnce(
      new Error("owner mismatch SQL Authorization: service-role-secret"),
    );
    const service = new GithubAiIntelligencePersistenceIntegrationService(
      harness.dependencies,
    );

    let caught: unknown;

    try {
      await service.run(request());
    } catch (error) {
      caught = error;
    }

    expect(integrationError(caught).code).toBe(
      "GITHUB_AI_INTEGRATION_MANIFEST_FINALIZATION_FAILED",
    );
    expect(JSON.stringify(caught)).not.toMatch(
      /authorization|service-role-secret|sql/i,
    );
  });

  it("uses only server-side frozen boundaries and exposes no direct database write path", () => {
    const source = readFileSync(
      new URL(
        "./github-intelligence-persistence-integration-service.ts",
        import.meta.url,
      ),
      "utf8",
    );

    expect(source.startsWith('import "server-only";')).toBe(true);
    expect(source).not.toContain("createSupabaseAdminClient");
    expect(source).not.toContain('.from("');
    expect(source).not.toContain("service_role");
  });

  it("returns a stable error if Last Known Good cannot be read after terminal success", async () => {
    const harness = persistenceHarness({ failLastKnownGood: true });
    const service = new GithubAiIntelligencePersistenceIntegrationService(
      harness.dependencies,
    );

    let caught: unknown;

    try {
      await service.run(request());
    } catch (error) {
      caught = error;
    }

    expect(integrationError(caught)).toMatchObject({
      code: "GITHUB_AI_INTEGRATION_LAST_KNOWN_GOOD_READ_FAILED",
      recoveryRequired: false,
    });
    expect(JSON.stringify(caught)).not.toMatch(/password|secret|sql/i);
  });

  it("detects Owner mismatch during authoritative readback", async () => {
    const harness = persistenceHarness({ readbackOwnerId: otherOwnerId });
    const service = new GithubAiIntelligencePersistenceIntegrationService(
      harness.dependencies,
    );

    await expect(service.run(request())).rejects.toMatchObject({
      code: "GITHUB_AI_INTEGRATION_AUTHORITATIVE_READBACK_FAILED",
      recoveryRequired: true,
    });
  });
});
