import { describe, expect, it, vi } from "vitest";

import {
  GithubAcquisitionPersistenceError,
  GithubAcquisitionPersistenceService,
} from "@/features/ai-intelligence-center/ingestion/github-acquisition-persistence-service";
import type { NormalizedGithubRepositorySnapshot } from "@/features/ai-intelligence-center/ingestion/github-repository-domain";

vi.mock("server-only", () => ({}));

function snapshot(
  overrides: {
    repository?: Partial<NormalizedGithubRepositorySnapshot["repository"]>;
    metrics?: Partial<NormalizedGithubRepositorySnapshot["metrics"]>;
  } = {},
): NormalizedGithubRepositorySnapshot {
  return {
    repository: {
      githubRepositoryId: 123456789,
      ownerLogin: "openai",
      repositoryName: "example-ai",
      fullName: "openai/example-ai",
      htmlUrl: "https://github.com/openai/example-ai",
      description: "Example AI repository",
      language: "TypeScript",
      githubTopics: ["ai", "agents"],
      licenseSpdx: "MIT",
      isArchived: false,
      isFork: false,
      githubCreatedAt: "2025-01-01T00:00:00.000Z",
      githubUpdatedAt: "2026-08-11T01:00:00.000Z",
      githubPushedAt: "2026-08-11T00:30:00.000Z",
      ...overrides.repository,
    },
    metrics: {
      githubRepositoryId: 123456789,
      stars: 1200,
      forks: 120,
      openIssues: 12,
      observedAt: "2026-08-11T02:30:00.000Z",
      ...overrides.metrics,
    },
  };
}

function dependencies() {
  return {
    upsertRepositories: vi.fn().mockResolvedValue([
      { id: "repository-uuid", github_repository_id: 123456789 },
    ]),
    upsertMetrics: vi.fn().mockResolvedValue([{ id: "metrics-uuid" }]),
  };
}

async function expectPersistenceError(
  promise: Promise<unknown>,
  code: GithubAcquisitionPersistenceError["code"],
) {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(GithubAcquisitionPersistenceError);
    expect(error).toMatchObject({ code });
    return error as GithubAcquisitionPersistenceError;
  }

  throw new Error("Expected a GithubAcquisitionPersistenceError.");
}

