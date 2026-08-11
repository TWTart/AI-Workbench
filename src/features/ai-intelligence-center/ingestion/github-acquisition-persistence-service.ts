import "server-only";

import type { NormalizedGithubRepositorySnapshot } from "@/features/ai-intelligence-center/ingestion/github-repository-domain";
import {
  upsertGithubRepositoryMetrics,
  type GithubMetricsPersistenceInput,
} from "@/features/ai-intelligence-center/repositories/github-metrics-repository";
import {
  upsertGithubRepositories,
  type GithubRepositoryPersistenceInput,
} from "@/features/ai-intelligence-center/repositories/github-repository";

type PersistedRepositoryIdentity = {
  id: string;
  github_repository_id: number;
};

type PersistenceDependencies = {
  upsertRepositories(
    inputs: readonly GithubRepositoryPersistenceInput[],
  ): Promise<readonly PersistedRepositoryIdentity[]>;
  upsertMetrics(
    inputs: readonly GithubMetricsPersistenceInput[],
  ): Promise<readonly unknown[]>;
};

type NormalizedPersistenceSnapshot = {
  repositoryInput: GithubRepositoryPersistenceInput;
  metrics: {
    githubRepositoryId: number;
    stars: number;
    forks: number;
    openIssues: number;
    observedAt: string;
  };
};

export type GithubAcquisitionPersistenceResult = {
  snapshotsReceived: number;
  repositoriesPersisted: number;
  metricsPersisted: number;
};

export type GithubAcquisitionPersistenceErrorCode =
  | "GITHUB_ACQUISITION_PERSISTENCE_INVALID_DATA"
  | "GITHUB_ACQUISITION_REPOSITORY_WRITE_FAILED"
  | "GITHUB_ACQUISITION_REPOSITORY_MAPPING_FAILED"
  | "GITHUB_ACQUISITION_METRICS_WRITE_FAILED";

const persistenceErrorMessages: Record<
  GithubAcquisitionPersistenceErrorCode,
  string
> = {
  GITHUB_ACQUISITION_PERSISTENCE_INVALID_DATA:
    "GitHub acquisition data is invalid for persistence.",
  GITHUB_ACQUISITION_REPOSITORY_WRITE_FAILED:
    "GitHub repository persistence integration failed.",
  GITHUB_ACQUISITION_REPOSITORY_MAPPING_FAILED:
    "GitHub repository persistence mapping failed.",
  GITHUB_ACQUISITION_METRICS_WRITE_FAILED:
    "GitHub metrics persistence integration failed.",
};

export class GithubAcquisitionPersistenceError extends Error {
  readonly code: GithubAcquisitionPersistenceErrorCode;
  readonly repositoriesPersisted: number;

  constructor(
    code: GithubAcquisitionPersistenceErrorCode,
    repositoriesPersisted = 0,
  ) {
    super(persistenceErrorMessages[code]);
    this.name = "GithubAcquisitionPersistenceError";
    this.code = code;
    this.repositoriesPersisted = repositoriesPersisted;
  }
}

const defaultDependencies: PersistenceDependencies = {
  upsertRepositories: upsertGithubRepositories,
  upsertMetrics: upsertGithubRepositoryMetrics,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidData(): never {
  throw new GithubAcquisitionPersistenceError(
    "GITHUB_ACQUISITION_PERSISTENCE_INVALID_DATA",
  );
}

function requireNonEmptyString(value: unknown) {
  if (typeof value !== "string" || value.trim().length === 0) {
    return invalidData();
  }

  return value;
}

function nullableString(value: unknown) {
  if (value === null) {
    return null;
  }

  if (typeof value !== "string") {
    return invalidData();
  }

  return value;
}

function requireBoolean(value: unknown) {
  if (typeof value !== "boolean") {
    return invalidData();
  }

  return value;
}

function requirePositiveSafeInteger(value: unknown) {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value <= 0
  ) {
    return invalidData();
  }

  return value;
}

function requireNonNegativeSafeInteger(value: unknown) {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 0
  ) {
    return invalidData();
  }

  return value;
}

function normalizeTimestamp(value: unknown, nullable = false): string | null {
  if (nullable && value === null) {
    return null;
  }

  if (typeof value !== "string" || value.trim().length === 0) {
    return invalidData();
  }

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return invalidData();
  }

  return date.toISOString();
}

function requireTimestamp(value: unknown) {
  const normalized = normalizeTimestamp(value);
  return normalized ?? invalidData();
}

function normalizeTopics(value: unknown) {
  if (
    !Array.isArray(value) ||
    value.some(
      (topic) => typeof topic !== "string" || topic.trim().length === 0,
    )
  ) {
    return invalidData();
  }

  return [...value];
}

