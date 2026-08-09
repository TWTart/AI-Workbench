import { createClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  findGithubRepositoryByGithubRepositoryId,
  findGithubRepositoryById,
  GithubRepositoryPersistenceError,
  type GithubRepositoryPersistenceInput,
  upsertGithubRepositories,
  upsertGithubRepository,
} from "@/features/ai-intelligence-center/repositories/github-repository";
import {
  GithubMetricsPersistenceError,
  type GithubMetricsPersistenceInput,
  upsertGithubRepositoryMetric,
  upsertGithubRepositoryMetrics,
} from "@/features/ai-intelligence-center/repositories/github-metrics-repository";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  Database,
  GithubAiRepositoryMetricRow,
  GithubAiRepositoryRow,
} from "@/lib/supabase/database.types";

vi.mock("server-only", () => ({}));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: vi.fn(),
}));

const ownerA = "11111111-1111-4111-8111-111111111111";
const ownerB = "22222222-2222-4222-8222-222222222222";

type PersistedTable = "github_ai_repositories" | "github_ai_repository_metrics";

type CapturedRequest = {
  method: string;
  table: PersistedTable;
  onConflict: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function recordsFrom(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value) && value.every(isRecord)) {
    return value;
  }

  if (isRecord(value)) {
    return [value];
  }

  throw new Error("Unexpected test request body.");
}

function stringValue(record: Record<string, unknown>, key: string): string {
  const value = record[key];

  if (typeof value !== "string") {
    throw new Error(`Expected ${key} to be a string.`);
  }

  return value;
}

function nullableStringValue(
  record: Record<string, unknown>,
  key: string,
): string | null {
  const value = record[key];

  if (value === null) {
    return null;
  }

  return stringValue(record, key);
}

function optionalStringValue(
  record: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = record[key];

  if (value === undefined) {
    return undefined;
  }

  return stringValue(record, key);
}

function numberValue(record: Record<string, unknown>, key: string): number {
  const value = record[key];

  if (typeof value !== "number") {
    throw new Error(`Expected ${key} to be a number.`);
  }

  return value;
}

function booleanValue(record: Record<string, unknown>, key: string): boolean {
  const value = record[key];

  if (typeof value !== "boolean") {
    throw new Error(`Expected ${key} to be a boolean.`);
  }

  return value;
}

function stringArrayValue(record: Record<string, unknown>, key: string): string[] {
  const value = record[key];

  if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) {
    throw new Error(`Expected ${key} to be a string array.`);
  }

  return value;
}

function jsonResponse(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" },
  });
}

class InMemoryPostgrest {
  repositories: GithubAiRepositoryRow[] = [];
  metrics: GithubAiRepositoryMetricRow[] = [];
  requests: CapturedRequest[] = [];

  private failureTable: PersistedTable | null = null;
  private sequence = 0;

  failNext(table: PersistedTable) {
    this.failureTable = table;
  }

  lastConflictTarget(table: PersistedTable) {
    return [...this.requests]
      .reverse()
      .find((request) => request.table === table && request.method === "POST")
      ?.onConflict;
  }

  readonly fetch: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const tableName = url.pathname.split("/").at(-1);

    if (
      tableName !== "github_ai_repositories" &&
      tableName !== "github_ai_repository_metrics"
    ) {
      return jsonResponse({ message: "Unknown test table." }, 404);
    }

    const table: PersistedTable = tableName;
    this.requests.push({
      method: request.method,
      table,
      onConflict: url.searchParams.get("on_conflict"),
    });

    if (this.failureTable === table) {
      this.failureTable = null;
      return jsonResponse(
        {
          message: "database failure with SUPABASE_SERVICE_ROLE_KEY=secret-value",
          details: "Authorization: Bearer secret-value",
        },
        500,
      );
    }

    if (request.method === "GET" && table === "github_ai_repositories") {
      return this.readRepositories(url);
    }

    if (request.method === "POST" && table === "github_ai_repositories") {
      return this.writeRepositories(await request.json());
    }

    if (request.method === "POST" && table === "github_ai_repository_metrics") {
      return this.writeMetrics(await request.json());
    }

