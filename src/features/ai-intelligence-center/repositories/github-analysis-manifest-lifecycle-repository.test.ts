import { createClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { classifyGithubAiRepository } from "@/features/ai-intelligence-center/intelligence/classification/github-ai-classifier";
import { calculateGithubAiRepositoryGrowth } from "@/features/ai-intelligence-center/intelligence/growth/github-ai-growth-calculator";
import { createGithubAiPublicationManifest } from "@/features/ai-intelligence-center/intelligence/manifest/github-ai-publication-manifest";
import { rankGithubAiRepositories } from "@/features/ai-intelligence-center/intelligence/ranking/github-ai-ranking-engine";
import {
  createGithubAiRankingSnapshot,
  type GithubAiRankingSnapshot,
  type GithubAiSnapshotCandidate,
} from "@/features/ai-intelligence-center/intelligence/snapshot/github-ai-ranking-snapshot";
import type { NormalizedGithubRepository } from "@/features/ai-intelligence-center/ingestion/github-repository-domain";
import {
  completeGithubAiShadowManifest,
  getLatestPublishedGithubAiSnapshot,
  GithubAiManifestRecoveryRequiredError,
  markGithubAiAnalysisManifestFailed,
  publishGithubAiSnapshot,
  recoverGithubAiAnalysisManifestRecord,
} from "@/features/ai-intelligence-center/repositories/github-analysis-manifest-lifecycle-repository";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  Database,
  GithubAiAnalysisManifestRow,
  GithubAiRankingSnapshotRow,
  Json,
} from "@/lib/supabase/database.types";

vi.mock("server-only", () => ({}));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: vi.fn(),
}));