function normalizeSnapshot(input: unknown): NormalizedPersistenceSnapshot {
  if (!isRecord(input) || !isRecord(input.repository) || !isRecord(input.metrics)) {
    return invalidData();
  }

  const repository = input.repository;
  const metrics = input.metrics;
  const githubRepositoryId = requirePositiveSafeInteger(
    repository.githubRepositoryId,
  );
  const metricsGithubRepositoryId = requirePositiveSafeInteger(
    metrics.githubRepositoryId,
  );

  if (githubRepositoryId !== metricsGithubRepositoryId) {
    return invalidData();
  }

  const observedAt = requireTimestamp(metrics.observedAt);

  return {
    repositoryInput: {
      github_repository_id: githubRepositoryId,
      owner_login: requireNonEmptyString(repository.ownerLogin),
      repository_name: requireNonEmptyString(repository.repositoryName),
      full_name: requireNonEmptyString(repository.fullName),
      html_url: requireNonEmptyString(repository.htmlUrl),
      description: nullableString(repository.description),
      language: nullableString(repository.language),
      github_topics: normalizeTopics(repository.githubTopics),
      license_spdx: nullableString(repository.licenseSpdx),
      is_archived: requireBoolean(repository.isArchived),
      is_fork: requireBoolean(repository.isFork),
      github_created_at: requireTimestamp(repository.githubCreatedAt),
      github_updated_at: requireTimestamp(repository.githubUpdatedAt),
      github_pushed_at: normalizeTimestamp(repository.githubPushedAt, true),
      last_seen_at: observedAt,
    },
    metrics: {
      githubRepositoryId,
      stars: requireNonNegativeSafeInteger(metrics.stars),
      forks: requireNonNegativeSafeInteger(metrics.forks),
      openIssues: requireNonNegativeSafeInteger(metrics.openIssues),
      observedAt,
    },
  };
}

function mapPersistedRepositories(
  rows: readonly PersistedRepositoryIdentity[],
  expectedGithubRepositoryIds: ReadonlySet<number>,
) {
  const repositoryIdByGithubId = new Map<number, string>();

  for (const row of rows) {
    if (
      !isRecord(row) ||
      typeof row.id !== "string" ||
      row.id.trim().length === 0 ||
      typeof row.github_repository_id !== "number" ||
      !Number.isSafeInteger(row.github_repository_id) ||
      row.github_repository_id <= 0 ||
      !expectedGithubRepositoryIds.has(row.github_repository_id) ||
      repositoryIdByGithubId.has(row.github_repository_id)
    ) {
      throw new GithubAcquisitionPersistenceError(
        "GITHUB_ACQUISITION_REPOSITORY_MAPPING_FAILED",
        rows.length,
      );
    }

    repositoryIdByGithubId.set(row.github_repository_id, row.id);
  }

  if (repositoryIdByGithubId.size !== expectedGithubRepositoryIds.size) {
    throw new GithubAcquisitionPersistenceError(
      "GITHUB_ACQUISITION_REPOSITORY_MAPPING_FAILED",
      rows.length,
    );
  }

  return repositoryIdByGithubId;
}

export class GithubAcquisitionPersistenceService {
  private readonly dependencies: PersistenceDependencies;

  constructor(dependencies: PersistenceDependencies = defaultDependencies) {
    this.dependencies = dependencies;
  }

  async persist(
    snapshots: readonly NormalizedGithubRepositorySnapshot[],
  ): Promise<GithubAcquisitionPersistenceResult> {
    if (!Array.isArray(snapshots)) {
      return invalidData();
    }

    if (snapshots.length === 0) {
      return {
        snapshotsReceived: 0,
        repositoriesPersisted: 0,
        metricsPersisted: 0,
      };
    }

    const normalizedSnapshots = snapshots.map(normalizeSnapshot);
    const expectedGithubRepositoryIds = new Set(
      normalizedSnapshots.map(
        ({ repositoryInput }) => repositoryInput.github_repository_id,
      ),
    );
    let repositoryRows: readonly PersistedRepositoryIdentity[];

    try {
      repositoryRows = await this.dependencies.upsertRepositories(
        normalizedSnapshots.map(({ repositoryInput }) => repositoryInput),
      );
    } catch {
      throw new GithubAcquisitionPersistenceError(
        "GITHUB_ACQUISITION_REPOSITORY_WRITE_FAILED",
      );
    }

    if (!Array.isArray(repositoryRows)) {
      throw new GithubAcquisitionPersistenceError(
        "GITHUB_ACQUISITION_REPOSITORY_MAPPING_FAILED",
      );
    }

    const repositoryIdByGithubId = mapPersistedRepositories(
      repositoryRows,
      expectedGithubRepositoryIds,
    );
    const metricsInputs = normalizedSnapshots.map(({ metrics }) => {
      const repositoryId = repositoryIdByGithubId.get(
        metrics.githubRepositoryId,
      );

      if (!repositoryId) {
        throw new GithubAcquisitionPersistenceError(
          "GITHUB_ACQUISITION_REPOSITORY_MAPPING_FAILED",
          repositoryRows.length,
        );
      }

      return {
        repository_id: repositoryId,
        observation_date: metrics.observedAt.slice(0, 10),
        stars: metrics.stars,
        forks: metrics.forks,
        open_issues: metrics.openIssues,
        observed_at: metrics.observedAt,
      } satisfies GithubMetricsPersistenceInput;
    });
    const expectedMetricsCount = new Set(
      metricsInputs.map(
        (input) => `${input.repository_id}:${input.observation_date}`,
      ),
    ).size;
    let metricRows: readonly unknown[];

    try {
      metricRows = await this.dependencies.upsertMetrics(metricsInputs);
    } catch {
      throw new GithubAcquisitionPersistenceError(
        "GITHUB_ACQUISITION_METRICS_WRITE_FAILED",
        repositoryRows.length,
      );
    }

    if (
      !Array.isArray(metricRows) ||
      metricRows.length !== expectedMetricsCount
    ) {
      throw new GithubAcquisitionPersistenceError(
        "GITHUB_ACQUISITION_METRICS_WRITE_FAILED",
        repositoryRows.length,
      );
    }

    return {
      snapshotsReceived: snapshots.length,
      repositoriesPersisted: repositoryRows.length,
      metricsPersisted: metricRows.length,
    };
  }
}