    return jsonResponse({ message: "Unsupported test operation." }, 405);
  };

  private nextTimestamp() {
    this.sequence += 1;
    return `2026-08-10T00:00:${String(this.sequence).padStart(2, "0")}.000Z`;
  }

  private nextId(prefix: string) {
    this.sequence += 1;
    return `${prefix}0000000-0000-4000-8000-${String(this.sequence).padStart(12, "0")}`;
  }

  private readRepositories(url: URL) {
    const ownerId = url.searchParams.get("owner_id")?.replace(/^eq\./, "");
    const githubFilter = url.searchParams.get("github_repository_id");
    const internalId = url.searchParams.get("id")?.replace(/^eq\./, "");
    let repositories = this.repositories.filter((row) => row.owner_id === ownerId);

    if (githubFilter?.startsWith("eq.")) {
      const githubRepositoryId = Number(githubFilter.slice(3));
      repositories = repositories.filter(
        (row) => row.github_repository_id === githubRepositoryId,
      );
    } else if (githubFilter?.startsWith("in.(") && githubFilter.endsWith(")")) {
      const githubRepositoryIds = new Set(
        githubFilter.slice(4, -1).split(",").map(Number),
      );
      repositories = repositories.filter((row) =>
        githubRepositoryIds.has(row.github_repository_id),
      );
    }

    if (internalId) {
      repositories = repositories.filter((row) => row.id === internalId);
    }

    return jsonResponse(repositories);
  }

  private writeRepositories(body: unknown) {
    const results = recordsFrom(body).map((record) => {
      const ownerId = stringValue(record, "owner_id");
      const githubRepositoryId = numberValue(record, "github_repository_id");
      const existingIndex = this.repositories.findIndex(
        (row) =>
          row.owner_id === ownerId &&
          row.github_repository_id === githubRepositoryId,
      );
      const existing = this.repositories[existingIndex];
      const now = this.nextTimestamp();
      const row: GithubAiRepositoryRow = {
        id: existing?.id ?? this.nextId("a"),
        owner_id: ownerId,
        github_repository_id: githubRepositoryId,
        owner_login: stringValue(record, "owner_login"),
        repository_name: stringValue(record, "repository_name"),
        full_name: stringValue(record, "full_name"),
        html_url: stringValue(record, "html_url"),
        description: nullableStringValue(record, "description"),
        language: nullableStringValue(record, "language"),
        github_topics: stringArrayValue(record, "github_topics"),
        license_spdx: nullableStringValue(record, "license_spdx"),
        is_archived: booleanValue(record, "is_archived"),
        is_fork: booleanValue(record, "is_fork"),
        github_created_at: stringValue(record, "github_created_at"),
        github_updated_at: stringValue(record, "github_updated_at"),
        github_pushed_at: nullableStringValue(record, "github_pushed_at"),
        first_seen_at:
          optionalStringValue(record, "first_seen_at") ?? existing?.first_seen_at ?? now,
        last_seen_at: stringValue(record, "last_seen_at"),
        created_at: existing?.created_at ?? now,
        updated_at: now,
      };

      if (existingIndex === -1) {
        this.repositories.push(row);
      } else {
        this.repositories[existingIndex] = row;
      }

      return row;
    });

    return jsonResponse(results, 201);
  }

  private writeMetrics(body: unknown) {
    const records = recordsFrom(body);

    for (const record of records) {
      if (
        numberValue(record, "stars") < 0 ||
        numberValue(record, "forks") < 0 ||
        numberValue(record, "open_issues") < 0
      ) {
        return jsonResponse({ message: "metrics check constraint failed" }, 400);
      }

      const ownerId = stringValue(record, "owner_id");
      const repositoryId = stringValue(record, "repository_id");
      const repositoryExists = this.repositories.some(
        (repository) =>
          repository.id === repositoryId && repository.owner_id === ownerId,
      );

      if (!repositoryExists) {
        return jsonResponse({ message: "repository owner foreign key failed" }, 409);
      }
    }

    const results = records.map((record) => {
      const ownerId = stringValue(record, "owner_id");
      const repositoryId = stringValue(record, "repository_id");
      const observationDate = stringValue(record, "observation_date");
      const existingIndex = this.metrics.findIndex(
        (row) =>
          row.owner_id === ownerId &&
          row.repository_id === repositoryId &&
          row.observation_date === observationDate,
      );
      const existing = this.metrics[existingIndex];
      const row: GithubAiRepositoryMetricRow = {
        id: existing?.id ?? this.nextId("b"),
        owner_id: ownerId,
        repository_id: repositoryId,
        observation_date: observationDate,
        stars: numberValue(record, "stars"),
        forks: numberValue(record, "forks"),
        open_issues: numberValue(record, "open_issues"),
        observed_at: stringValue(record, "observed_at"),
      };

      if (existingIndex === -1) {
        this.metrics.push(row);
      } else {
        this.metrics[existingIndex] = row;
      }

      return row;
    });

    return jsonResponse(results, 201);
  }
}