const ownerA = "11111111-1111-4111-8111-111111111111";
const ownerB = "22222222-2222-4222-8222-222222222222";
const runA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const manifestA = "dddddddd-dddd-4ddd-8ddd-ddddddddddd1";
const manifestA2 = "dddddddd-dddd-4ddd-8ddd-ddddddddddd2";
const manifestB = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1";
const analysisAt = "2026-08-11T00:00:00.000Z";
const analysisDate = "2026-08-11";
const startedAt = "2026-08-11T00:00:01.000Z";
const finishedAt = "2026-08-11T00:10:00.000Z";
const publishedAt = "2026-08-11T00:09:00.000Z";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function recordValue(value: unknown) {
  if (!isRecord(value)) {
    throw new Error("Expected an RPC object payload.");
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

function jsonResponse(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function repository(id: number): NormalizedGithubRepository {
  return {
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
  };
}

function snapshotFixture(
  options: Readonly<{
    id?: number;
    coverage?: "complete" | "partial";
    blocked?: boolean;
  }> = {},
) {
  const id = options.id ?? 1;
  const coverage = options.coverage ?? "complete";
  const normalizedRepository = repository(id);
  const matchedProfileIds = ["coding-ai"];
  const classification = classifyGithubAiRepository({
    taxonomyVersion: "github-ai-taxonomy-v1",
    repository: normalizedRepository,
    matchedProfileIds,
  });
  const baseline = {
    githubRepositoryId: id,
    stars: 90 + id,
    forks: 19 + id,
    openIssues: 4,
    observedAt: "2026-08-10T00:00:00.000Z",
  };
  const current = {
    githubRepositoryId: id,
    stars: 100 + id,
    forks: 20 + id,
    openIssues: 5,
    observedAt: analysisAt,
  };
  const metricsHistory =
    coverage === "partial" || options.blocked ? [baseline] : [baseline, current];
  const growth = calculateGithubAiRepositoryGrowth({
    classification,
    analysisDate,
    repositoryFirstSeenAt: "2026-08-01T00:00:00.000Z",
    sourceCoverage: coverage,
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
    sourceCoverage: coverage,
    candidates: [candidate],
  });
  const snapshot = createGithubAiRankingSnapshot({
    searchProfileRegistryVersion: "github-ai-search-profiles-v1",
    rankingResult,
    candidates: [candidate],
  });

  return {
    snapshot,
    publicationManifest: createGithubAiPublicationManifest(snapshot),
  };
}

function runningManifest(
  id: string,
  ownerId: string,
  mode: "publish" | "shadow",
): GithubAiAnalysisManifestRow {
  return {
    id,
    owner_id: ownerId,
    source_ingestion_run_id: runA,
    snapshot_id: null,
    mode,
    lifecycle_status: "running",
    manifest_version: "github-ai-publication-manifest-v1",
    semantic_contract_version: "github-ai-intelligence-semantics-v1",
    search_profile_registry_version: "github-ai-search-profiles-v1",
    snapshot_version: "github-ai-ranking-snapshot-v1",
    classifier_version: "github-ai-classifier-v1",
    taxonomy_version: "github-ai-taxonomy-v1",
    algorithm_version: "github-ai-ranking-v1",
    ranking_version: "github-ai-ranking-v1",
    weight_version: "github-ai-ranking-v1",
    score_breakdown_version: "github-ai-score-breakdown-v1",
    input_digest: null,
    snapshot_digest: null,
    analysis_at: analysisAt,
    analysis_date: analysisDate,
    coverage_status: null,
    publication_status: null,
    manifest_payload: null,
    started_at: startedAt,
    finished_at: null,
    published_at: null,
    failure_code: null,
    failure_summary: null,
    created_at: startedAt,
  };
}

class ManifestLifecycleApi {
  readonly manifests = [
    runningManifest(manifestA, ownerA, "publish"),
    runningManifest(manifestA2, ownerA, "shadow"),
    runningManifest(manifestB, ownerB, "publish"),
  ];
  readonly snapshots: GithubAiRankingSnapshotRow[] = [];
  finalizeCalls = 0;
  recoverCalls = 0;
  failBeforeCommit = false;
  failAfterCommit = false;
  nextDatabaseCode: string | null = null;

  readonly fetch: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const resource = url.pathname.split("/").at(-1);

    if (request.method === "GET" && resource === "github_ai_analysis_manifests") {
      return this.readManifests(url);
    }

    if (request.method !== "POST") {
      return jsonResponse({ message: "Unsupported request." }, 405);
    }

    const body = recordValue(await request.json());

    if (this.nextDatabaseCode) {
      const code = this.nextDatabaseCode;
      this.nextDatabaseCode = null;
      return jsonResponse({ message: code }, 400);
    }

    if (resource === "finalize_github_ai_analysis_manifest") {
      return this.finalize(body);
    }

    if (resource === "fail_github_ai_analysis_manifest") {
      return this.fail(body);
    }

    if (resource === "recover_github_ai_analysis_manifest") {
      return this.recover(body);
    }

    if (resource === "get_latest_published_github_ai_snapshot") {
      return this.lastKnownGood(body);
    }

    return jsonResponse({ message: "Unknown RPC." }, 404);
  };

  private matches(url: URL, key: string, value: string) {
    const filter = url.searchParams.get(key);
    return filter === null || filter === `eq.${value}`;
  }

  private readManifests(url: URL) {
    return jsonResponse(
      this.manifests.filter(
        (row) =>
          this.matches(url, "owner_id", row.owner_id) &&
          this.matches(url, "id", row.id),
      ),
    );
  }

  private finalize(body: Record<string, unknown>) {
    this.finalizeCalls += 1;

    if (this.failBeforeCommit) {
      return jsonResponse(
        { message: "SQL SUPABASE_SERVICE_ROLE_KEY=secret-value" },
        500,
      );
    }

    const ownerId = stringValue(body, "p_owner_id");
    const manifestId = stringValue(body, "p_manifest_id");
    const target = stringValue(body, "p_target_status");
    const snapshot = recordValue(body.p_snapshot_payload) as unknown as GithubAiRankingSnapshot;
    const publicationManifest = recordValue(body.p_manifest_payload);
    const manifest = this.manifests.find((row) => row.id === manifestId);

    if (!manifest || manifest.owner_id !== ownerId) {
      return jsonResponse({ message: "GITHUB_AI_OWNER_MISMATCH" }, 403);
    }

    if (manifest.lifecycle_status === target) {
      return jsonResponse(manifest);
    }

    if (manifest.lifecycle_status !== "running") {
      return jsonResponse({ message: "GITHUB_AI_INVALID_TRANSITION" }, 409);
    }

    if (
      (target === "published" && manifest.mode !== "publish") ||
      (target === "shadow_complete" && manifest.mode !== "shadow")
    ) {
      return jsonResponse({ message: "GITHUB_AI_INVALID_TRANSITION" }, 409);
    }

    if (
      target === "published" &&
      this.manifests.some(
        (row) =>
          row.owner_id === ownerId &&
          row.lifecycle_status === "published" &&
          row.analysis_date === analysisDate &&
          row.snapshot_digest !== snapshot.snapshotDigest,
      )
    ) {
      return jsonResponse(
        { message: "GITHUB_AI_SAME_DAY_DIFFERENT_DIGEST" },
        409,
      );
    }

    const snapshotRow: GithubAiRankingSnapshotRow = {
      id: `cccccccc-cccc-4ccc-8ccc-${String(this.snapshots.length + 1).padStart(12, "0")}`,
      owner_id: ownerId,
      source_ingestion_run_id: manifest.source_ingestion_run_id,
      snapshot_version: snapshot.snapshotVersion,
      semantic_contract_version: snapshot.semanticContractVersion,
      search_profile_registry_version: snapshot.searchProfileRegistryVersion,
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
      publication_status: publicationManifest.publicationStatus as string,
      candidate_count: snapshot.candidateCount,
      snapshot_payload: snapshot as unknown as Json,
      created_at: finishedAt,
    };
    const existing = this.snapshots.find(
      (row) =>
        row.owner_id === ownerId &&
        row.snapshot_digest === snapshot.snapshotDigest,
    );

    if (!existing) {
      this.snapshots.push(snapshotRow);
    }

    Object.assign(manifest, {
      snapshot_id: existing?.id ?? snapshotRow.id,
      lifecycle_status: target,
      input_digest: snapshot.inputDigest,
      snapshot_digest: snapshot.snapshotDigest,
      coverage_status: snapshot.coverageStatus,
      publication_status: publicationManifest.publicationStatus,
      manifest_payload: publicationManifest as unknown as Json,
      finished_at: stringValue(body, "p_finished_at"),
      published_at:
        target === "published" ? stringValue(body, "p_published_at") : null,
    });

    if (this.failAfterCommit) {
      this.failAfterCommit = false;
      return jsonResponse(
        { message: "database response lost Authorization: Bearer secret" },
        500,
      );
    }

    return jsonResponse(manifest);
  }

  private fail(body: Record<string, unknown>) {
    const ownerId = stringValue(body, "p_owner_id");
    const manifestId = stringValue(body, "p_manifest_id");
    const manifest = this.manifests.find((row) => row.id === manifestId);

    if (!manifest || manifest.owner_id !== ownerId) {
      return jsonResponse({ message: "GITHUB_AI_OWNER_MISMATCH" }, 403);
    }

    if (manifest.lifecycle_status === "failed") {
      return jsonResponse(manifest);
    }

    if (manifest.lifecycle_status !== "running") {
      return jsonResponse({ message: "GITHUB_AI_INVALID_TRANSITION" }, 409);
    }

    Object.assign(manifest, {
      lifecycle_status: "failed",
      finished_at: stringValue(body, "p_finished_at"),
      failure_code: stringValue(body, "p_failure_code"),
      failure_summary: stringValue(body, "p_failure_summary"),
    });
    return jsonResponse(manifest);
  }

  private recover(body: Record<string, unknown>) {
    this.recoverCalls += 1;
    const ownerId = stringValue(body, "p_owner_id");
    const manifestId = stringValue(body, "p_manifest_id");
    const manifest = this.manifests.find((row) => row.id === manifestId);

    if (!manifest || manifest.owner_id !== ownerId) {
      return jsonResponse({ message: "GITHUB_AI_OWNER_MISMATCH" }, 403);
    }

    if (manifest.lifecycle_status !== "running") {
      return jsonResponse(manifest);
    }

    Object.assign(manifest, {
      lifecycle_status: "failed",
      finished_at: stringValue(body, "p_finished_at"),
      failure_code: "GITHUB_AI_MANIFEST_FINALIZATION_RECOVERY",
      failure_summary: stringValue(body, "p_failure_summary"),
    });
    return jsonResponse(manifest);
  }

  private lastKnownGood(body: Record<string, unknown>) {
    const ownerId = stringValue(body, "p_owner_id");
    const category =
      typeof body.p_category === "string" ? body.p_category : null;
    const candidates = this.manifests
      .filter(
        (row) =>
          row.owner_id === ownerId &&
          row.lifecycle_status === "published" &&
          row.coverage_status === "complete" &&
          row.publication_status === "eligible" &&
          row.snapshot_id !== null,
      )
      .map((manifest) => ({
        manifest,
        snapshot: this.snapshots.find((row) => row.id === manifest.snapshot_id),
      }))
      .filter(
        (entry): entry is {
          manifest: GithubAiAnalysisManifestRow;
          snapshot: GithubAiRankingSnapshotRow;
        } =>
          entry.snapshot !== undefined &&
          (category === null ||
            ((entry.snapshot.snapshot_payload as unknown as GithubAiRankingSnapshot).categories
              .find((item) => item.category === category)
              ?.repositories.length ?? 0) > 0),
      )
      .sort(
        (left, right) =>
          right.manifest.analysis_at.localeCompare(left.manifest.analysis_at) ||
          (right.manifest.published_at ?? "").localeCompare(
            left.manifest.published_at ?? "",
          ) ||
          right.manifest.id.localeCompare(left.manifest.id),
      );

    return jsonResponse(
      candidates[0]
        ? {
            manifest: candidates[0].manifest,
            snapshot: candidates[0].snapshot,
          }
        : null,
    );
  }
}

describe("GitHub AI Manifest lifecycle repository", () => {
  let api: ManifestLifecycleApi;

  beforeEach(() => {
    api = new ManifestLifecycleApi();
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

  it("atomically completes running Shadow with Snapshot and Manifest attachment", async () => {
    const artifact = snapshotFixture({ coverage: "partial" });
    const result = await completeGithubAiShadowManifest({
      manifestId: manifestA2,
      ...artifact,
      finishedAt,
    });

    expect(result).toMatchObject({
      lifecycle_status: "shadow_complete",
      snapshot_digest: artifact.snapshot.snapshotDigest,
      input_digest: artifact.snapshot.inputDigest,
      coverage_status: "partial",
      publication_status: "shadow_only",
      finished_at: finishedAt,
      published_at: null,
    });
    expect(result.snapshot_id).not.toBeNull();
    expect(api.snapshots).toHaveLength(1);
  });

  it("marks a running Manifest failed with credential-safe bounded fields", async () => {
    const result = await markGithubAiAnalysisManifestFailed({
      manifestId: manifestA,
      failureCode: "GITHUB_AI_ANALYSIS_FAILED",
      failureSummary: "Authorization: Bearer secret-token database failed",
      finishedAt,
    });

    expect(result).toMatchObject({
      lifecycle_status: "failed",
      failure_code: "GITHUB_AI_ANALYSIS_FAILED",
      finished_at: finishedAt,
      published_at: null,
    });
    expect(result.failure_summary).not.toContain("secret-token");
  });

  it("rolls back the whole artifact transition on a transaction failure", async () => {
    const artifact = snapshotFixture({ coverage: "partial" });
    api.failBeforeCommit = true;

    await expect(
      completeGithubAiShadowManifest({
        manifestId: manifestA2,
        ...artifact,
        finishedAt,
      }),
    ).rejects.toBeInstanceOf(GithubAiManifestRecoveryRequiredError);
    expect(api.snapshots).toHaveLength(0);
    expect(api.manifests[1]).toMatchObject({
      lifecycle_status: "running",
      snapshot_id: null,
      manifest_payload: null,
      finished_at: null,
    });
  });

  it("confirms an uncertain committed transaction by readback", async () => {
    const artifact = snapshotFixture({ coverage: "partial" });
    api.failAfterCommit = true;

    await expect(
      completeGithubAiShadowManifest({
        manifestId: manifestA2,
        ...artifact,
        finishedAt,
      }),
    ).resolves.toMatchObject({ lifecycle_status: "shadow_complete" });
    expect(api.finalizeCalls).toBe(1);
  });

  it("rejects a cross-Owner transition", async () => {
    const artifact = snapshotFixture();

    await expect(
      publishGithubAiSnapshot({
        manifestId: manifestB,
        ...artifact,
        finishedAt,
        publishedAt,
      }),
    ).rejects.toMatchObject({ code: "GITHUB_AI_MANIFEST_OWNER_MISMATCH" });
  });

  it("rejects a Snapshot/Manifest Digest mismatch before RPC", async () => {
    const artifact = snapshotFixture();
    const tampered = structuredClone(artifact.publicationManifest) as {
      snapshotDigest: string;
    };
    tampered.snapshotDigest = "f".repeat(64);

    await expect(
      publishGithubAiSnapshot({
        manifestId: manifestA,
        snapshot: artifact.snapshot,
        publicationManifest: tampered as typeof artifact.publicationManifest,
        finishedAt,
        publishedAt,
      }),
    ).rejects.toMatchObject({ code: "GITHUB_AI_SNAPSHOT_MANIFEST_MISMATCH" });
    expect(api.finalizeCalls).toBe(0);
  });

  it("rejects different Snapshot Digests for the same publication date", async () => {
    const first = snapshotFixture({ id: 1 });
    await publishGithubAiSnapshot({
      manifestId: manifestA,
      ...first,
      finishedAt,
      publishedAt,
    });
    const second = snapshotFixture({ id: 2 });

    await expect(
      publishGithubAiSnapshot({
        manifestId: manifestB,
        ...second,
        finishedAt,
        publishedAt,
      }),
    ).rejects.toMatchObject({
      code: "GITHUB_AI_MANIFEST_OWNER_MISMATCH",
    });

    api.manifests[2] = runningManifest(manifestB, ownerA, "publish");
    await expect(
      publishGithubAiSnapshot({
        manifestId: manifestB,
        ...second,
        finishedAt,
        publishedAt,
      }),
    ).rejects.toMatchObject({
      code: "GITHUB_AI_MANIFEST_SAME_DAY_DIFFERENT_DIGEST",
    });
  });

  it("treats an exact repeated finalization as idempotent", async () => {
    const artifact = snapshotFixture();
    const first = await publishGithubAiSnapshot({
      manifestId: manifestA,
      ...artifact,
      finishedAt,
      publishedAt,
    });
    const second = await publishGithubAiSnapshot({
      manifestId: manifestA,
      ...artifact,
      finishedAt,
      publishedAt,
    });

    expect(second).toEqual(first);
    expect(api.snapshots).toHaveLength(1);
  });

  it("keeps eligibility distinct from actual Published state", () => {
    const artifact = snapshotFixture();

    expect(artifact.publicationManifest.publicationStatus).toBe("eligible");
    expect(api.manifests[0].lifecycle_status).toBe("running");
  });

  it("never promotes a completed Shadow in place", async () => {
    const artifact = snapshotFixture();
    await completeGithubAiShadowManifest({
      manifestId: manifestA2,
      ...artifact,
      finishedAt,
    });

    await expect(
      publishGithubAiSnapshot({
        manifestId: manifestA2,
        ...artifact,
        finishedAt,
        publishedAt,
      }),
    ).rejects.toMatchObject({ code: "GITHUB_AI_MANIFEST_INVALID_TRANSITION" });
  });

  it("does not publish a blocked Snapshot", async () => {
    const artifact = snapshotFixture({ blocked: true });

    expect(artifact.publicationManifest.publicationStatus).toBe("blocked");
    await expect(
      publishGithubAiSnapshot({
        manifestId: manifestA,
        ...artifact,
        finishedAt,
        publishedAt,
      }),
    ).rejects.toMatchObject({ code: "GITHUB_AI_MANIFEST_INVALID_TRANSITION" });
  });

  it("does not damage Published history through failure or recovery", async () => {
    const artifact = snapshotFixture();
    const published = await publishGithubAiSnapshot({
      manifestId: manifestA,
      ...artifact,
      finishedAt,
      publishedAt,
    });

    await expect(
      markGithubAiAnalysisManifestFailed({
        manifestId: manifestA,
        failureCode: "GITHUB_AI_FAILURE",
        failureSummary: "late failure",
        finishedAt,
      }),
    ).rejects.toMatchObject({ code: "GITHUB_AI_MANIFEST_INVALID_TRANSITION" });
    await expect(
      recoverGithubAiAnalysisManifestRecord({
        manifestId: manifestA,
        failureSummary: "recovery",
        finishedAt,
      }),
    ).resolves.toEqual(published);
  });

  it("selects the deterministic latest valid Published result only", async () => {
    const artifact = snapshotFixture();
    const published = await publishGithubAiSnapshot({
      manifestId: manifestA,
      ...artifact,
      finishedAt,
      publishedAt,
    });
    Object.assign(api.manifests[1], {
      lifecycle_status: "failed",
      finished_at: "2026-08-12T00:10:00.000Z",
      failure_code: "GITHUB_AI_FAILURE",
      failure_summary: "later failed attempt",
      analysis_at: "2026-08-12T00:00:00.000Z",
      analysis_date: "2026-08-12",
    });

    const result = await getLatestPublishedGithubAiSnapshot({
      category: "ai-coding",
    });

    expect(result?.manifest.id).toBe(published.id);
    expect(result?.snapshot.snapshot_digest).toBe(artifact.snapshot.snapshotDigest);
  });

  it("ignores a newer Shadow result for Last Known Good", async () => {
    const artifact = snapshotFixture();
    await publishGithubAiSnapshot({
      manifestId: manifestA,
      ...artifact,
      finishedAt,
      publishedAt,
    });
    const shadow = snapshotFixture({ id: 2 });
    Object.assign(api.manifests[1], {
      analysis_at: "2026-08-12T00:00:00.000Z",
      analysis_date: "2026-08-12",
    });
    await completeGithubAiShadowManifest({
      manifestId: manifestA2,
      ...shadow,
      finishedAt: "2026-08-12T00:10:00.000Z",
    });

    await expect(getLatestPublishedGithubAiSnapshot()).resolves.toMatchObject({
      manifest: { id: manifestA },
    });
  });

  it("sanitizes raw database failures and returns safe recovery metadata", async () => {
    const artifact = snapshotFixture({ coverage: "partial" });
    api.failBeforeCommit = true;

    let thrown: unknown;
    try {
      await completeGithubAiShadowManifest({
        manifestId: manifestA2,
        ...artifact,
        finishedAt,
      });
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toMatchObject({
      code: "GITHUB_AI_MANIFEST_RECOVERY_REQUIRED",
      manifestId: manifestA2,
      recoveryRequired: true,
    });
    expect(JSON.stringify(thrown)).not.toContain("secret-value");
    expect(String(thrown)).not.toContain("SQL");
  });
});
