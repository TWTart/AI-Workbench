import { createClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { classifyGithubAiRepository } from "@/features/ai-intelligence-center/intelligence/classification/github-ai-classifier";
import { calculateGithubAiRepositoryGrowth } from "@/features/ai-intelligence-center/intelligence/growth/github-ai-growth-calculator";
import { rankGithubAiRepositories } from "@/features/ai-intelligence-center/intelligence/ranking/github-ai-ranking-engine";
import {
  createGithubAiRankingSnapshot,
  type GithubAiRankingSnapshot,
  type GithubAiSnapshotCandidate,
} from "@/features/ai-intelligence-center/intelligence/snapshot/github-ai-ranking-snapshot";
import type { NormalizedGithubRepository } from "@/features/ai-intelligence-center/ingestion/github-repository-domain";
import {
  createRunningGithubAiAnalysisManifest,
  findGithubAiAnalysisManifestById,
  findGithubAiAnalysisManifestByIdentity,
  findGithubAiAnalysisManifestStatusById,
  GithubAiAnalysisManifestPersistenceError,
  type GithubAiRunningManifestPersistenceInput,
} from "@/features/ai-intelligence-center/repositories/github-analysis-manifest-repository";
import {
  createGithubAiRankingSnapshotRecord,
  findGithubAiRankingSnapshotByDigest,
  findGithubAiRankingSnapshotById,
  GithubAiRankingSnapshotConflictError,
  GithubAiRankingSnapshotPersistenceError,
} from "@/features/ai-intelligence-center/repositories/github-ranking-snapshot-repository";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  Database,
  GithubAiAnalysisManifestRow,
  GithubAiIngestionRunRow,
  GithubAiRankingSnapshotRow,
} from "@/lib/supabase/database.types";

vi.mock("server-only", () => ({}));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: vi.fn(),
}));

const ownerA = "11111111-1111-4111-8111-111111111111";
const ownerB = "22222222-2222-4222-8222-222222222222";
const runA1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const runA2 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
const runB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1";
const analysisAt = "2026-08-11T00:00:00.000Z";
const analysisDate = "2026-08-11";
const startedAt = "2026-08-11T00:00:01.000Z";
const finishedAt = "2026-08-11T00:10:00.000Z";

type TableName =
  | "github_ai_ingestion_runs"
  | "github_ai_ranking_snapshots"
  | "github_ai_analysis_manifests";

type HttpMethod = "GET" | "POST" | "PATCH";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function recordValue(value: unknown) {
  if (!isRecord(value)) {
    throw new Error("Expected an object payload.");
  }

  return value;
}

function stringValue(record: Record<string, unknown>, key: string) {
  const value = record[key];

  if (typeof value !== "string") {
    throw new Error(`Expected ${key} to be a string.`);
  }

  return value;
}

function nullableString(record: Record<string, unknown>, key: string) {
  const value = record[key];

  if (value === null || typeof value === "string") {
    return value;
  }

  throw new Error(`Expected ${key} to be a nullable string.`);
}

function numberValue(record: Record<string, unknown>, key: string) {
  const value = record[key];

  if (typeof value !== "number") {
    throw new Error(`Expected ${key} to be a number.`);
  }

  return value;
}

