import { readFileSync } from "node:fs";

import { createClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  findGithubAiSourceArtifactByDigest,
  findGithubAiSourceArtifactByExecutionClaimId,
  findGithubAiSourceArtifactById,
  GithubAiSourceArtifactConflictError,
  GithubAiSourceArtifactPersistenceError,
  persistGithubAiSourceArtifact,
} from "@/features/ai-intelligence-center/repositories/github-source-artifact-repository";
import type { GithubSourceAdapterResult } from "@/features/ai-intelligence-center/sources/github-source-adapter";
import { getOwnerUserId } from "@/lib/auth/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  Database,
  GithubAiIngestionSourceArtifactRow,
} from "@/lib/supabase/database.types";

vi.mock("server-only", () => ({}));

vi.mock("@/lib/auth/config", () => ({
  getOwnerUserId: vi.fn(),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: vi.fn(),
}));

const ownerA = "11111111-1111-4111-8111-111111111111";
const ownerB = "22222222-2222-4222-8222-222222222222";
const executionClaimId = "cccccccc-cccc-4ccc-8ccc-000000000001";
const collectedAt = "2026-08-13T00:00:00.000Z";

function sourceResult(requestsCount = 1): GithubSourceAdapterResult {
  return Object.freeze({
    sourceIdentifier: "github-api",
    sourceAdapterVersion: "github-ai-source-adapter-v1",
    registryVersion: "github-ai-search-profiles-v1",
    analysisContext: Object.freeze({
      scheduledFor: collectedAt,
      analysisAt: collectedAt,
      analysisDate: "2026-08-13",
    }),
    executionMetadata: Object.freeze({ executionId: executionClaimId }),
    acquisitionSummary: Object.freeze({
      outcome: "succeeded" as const,
      profilesAttempted: 1,
      profilesCompleted: 1,
      pagesRequested: 1,
      candidatesCount: 0,
      uniqueRepositoriesCount: 0,
      duplicateRepositoriesCount: 0,
    }),
    coverageStatus: "complete" as const,
    coverageIncompleteReasons: Object.freeze([]),
    profiles: Object.freeze([
      Object.freeze({
        profileId: "ai-tools" as const,
        pagesRequested: 1,
        candidatesCount: 0,
        coverageIncomplete: false,
        stopReason: "EMPTY_PAGE" as const,
      }),
    ]),
    repositoryCandidates: Object.freeze([]),
    rateLimitSnapshot: null,
    safeStatistics: Object.freeze({
      registryVersion: "github-ai-search-profiles-v1",
      profilesAttempted: 1,
      profilesCompleted: 1,
      pagesRequested: 1,
      requestsCount,
      retryCount: 0,
      candidatesCount: 0,
      uniqueRepositoriesCount: 0,
      duplicateRepositoriesCount: 0,
      updatedRepositoriesCount: 0,
      metricsPersistedCount: 0,
      rankedRepositoriesCount: 0 as const,
      rateLimit: null,
    }),
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function jsonResponse(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" },
  });
}

class SourceArtifactApi {
  readonly rows: GithubAiIngestionSourceArtifactRow[] = [];
  readonly methods: string[] = [];
  private sequence = 0;
  private failNextRequest = false;
  private offsetTimestampResponse = false;

  failNext() {
    this.failNextRequest = true;
  }

  respondWithOffsetTimestamp() {
    this.offsetTimestampResponse = true;
  }

  readonly fetch: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const table = url.pathname.split("/").at(-1);
    this.methods.push(request.method);

    if (table !== "github_ai_ingestion_source_artifacts") {
      return jsonResponse({ message: "Unknown test table." }, 404);
    }

    if (this.failNextRequest) {
      this.failNextRequest = false;
      return jsonResponse(
        {
          message: "SQL failed SUPABASE_SERVICE_ROLE_KEY=db-secret",
          details: "Authorization: Bearer service-secret",
        },
        500,
      );
    }

    if (request.method === "GET") {
      return this.read(url);
    }

    if (request.method === "POST") {
      return this.insert(await request.json());
    }

    return jsonResponse({ message: "Unsupported test operation." }, 405);
  };

  private filter(url: URL, field: string) {
    return url.searchParams.get(field)?.replace(/^eq\./, "") ?? null;
  }

  private read(url: URL) {
    const ownerId = this.filter(url, "owner_id");
    const id = this.filter(url, "id");
    const executionId = this.filter(url, "execution_claim_id");
    const digest = this.filter(url, "payload_digest");
    const rows = this.rows.filter(
      (row) =>
        row.owner_id === ownerId &&
        (id === null || row.id === id) &&
        (executionId === null || row.execution_claim_id === executionId) &&
        (digest === null || row.payload_digest === digest),
    );

    return jsonResponse(rows);
  }

  private insert(value: unknown) {
    if (!isRecord(value)) {
      return jsonResponse({ message: "Invalid test payload." }, 400);
    }

    const ownerId = String(value.owner_id);
    const claimId = String(value.execution_claim_id);
    const existing = this.rows.find(
      (row) =>
        row.owner_id === ownerId && row.execution_claim_id === claimId,
    );

    if (existing) {
      return jsonResponse([], 201);
    }

    this.sequence += 1;
    const row: GithubAiIngestionSourceArtifactRow = {
      id: `dddddddd-dddd-4ddd-8ddd-${String(this.sequence).padStart(12, "0")}`,
      owner_id: ownerId,
      execution_claim_id: claimId,
      artifact_version: String(value.artifact_version),
      source_identifier: String(value.source_identifier),
      source_version: String(value.source_version),
      registry_version: String(value.registry_version),
      collected_at: this.offsetTimestampResponse
        ? String(value.collected_at).replace(".000Z", "+00:00")
        : String(value.collected_at),
      coverage_status: String(value.coverage_status),
      candidate_count: Number(value.candidate_count),
      payload_digest: String(value.payload_digest),
      acquisition_metadata:
        value.acquisition_metadata as GithubAiIngestionSourceArtifactRow["acquisition_metadata"],
      artifact_payload:
        value.artifact_payload as GithubAiIngestionSourceArtifactRow["artifact_payload"],
      created_at: "2026-08-13T00:01:00.000Z",
    };
    this.rows.push(row);
    return jsonResponse([row], 201);
  }
}