function repositoryInput(
  overrides: Partial<GithubRepositoryPersistenceInput> = {},
): GithubRepositoryPersistenceInput {
  return {
    github_repository_id: 101,
    owner_login: "openai",
    repository_name: "codex",
    full_name: "openai/codex",
    html_url: "https://github.com/openai/codex",
    description: "Coding agent",
    language: "Rust",
    github_topics: ["ai", "coding-agent"],
    license_spdx: "Apache-2.0",
    is_archived: false,
    is_fork: false,
    github_created_at: "2025-01-01T00:00:00.000Z",
    github_updated_at: "2026-08-09T00:00:00.000Z",
    github_pushed_at: "2026-08-09T00:00:00.000Z",
    last_seen_at: "2026-08-10T00:00:00.000Z",
    ...overrides,
  };
}

function metricsInput(
  repositoryId: string,
  overrides: Partial<GithubMetricsPersistenceInput> = {},
): GithubMetricsPersistenceInput {
  return {
    repository_id: repositoryId,
    observation_date: "2026-08-10",
    stars: 100,
    forks: 10,
    open_issues: 5,
    observed_at: "2026-08-10T01:00:00.000Z",
    ...overrides,
  };
}

describe("AI Intelligence repository and metrics persistence", () => {
  let database: InMemoryPostgrest;

  beforeEach(() => {
    database = new InMemoryPostgrest();
    const client = createClient<Database>(
      "https://test.supabase.co",
      "test-service-role-key",
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
        global: { fetch: database.fetch },
      },
    );

    vi.stubEnv("OWNER_USER_ID", ownerA);
    vi.mocked(createSupabaseAdminClient).mockReturnValue(client);
  });

  it("inserts and queries a repository with the authoritative owner", async () => {
    const spoofedInput = { ...repositoryInput(), owner_id: ownerB };
    const inserted = await upsertGithubRepository(spoofedInput);

    expect(inserted.owner_id).toBe(ownerA);
    expect(database.repositories).toHaveLength(1);
    expect(database.lastConflictTarget("github_ai_repositories")).toBe(
      "owner_id,github_repository_id",
    );
    await expect(
      findGithubRepositoryByGithubRepositoryId(inserted.github_repository_id),
    ).resolves.toEqual(inserted);
    await expect(findGithubRepositoryById(inserted.id)).resolves.toEqual(inserted);
  });

  it("updates the same repository idempotently without resetting first_seen_at", async () => {
    const first = await upsertGithubRepository(repositoryInput());
    const updated = await upsertGithubRepository(
      repositoryInput({
        description: "Updated description",
        github_topics: ["ai", "agent"],
        github_updated_at: "2026-08-10T02:00:00.000Z",
        last_seen_at: "2026-08-10T02:00:00.000Z",
      }),
    );
    await upsertGithubRepository(repositoryInput({ last_seen_at: updated.last_seen_at }));

    expect(updated.id).toBe(first.id);
    expect(updated.first_seen_at).toBe(first.first_seen_at);
    expect(updated.last_seen_at).toBe("2026-08-10T02:00:00.000Z");
    expect(database.repositories).toHaveLength(1);
  });

  it("keeps repository reads owner-scoped", async () => {
    vi.stubEnv("OWNER_USER_ID", ownerB);
    const otherOwnerRepository = await upsertGithubRepository(repositoryInput());
    vi.stubEnv("OWNER_USER_ID", ownerA);

    await expect(
      findGithubRepositoryByGithubRepositoryId(
        otherOwnerRepository.github_repository_id,
      ),
    ).resolves.toBeNull();
    await expect(findGithubRepositoryById(otherOwnerRepository.id)).resolves.toBeNull();
  });

  it("treats an empty repository batch as a database-free no-op", async () => {
    vi.mocked(createSupabaseAdminClient).mockClear();

    await expect(upsertGithubRepositories([])).resolves.toEqual([]);
    expect(createSupabaseAdminClient).not.toHaveBeenCalled();
    expect(database.requests).toHaveLength(0);
  });

  it("returns a stable repository error without leaking database details", async () => {
    database.failNext("github_ai_repositories");

    await expect(upsertGithubRepository(repositoryInput())).rejects.toEqual(
      new GithubRepositoryPersistenceError(),
    );
    await expect(upsertGithubRepository(repositoryInput())).resolves.toBeDefined();
    expect(new GithubRepositoryPersistenceError().message).not.toContain("secret-value");
  });

  it("upserts same-day metrics and retains a new row for the next day", async () => {
    const repository = await upsertGithubRepository(repositoryInput());
    const spoofedMetric = { ...metricsInput(repository.id), owner_id: ownerB };
    const first = await upsertGithubRepositoryMetric(spoofedMetric);
    const sameDay = await upsertGithubRepositoryMetric(
      metricsInput(repository.id, {
        stars: 120,
        forks: 12,
        observed_at: "2026-08-10T02:00:00.000Z",
      }),
    );
    const nextDay = await upsertGithubRepositoryMetric(
      metricsInput(repository.id, {
        observation_date: "2026-08-11",
        stars: 130,
        forks: 13,
        observed_at: "2026-08-11T01:00:00.000Z",
      }),
    );

    expect(first.owner_id).toBe(ownerA);
    expect(sameDay.id).toBe(first.id);
    expect(sameDay.stars).toBe(120);
    expect(nextDay.id).not.toBe(first.id);
    expect(database.metrics).toHaveLength(2);
    expect(database.lastConflictTarget("github_ai_repository_metrics")).toBe(
      "owner_id,repository_id,observation_date",
    );
  });

  it("rejects cross-owner repository metrics and passes negative values to database checks", async () => {
    vi.stubEnv("OWNER_USER_ID", ownerB);
    const otherOwnerRepository = await upsertGithubRepository(repositoryInput());
    vi.stubEnv("OWNER_USER_ID", ownerA);

    await expect(
      upsertGithubRepositoryMetric(metricsInput(otherOwnerRepository.id)),
    ).rejects.toBeInstanceOf(GithubMetricsPersistenceError);

    const ownerRepository = await upsertGithubRepository(
      repositoryInput({ github_repository_id: 202, full_name: "openai/agents" }),
    );
    await expect(
      upsertGithubRepositoryMetric(metricsInput(ownerRepository.id, { stars: -1 })),
    ).rejects.toBeInstanceOf(GithubMetricsPersistenceError);
    expect(database.metrics).toHaveLength(0);
  });

  it("handles empty metrics and database failures without false success", async () => {
    vi.mocked(createSupabaseAdminClient).mockClear();
    await expect(upsertGithubRepositoryMetrics([])).resolves.toEqual([]);
    expect(createSupabaseAdminClient).not.toHaveBeenCalled();

    const repository = await upsertGithubRepository(repositoryInput());
    database.failNext("github_ai_repository_metrics");
    await expect(
      upsertGithubRepositoryMetric(metricsInput(repository.id)),
    ).rejects.toEqual(new GithubMetricsPersistenceError());
    expect(new GithubMetricsPersistenceError().message).not.toContain("secret-value");
  });
});