function jsonResponse(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function repository(): NormalizedGithubRepository {
  return {
    githubRepositoryId: 1,
    ownerLogin: "example",
    repositoryName: "code-generation-toolkit",
    fullName: "example/code-generation-toolkit",
    htmlUrl: "https://github.com/example/code-generation-toolkit",
    description: "A deterministic coding assistant",
    language: "TypeScript",
    githubTopics: ["code-generation"],
    licenseSpdx: "MIT",
    isArchived: false,
    isFork: false,
    githubCreatedAt: "2025-01-01T00:00:00.000Z",
    githubUpdatedAt: analysisAt,
    githubPushedAt: analysisAt,
  };
}

function snapshotFixture(): GithubAiRankingSnapshot {
  const normalizedRepository = repository();
  const matchedProfileIds = ["coding-ai"];
  const classification = classifyGithubAiRepository({
    taxonomyVersion: "github-ai-taxonomy-v1",
    repository: normalizedRepository,
    matchedProfileIds,
  });
  const metricsHistory = [
    {
      githubRepositoryId: 1,
      stars: 90,
      forks: 19,
      openIssues: 4,
      observedAt: "2026-08-10T09:00:00.000Z",
    },
    {
      githubRepositoryId: 1,
      stars: 100,
      forks: 20,
      openIssues: 5,
      observedAt: "2026-08-11T09:00:00.000Z",
    },
  ];
  const growth = calculateGithubAiRepositoryGrowth({
    classification,
    analysisDate,
    repositoryFirstSeenAt: "2026-08-01T00:00:00.000Z",
    sourceCoverage: "complete",
    metricsHistory,
  });
  const candidate: GithubAiSnapshotCandidate = {
    repository: normalizedRepository,
    classification,
    growth,
    matchedProfileIds,
    repositoryFirstSeenAt: "2026-08-01T00:00:00.000Z",
    metricsHistory,
  };
  const rankingResult = rankGithubAiRepositories({
    taxonomyVersion: "github-ai-taxonomy-v1",
    analysisAt,
    analysisDate,
    sourceCoverage: "complete",
    candidates: [candidate],
  });

  return createGithubAiRankingSnapshot({
    searchProfileRegistryVersion: "github-ai-search-profiles-v1",
    rankingResult,
    candidates: [candidate],
  });
}

function runRow(
  id: string,
  ownerId: string,
  status: "succeeded" | "partial" = "succeeded",
): GithubAiIngestionRunRow {
  return {
    id,
    owner_id: ownerId,
    scheduled_for: analysisAt,
    status,
    started_at: startedAt,
    finished_at: finishedAt,
    requests_count: 1,
    candidates_count: 1,
    unique_repositories_count: 1,
    updated_repositories_count: 1,
    ranked_repositories_count: 0,
    rate_limit_remaining: null,
    rate_limit_reset_at: null,
    failure_code: null,
    failure_summary: null,
    created_at: startedAt,
  };
}

class SnapshotManifestApi {
  readonly runs = [
    runRow(runA1, ownerA),
    runRow(runA2, ownerA),
    runRow(runB, ownerB),
  ];
  readonly snapshots: GithubAiRankingSnapshotRow[] = [];
  readonly manifests: GithubAiAnalysisManifestRow[] = [];
  readonly requests: Array<{
    table: TableName;
    method: HttpMethod;
    body: Record<string, unknown> | null;
  }> = [];

  private snapshotSequence = 0;
  private manifestSequence = 0;
  private failure: { table: TableName; method: HttpMethod } | null = null;

  failNext(table: TableName, method: HttpMethod) {
    this.failure = { table, method };
  }

  readonly fetch: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const table = url.pathname.split("/").at(-1) as TableName;
    const method = request.method as HttpMethod;
    const body = method === "GET" ? null : recordValue(await request.json());

    this.requests.push({ table, method, body });

    if (this.failure?.table === table && this.failure.method === method) {
      this.failure = null;
      return jsonResponse(
        {
          message: "SQL failed SUPABASE_SERVICE_ROLE_KEY=secret-value",
          details: "Authorization: Bearer secret-token",
        },
        500,
      );
    }

    if (method === "GET") {
      return this.read(table, url);
    }

    if (method === "POST" && body) {
      return this.create(table, body);
    }

    return jsonResponse({ message: "Unsupported test request." }, 405);
  };

  private matches(url: URL, field: string, value: string) {
    const filter = url.searchParams.get(field);
    return filter === null || filter === `eq.${value}`;
  }

  private read(table: TableName, url: URL) {
    const source =
      table === "github_ai_ingestion_runs"
        ? this.runs
        : table === "github_ai_ranking_snapshots"
          ? this.snapshots
          : this.manifests;
    const rows = source.filter((row) =>
      Object.entries(row).every(([field, value]) =>
        typeof value === "string" ? this.matches(url, field, value) : true,
      ),
    );

    return jsonResponse(rows);
  }

  private create(table: TableName, body: Record<string, unknown>) {
    if (table === "github_ai_ranking_snapshots") {
      const ownerId = stringValue(body, "owner_id");
      const digest = stringValue(body, "snapshot_digest");
      const existing = this.snapshots.find(
        (row) => row.owner_id === ownerId && row.snapshot_digest === digest,
      );

      if (existing) {
        return jsonResponse([], 201);
      }

      this.snapshotSequence += 1;
      const row: GithubAiRankingSnapshotRow = {
        id: `cccccccc-cccc-4ccc-8ccc-${String(this.snapshotSequence).padStart(12, "0")}`,
        owner_id: ownerId,
        source_ingestion_run_id: stringValue(body, "source_ingestion_run_id"),
        snapshot_version: stringValue(body, "snapshot_version"),
        semantic_contract_version: stringValue(body, "semantic_contract_version"),
        search_profile_registry_version: stringValue(
          body,
          "search_profile_registry_version",
        ),
        classifier_version: stringValue(body, "classifier_version"),
        taxonomy_version: stringValue(body, "taxonomy_version"),
        algorithm_version: stringValue(body, "algorithm_version"),
        ranking_version: stringValue(body, "ranking_version"),
        weight_version: stringValue(body, "weight_version"),
        score_breakdown_version: stringValue(body, "score_breakdown_version"),
        input_digest: stringValue(body, "input_digest"),
        snapshot_digest: digest,
        analysis_at: stringValue(body, "analysis_at"),
        analysis_date: stringValue(body, "analysis_date"),
        coverage_status: stringValue(body, "coverage_status"),
        publication_status: stringValue(body, "publication_status"),
        candidate_count: numberValue(body, "candidate_count"),
        snapshot_payload: body.snapshot_payload as GithubAiRankingSnapshotRow["snapshot_payload"],
        created_at: startedAt,
      };

      this.snapshots.push(row);
      return jsonResponse([row], 201);
    }

    if (table === "github_ai_analysis_manifests") {
      const ownerId = stringValue(body, "owner_id");
      const sourceRunId = stringValue(body, "source_ingestion_run_id");
      const taxonomyVersion = stringValue(body, "taxonomy_version");
      const existing = this.manifests.find(
        (row) =>
          row.owner_id === ownerId &&
          row.source_ingestion_run_id === sourceRunId &&
          row.semantic_contract_version ===
            stringValue(body, "semantic_contract_version") &&
          row.taxonomy_version === taxonomyVersion &&
          row.algorithm_version === stringValue(body, "algorithm_version"),
      );

      if (existing) {
        return jsonResponse([], 201);
      }

      this.manifestSequence += 1;
      const row: GithubAiAnalysisManifestRow = {
        id: `dddddddd-dddd-4ddd-8ddd-${String(this.manifestSequence).padStart(12, "0")}`,
        owner_id: ownerId,
        source_ingestion_run_id: sourceRunId,
        snapshot_id: nullableString(body, "snapshot_id"),
        mode: stringValue(body, "mode"),
        lifecycle_status: stringValue(body, "lifecycle_status"),
        manifest_version: stringValue(body, "manifest_version"),
        semantic_contract_version: stringValue(body, "semantic_contract_version"),
        search_profile_registry_version: stringValue(
          body,
          "search_profile_registry_version",
        ),
        snapshot_version: stringValue(body, "snapshot_version"),
        classifier_version: stringValue(body, "classifier_version"),
        taxonomy_version: taxonomyVersion,
        algorithm_version: stringValue(body, "algorithm_version"),
        ranking_version: stringValue(body, "ranking_version"),
        weight_version: stringValue(body, "weight_version"),
        score_breakdown_version: stringValue(body, "score_breakdown_version"),
        input_digest: nullableString(body, "input_digest"),
        snapshot_digest: nullableString(body, "snapshot_digest"),
        analysis_at: stringValue(body, "analysis_at"),
        analysis_date: stringValue(body, "analysis_date"),
        coverage_status: nullableString(body, "coverage_status"),
        publication_status: nullableString(body, "publication_status"),
        manifest_payload: body.manifest_payload as null,
        started_at: stringValue(body, "started_at"),
        finished_at: nullableString(body, "finished_at"),
        published_at: nullableString(body, "published_at"),
        failure_code: nullableString(body, "failure_code"),
        failure_summary: nullableString(body, "failure_summary"),
        created_at: startedAt,
      };

      this.manifests.push(row);
      return jsonResponse([row], 201);
    }

    return jsonResponse({ message: "Ingestion run writes are not supported." }, 405);
  }
}