describe("GithubAcquisitionPersistenceService", () => {
  it("maps and inserts a normalized repository before its metrics snapshot", async () => {
    const persistence = dependencies();
    const service = new GithubAcquisitionPersistenceService(persistence);

    const result = await service.persist([snapshot()]);

    expect(persistence.upsertRepositories).toHaveBeenCalledWith([
      {
        github_repository_id: 123456789,
        owner_login: "openai",
        repository_name: "example-ai",
        full_name: "openai/example-ai",
        html_url: "https://github.com/openai/example-ai",
        description: "Example AI repository",
        language: "TypeScript",
        github_topics: ["ai", "agents"],
        license_spdx: "MIT",
        is_archived: false,
        is_fork: false,
        github_created_at: "2025-01-01T00:00:00.000Z",
        github_updated_at: "2026-08-11T01:00:00.000Z",
        github_pushed_at: "2026-08-11T00:30:00.000Z",
        last_seen_at: "2026-08-11T02:30:00.000Z",
      },
    ]);
    expect(persistence.upsertMetrics).toHaveBeenCalledWith([
      {
        repository_id: "repository-uuid",
        observation_date: "2026-08-11",
        stars: 1200,
        forks: 120,
        open_issues: 12,
        observed_at: "2026-08-11T02:30:00.000Z",
      },
    ]);
    expect(
      persistence.upsertRepositories.mock.invocationCallOrder[0],
    ).toBeLessThan(persistence.upsertMetrics.mock.invocationCallOrder[0]);
    expect(result).toEqual({
      snapshotsReceived: 1,
      repositoriesPersisted: 1,
      metricsPersisted: 1,
    });
  });

  it("passes changed repository metadata through the frozen upsert boundary", async () => {
    const persistence = dependencies();
    const service = new GithubAcquisitionPersistenceService(persistence);

    await service.persist([snapshot()]);
    await service.persist([
      snapshot({
        repository: {
          repositoryName: "renamed-ai",
          fullName: "openai/renamed-ai",
          htmlUrl: "https://github.com/openai/renamed-ai",
          description: "Updated description",
          githubUpdatedAt: "2026-08-12T01:00:00.000Z",
        },
        metrics: {
          stars: 1300,
          observedAt: "2026-08-12T02:30:00.000Z",
        },
      }),
    ]);

    expect(persistence.upsertRepositories).toHaveBeenNthCalledWith(
      2,
      [
        expect.objectContaining({
          github_repository_id: 123456789,
          repository_name: "renamed-ai",
          full_name: "openai/renamed-ai",
          description: "Updated description",
          github_updated_at: "2026-08-12T01:00:00.000Z",
          last_seen_at: "2026-08-12T02:30:00.000Z",
        }),
      ],
    );
  });

  it("preserves distinct UTC dates for historical metrics snapshots", async () => {
    const persistence = dependencies();
    const service = new GithubAcquisitionPersistenceService(persistence);

    await service.persist([
      snapshot({ metrics: { observedAt: "2026-08-11T23:30:00.000Z" } }),
    ]);
    await service.persist([
      snapshot({
        metrics: {
          stars: 1250,
          observedAt: "2026-08-12T00:30:00.000Z",
        },
      }),
    ]);

    expect(persistence.upsertMetrics).toHaveBeenNthCalledWith(
      1,
      [expect.objectContaining({ observation_date: "2026-08-11" })],
    );
    expect(persistence.upsertMetrics).toHaveBeenNthCalledWith(
      2,
      [
        expect.objectContaining({
          observation_date: "2026-08-12",
          stars: 1250,
        }),
      ],
    );
  });

  it("treats an empty batch as a persistence-free no-op", async () => {
    const persistence = dependencies();
    const service = new GithubAcquisitionPersistenceService(persistence);

    await expect(service.persist([])).resolves.toEqual({
      snapshotsReceived: 0,
      repositoriesPersisted: 0,
      metricsPersisted: 0,
    });
    expect(persistence.upsertRepositories).not.toHaveBeenCalled();
    expect(persistence.upsertMetrics).not.toHaveBeenCalled();
  });

  it.each([
    snapshot({ metrics: { githubRepositoryId: 987654321 } }),
    snapshot({ metrics: { stars: -1 } }),
    snapshot({ metrics: { observedAt: "not-a-date" } }),
    snapshot({ repository: { ownerLogin: "" } }),
    snapshot({ repository: { githubCreatedAt: "not-a-date" } }),
  ])("rejects invalid domain data before persistence", async (input) => {
    const persistence = dependencies();
    const service = new GithubAcquisitionPersistenceService(persistence);

    await expectPersistenceError(
      service.persist([input]),
      "GITHUB_ACQUISITION_PERSISTENCE_INVALID_DATA",
    );
    expect(persistence.upsertRepositories).not.toHaveBeenCalled();
    expect(persistence.upsertMetrics).not.toHaveBeenCalled();
  });

  it("fails safely when repository persistence fails", async () => {
    const persistence = dependencies();
    const databaseSecret = "service-role-database-secret";
    persistence.upsertRepositories.mockRejectedValue(
      new Error(`Database failed with ${databaseSecret}`),
    );
    const service = new GithubAcquisitionPersistenceService(persistence);

    const error = await expectPersistenceError(
      service.persist([snapshot()]),
      "GITHUB_ACQUISITION_REPOSITORY_WRITE_FAILED",
    );

    expect(error.message).not.toContain(databaseSecret);
    expect(JSON.stringify(error)).not.toContain(databaseSecret);
    expect(persistence.upsertMetrics).not.toHaveBeenCalled();
  });

  it("fails before metrics when a persisted repository cannot be mapped", async () => {
    const persistence = dependencies();
    persistence.upsertRepositories.mockResolvedValue([]);
    const service = new GithubAcquisitionPersistenceService(persistence);

    await expectPersistenceError(
      service.persist([snapshot()]),
      "GITHUB_ACQUISITION_REPOSITORY_MAPPING_FAILED",
    );
    expect(persistence.upsertMetrics).not.toHaveBeenCalled();
  });

  it("reports a metrics failure after repository persistence without leaking details", async () => {
    const persistence = dependencies();
    const databaseSecret = "metrics-database-secret";
    persistence.upsertMetrics.mockRejectedValue(
      new Error(`Metrics failed with ${databaseSecret}`),
    );
    const service = new GithubAcquisitionPersistenceService(persistence);

    const error = await expectPersistenceError(
      service.persist([snapshot()]),
      "GITHUB_ACQUISITION_METRICS_WRITE_FAILED",
    );

    expect(error.repositoriesPersisted).toBe(1);
    expect(error.message).not.toContain(databaseSecret);
    expect(JSON.stringify(error)).not.toContain(databaseSecret);
  });

  it("rejects an empty metrics persistence result instead of reporting success", async () => {
    const persistence = dependencies();
    persistence.upsertMetrics.mockResolvedValue([]);
    const service = new GithubAcquisitionPersistenceService(persistence);

    const error = await expectPersistenceError(
      service.persist([snapshot()]),
      "GITHUB_ACQUISITION_METRICS_WRITE_FAILED",
    );

    expect(error.repositoriesPersisted).toBe(1);
  });
});