describe("GitHub AI Source Artifact Repository", () => {
  let api: SourceArtifactApi;

  beforeEach(() => {
    vi.clearAllMocks();
    api = new SourceArtifactApi();
    vi.mocked(getOwnerUserId).mockReturnValue(ownerA);
    vi.mocked(createSupabaseAdminClient).mockReturnValue(
      createClient<Database>("https://supabase.test", "service-role-test", {
        auth: { persistSession: false },
        global: { fetch: api.fetch },
      }),
    );
  });

  it("creates immutable evidence and supports Owner-scoped reads", async () => {
    const created = await persistGithubAiSourceArtifact(sourceResult());

    expect(created.record).toMatchObject({
      owner_id: ownerA,
      execution_claim_id: executionClaimId,
      source_identifier: "github-api",
      source_version: "github-ai-source-adapter-v1",
      collected_at: collectedAt,
      candidate_count: 0,
    });
    expect(created.record.payload_digest).toBe(created.artifact.payloadDigest);
    await expect(
      findGithubAiSourceArtifactById(created.record.id),
    ).resolves.toEqual(created.record);
    await expect(
      findGithubAiSourceArtifactByDigest(created.record.payload_digest),
    ).resolves.toEqual(created.record);
    await expect(
      findGithubAiSourceArtifactByExecutionClaimId(executionClaimId),
    ).resolves.toEqual(created.record);
  });

  it("is idempotent for the same Owner, execution, and canonical payload", async () => {
    const first = await persistGithubAiSourceArtifact(sourceResult());
    const second = await persistGithubAiSourceArtifact(sourceResult());

    expect(second.record.id).toBe(first.record.id);
    expect(api.rows).toHaveLength(1);
  });

  it("treats equivalent PostgreSQL timestamptz text as the same immutable instant", async () => {
    api.respondWithOffsetTimestamp();

    const first = await persistGithubAiSourceArtifact(sourceResult());
    const second = await persistGithubAiSourceArtifact(sourceResult());

    expect(first.record.collected_at).toBe("2026-08-13T00:00:00+00:00");
    expect(second.record.id).toBe(first.record.id);
    expect(api.rows).toHaveLength(1);
  });

  it("rejects conflicting evidence for an existing execution identity", async () => {
    await persistGithubAiSourceArtifact(sourceResult(1));

    await expect(
      persistGithubAiSourceArtifact(sourceResult(2)),
    ).rejects.toBeInstanceOf(GithubAiSourceArtifactConflictError);
    expect(api.rows).toHaveLength(1);
  });

  it("does not return another Owner's Artifact", async () => {
    const created = await persistGithubAiSourceArtifact(sourceResult());
    vi.mocked(getOwnerUserId).mockReturnValue(ownerB);

    await expect(
      findGithubAiSourceArtifactById(created.record.id),
    ).resolves.toBeNull();
  });

  it("sanitizes database failures and never serializes raw credentials", async () => {
    api.failNext();

    const error = await persistGithubAiSourceArtifact(sourceResult()).catch(
      (caught) => caught,
    );

    expect(error).toBeInstanceOf(GithubAiSourceArtifactPersistenceError);
    expect(JSON.stringify(error)).not.toContain("db-secret");
    expect(JSON.stringify(error)).not.toContain("service-secret");
  });

  it("exposes no generic update/delete or browser boundary", () => {
    const source = readFileSync(
      new URL("./github-source-artifact-repository.ts", import.meta.url),
      "utf8",
    );

    expect(source).not.toMatch(/export (async )?function .*update/i);
    expect(source).not.toMatch(/export (async )?function .*delete/i);
    expect(source).not.toMatch(/\.update\s*\(/);
    expect(source).not.toMatch(/\.delete\s*\(/);
    expect(source).not.toContain("NEXT_PUBLIC");
  });
});