function manifestInput(
  overrides: Partial<GithubAiRunningManifestPersistenceInput> = {},
): GithubAiRunningManifestPersistenceInput {
  return {
    sourceIngestionRunId: runA1,
    mode: "publish",
    searchProfileRegistryVersion: "github-ai-search-profiles-v1",
    taxonomyVersion: "github-ai-taxonomy-v1",
    analysisAt,
    analysisDate,
    startedAt,
    ...overrides,
  };
}

describe("GitHub AI Snapshot base repository", () => {
  let api: SnapshotManifestApi;

  beforeEach(() => {
    api = new SnapshotManifestApi();
    const client = createClient<Database>(
      "https://test.supabase.co",
      "test-service-role-key",
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
        global: { fetch: api.fetch },
      },
    );

    vi.stubEnv("OWNER_USER_ID", ownerA);
    vi.mocked(createSupabaseAdminClient).mockReturnValue(client);
  });

  it("creates a valid immutable Snapshot", async () => {
    const snapshot = snapshotFixture();
    const row = await createGithubAiRankingSnapshotRecord({
      sourceIngestionRunId: runA1,
      snapshot,
    });

    expect(row).toMatchObject({
      owner_id: ownerA,
      source_ingestion_run_id: runA1,
      snapshot_digest: snapshot.snapshotDigest,
      input_digest: snapshot.inputDigest,
      coverage_status: "complete",
      publication_status: "eligible",
    });
    expect(api.requests.some(({ method }) => method === "PATCH")).toBe(false);
  });

  it("returns the same Snapshot for the same owner and Digest", async () => {
    const input = { sourceIngestionRunId: runA1, snapshot: snapshotFixture() };
    const first = await createGithubAiRankingSnapshotRecord(input);
    const second = await createGithubAiRankingSnapshotRecord(input);

    expect(second).toEqual(first);
    expect(api.snapshots).toHaveLength(1);
  });

  it("rejects conflicting immutable content for the same Digest", async () => {
    const snapshot = snapshotFixture();
    await createGithubAiRankingSnapshotRecord({
      sourceIngestionRunId: runA1,
      snapshot,
    });

    await expect(
      createGithubAiRankingSnapshotRecord({
        sourceIngestionRunId: runA2,
        snapshot,
      }),
    ).rejects.toBeInstanceOf(GithubAiRankingSnapshotConflictError);
    expect(api.snapshots).toHaveLength(1);
  });

  it("finds an owner-scoped Snapshot by Digest", async () => {
    const snapshot = snapshotFixture();
    const created = await createGithubAiRankingSnapshotRecord({
      sourceIngestionRunId: runA1,
      snapshot,
    });

    await expect(
      findGithubAiRankingSnapshotByDigest(snapshot.snapshotDigest),
    ).resolves.toEqual(created);
  });

  it("finds an owner-scoped Snapshot by ID", async () => {
    const snapshot = snapshotFixture();
    const created = await createGithubAiRankingSnapshotRecord({
      sourceIngestionRunId: runA1,
      snapshot,
    });

    await expect(findGithubAiRankingSnapshotById(created.id)).resolves.toEqual(
      created,
    );
  });

  it("does not expose a Snapshot across owners", async () => {
    const snapshot = snapshotFixture();
    const created = await createGithubAiRankingSnapshotRecord({
      sourceIngestionRunId: runA1,
      snapshot,
    });

    vi.stubEnv("OWNER_USER_ID", ownerB);
    await expect(findGithubAiRankingSnapshotById(created.id)).resolves.toBeNull();
    await expect(
      findGithubAiRankingSnapshotByDigest(snapshot.snapshotDigest),
    ).resolves.toBeNull();
  });

  it("rejects invalid Snapshot input", async () => {
    const snapshot = snapshotFixture();
    const invalid = structuredClone(snapshot) as { snapshotDigest: string };
    invalid.snapshotDigest = "Authorization: Bearer secret-token";

    await expect(
      createGithubAiRankingSnapshotRecord({
        sourceIngestionRunId: runA1,
        snapshot: invalid as GithubAiRankingSnapshot,
      }),
    ).rejects.toBeInstanceOf(GithubAiRankingSnapshotPersistenceError);
  });

  it("rejects an owner-mismatched Snapshot source Run", async () => {
    await expect(
      createGithubAiRankingSnapshotRecord({
        sourceIngestionRunId: runB,
        snapshot: snapshotFixture(),
      }),
    ).rejects.toBeInstanceOf(GithubAiRankingSnapshotPersistenceError);
  });

  it("sanitizes database failures", async () => {
    api.failNext("github_ai_ranking_snapshots", "GET");

    let thrown: unknown;
    try {
      await createGithubAiRankingSnapshotRecord({
        sourceIngestionRunId: runA1,
        snapshot: snapshotFixture(),
      });
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(GithubAiRankingSnapshotPersistenceError);
    expect(JSON.stringify(thrown)).not.toContain("secret");
    expect(String(thrown)).not.toContain("Authorization");
    expect(String(thrown)).not.toContain("SQL");
  });
});

