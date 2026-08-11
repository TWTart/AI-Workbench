import "server-only";

import type {
  NormalizedGithubRepositorySearchPage,
  NormalizedGithubRepositorySnapshot,
} from "@/features/ai-intelligence-center/ingestion/github-repository-domain";

type UnknownRecord = Record<string, unknown>;

export class GithubRepositoryNormalizationError extends Error {
  readonly repositoryIndex: number | null;

  constructor(repositoryIndex: number | null = null) {
    super("GitHub repository response is invalid.");
    this.name = "GithubRepositoryNormalizationError";
    this.repositoryIndex = repositoryIndex;
  }
}

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireRecord(value: unknown): UnknownRecord {
  if (!isRecord(value)) {
    throw new GithubRepositoryNormalizationError();
  }

  return value;
}

function requireNonEmptyString(value: unknown) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new GithubRepositoryNormalizationError();
  }

  return value.trim();
}

function nullableString(value: unknown) {
  if (value === null || value === undefined) {
    return null;
  }

  return requireNonEmptyString(value);
}

function nullableText(value: unknown) {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value !== "string") {
    throw new GithubRepositoryNormalizationError();
  }

  return value;
}

function requireBoolean(value: unknown) {
  if (typeof value !== "boolean") {
    throw new GithubRepositoryNormalizationError();
  }

  return value;
}

function requireNonNegativeSafeInteger(value: unknown) {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 0
  ) {
    throw new GithubRepositoryNormalizationError();
  }

  return value;
}

function requirePositiveSafeInteger(value: unknown) {
  const parsed = requireNonNegativeSafeInteger(value);

  if (parsed === 0) {
    throw new GithubRepositoryNormalizationError();
  }

  return parsed;
}

function normalizeTimestamp(value: unknown, nullable = false): string | null {
  if (nullable && (value === null || value === undefined)) {
    return null;
  }

  if (typeof value !== "string" || value.trim().length === 0) {
    throw new GithubRepositoryNormalizationError();
  }

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    throw new GithubRepositoryNormalizationError();
  }

  return date.toISOString();
}

function normalizeRequiredTimestamp(value: unknown) {
  const normalized = normalizeTimestamp(value);

  if (normalized === null) {
    throw new GithubRepositoryNormalizationError();
  }

  return normalized;
}

function normalizeObservedAt(observedAt: Date) {
  if (!Number.isFinite(observedAt.getTime())) {
    throw new GithubRepositoryNormalizationError();
  }

  return observedAt.toISOString();
}

function normalizeGithubUrl(value: unknown) {
  const htmlUrl = requireNonEmptyString(value);
  let url: URL;

  try {
    url = new URL(htmlUrl);
  } catch {
    throw new GithubRepositoryNormalizationError();
  }

  const pathParts = url.pathname.split("/").filter(Boolean);

  if (
    url.protocol !== "https:" ||
    url.hostname !== "github.com" ||
    url.username.length > 0 ||
    url.password.length > 0 ||
    url.search.length > 0 ||
    url.hash.length > 0 ||
    pathParts.length !== 2
  ) {
    throw new GithubRepositoryNormalizationError();
  }

  return htmlUrl;
}

function normalizeTopics(value: unknown) {
  if (value === null || value === undefined) {
    return [];
  }

  if (!Array.isArray(value)) {
    throw new GithubRepositoryNormalizationError();
  }

  const topics = value.map(requireNonEmptyString);
  return [...new Set(topics)];
}

function normalizeLicense(value: unknown) {
  if (value === null || value === undefined) {
    return null;
  }

  const license = requireRecord(value);
  return nullableString(license.spdx_id);
}

export function normalizeGithubRepository(
  input: unknown,
  observedAt: Date,
): NormalizedGithubRepositorySnapshot {
  const repository = requireRecord(input);
  const owner = requireRecord(repository.owner);
  const githubRepositoryId = requirePositiveSafeInteger(repository.id);
  const normalizedObservedAt = normalizeObservedAt(observedAt);

  return {
    repository: {
      githubRepositoryId,
      ownerLogin: requireNonEmptyString(owner.login),
      repositoryName: requireNonEmptyString(repository.name),
      fullName: requireNonEmptyString(repository.full_name),
      htmlUrl: normalizeGithubUrl(repository.html_url),
      description: nullableText(repository.description),
      language: nullableString(repository.language),
      githubTopics: normalizeTopics(repository.topics),
      licenseSpdx: normalizeLicense(repository.license),
      isArchived: requireBoolean(repository.archived),
      isFork: requireBoolean(repository.fork),
      githubCreatedAt: normalizeRequiredTimestamp(repository.created_at),
      githubUpdatedAt: normalizeRequiredTimestamp(repository.updated_at),
      githubPushedAt: normalizeTimestamp(repository.pushed_at, true),
    },
    metrics: {
      githubRepositoryId,
      stars: requireNonNegativeSafeInteger(repository.stargazers_count),
      forks: requireNonNegativeSafeInteger(repository.forks_count),
      openIssues: requireNonNegativeSafeInteger(repository.open_issues_count),
      observedAt: normalizedObservedAt,
    },
  };
}

export function normalizeGithubRepositorySearchResponse(
  input: unknown,
  observedAt: Date,
): NormalizedGithubRepositorySearchPage {
  const response = requireRecord(input);

  if (!Array.isArray(response.items)) {
    throw new GithubRepositoryNormalizationError();
  }

  const repositories = response.items.map((repository, index) => {
    try {
      return normalizeGithubRepository(repository, observedAt);
    } catch (error) {
      if (error instanceof GithubRepositoryNormalizationError) {
        throw new GithubRepositoryNormalizationError(index);
      }

      throw error;
    }
  });

  return {
    totalCount: requireNonNegativeSafeInteger(response.total_count),
    incompleteResults: requireBoolean(response.incomplete_results),
    repositories,
  };
}