describe("GitHub AI running Manifest base repository", () => {
  let api: SnapshotManifestApi;

  beforeEach(() => {
    api = new SnapshotManifestApi();
    const client = createClient<Database>(
      "https://test.supabase.co",
      "test-service-role-key",
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
        global: { fetch: api.fetch },
      },
    );

    vi.stubEnv("OWNER_USER_ID", ownerA);
    vi.mocked(createSupabaseAdminClient).mockReturnValue(client);
  });

  it("creates a valid running Manifest", async () => {
    const row = await createRunningGithubAiAnalysisManifest(manifestInput());

    expect(row).toMatchObject({
      owner_id: ownerA,
      source_ingestion_run_id: runA1,
      mode: "publish",
      lifecycle_status: "running",
      manifest_version: "github-ai-publication-manifest-v1",
    });
  });

  it("accepts an equivalent PostgreSQL source Run timestamp offset", async () => {
    api.runs[0] = {
      ...runRow(runA1, ownerA),
      scheduled_for: "2026-08-11T00:00:00+00:00",
    };

    await expect(
      createRunningGithubAiAnalysisManifest(manifestInput()),
    ).resolves.toMatchObject({
      source_ingestion_run_id: runA1,
      lifecycle_status: "running",
    });
  });

  it("writes every running Manifest artifact and terminal field as null", async () => {
    const row = await createRunningGithubAiAnalysisManifest(manifestInput());

    expect(row).toMatchObject({
      snapshot_id: null,
      manifest_payload: null,
      snapshot_digest: null,
      input_digest: null,
      coverage_status: null,
      publication_status: null,
      finished_at: null,
      published_at: null,
      failure_code: null,
      failure_summary: null,
    });
  });

  it("finds a running Manifest by frozen identity", async () => {
    const created = await createRunningGithubAiAnalysisManifest(manifestInput());

    await expect(
      findGithubAiAnalysisManifestByIdentity({
        sourceIngestionRunId: runA1,
        taxonomyVersion: "github-ai-taxonomy-v1",
      }),
    ).resolves.toEqual(created);
  });

  it("finds an owner-scoped Manifest by ID", async () => {
    const created = await createRunningGithubAiAnalysisManifest(manifestInput());

    await expect(findGithubAiAnalysisManifestById(created.id)).resolves.toEqual(
      created,
    );
  });

  it("queries the current Manifest status", async () => {
    const created = await createRunningGithubAiAnalysisManifest(manifestInput());

    await expect(
      findGithubAiAnalysisManifestStatusById(created.id),
    ).resolves.toBe("running");
  });

  it("does not expose a Manifest across owners", async () => {
    const created = await createRunningGithubAiAnalysisManifest(manifestInput());

    vi.stubEnv("OWNER_USER_ID", ownerB);
    await expect(findGithubAiAnalysisManifestById(created.id)).resolves.toBeNull();
    await expect(
      findGithubAiAnalysisManifestByIdentity({
        sourceIngestionRunId: runA1,
        taxonomyVersion: "github-ai-taxonomy-v1",
      }),
    ).resolves.toBeNull();
  });

  it("rejects caller-supplied Manifest lifecycle fields", async () => {
    const invalidLifecycle = {
      ...manifestInput(),
      lifecycle_status: "published",
    } as GithubAiRunningManifestPersistenceInput;

    await expect(
      createRunningGithubAiAnalysisManifest(invalidLifecycle),
    ).rejects.toBeInstanceOf(GithubAiAnalysisManifestPersistenceError);
  });

  it("rejects an owner-mismatched Manifest source Run", async () => {
    await expect(
      createRunningGithubAiAnalysisManifest(
        manifestInput({ sourceIngestionRunId: runB }),
      ),
    ).rejects.toBeInstanceOf(GithubAiAnalysisManifestPersistenceError);
  });

  it("rejects a publish Manifest for a Partial source Run", async () => {
    api.runs[0] = runRow(runA1, ownerA, "partial");

    await expect(
      createRunningGithubAiAnalysisManifest(manifestInput()),
    ).rejects.toBeInstanceOf(GithubAiAnalysisManifestPersistenceError);
    await expect(
      createRunningGithubAiAnalysisManifest(manifestInput({ mode: "shadow" })),
    ).resolves.toMatchObject({ mode: "shadow", lifecycle_status: "running" });
  });

  it("rejects conflicting parameters for the same Manifest identity", async () => {
    await createRunningGithubAiAnalysisManifest(manifestInput());

    await expect(
      createRunningGithubAiAnalysisManifest(manifestInput({ mode: "shadow" })),
    ).rejects.toBeInstanceOf(Error);
    expect(api.manifests).toHaveLength(1);
  });

  it("sanitizes database failures", async () => {
    api.failNext("github_ai_analysis_manifests", "GET");

    let thrown: unknown;
    try {
      await createRunningGithubAiAnalysisManifest(manifestInput());
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(GithubAiAnalysisManifestPersistenceError);
    expect(JSON.stringify(thrown)).not.toContain("secret");
    expect(String(thrown)).not.toContain("Authorization");
    expect(String(thrown)).not.toContain("SQL");
  });
});
