import { createClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  acquireGithubAiDailyPipelineClaim,
  completeGithubAiDailyPipelineClaim,
  failGithubAiDailyPipelineClaim,
  findGithubAiDailyPipelineClaimById,
  findGithubAiDailyPipelineClaimBySlot,
  GithubAiDailyPipelineClaimError,
  GithubAiDailyPipelineClaimRecoveryRequiredError,
  heartbeatGithubAiDailyPipelineClaim,
  markGithubAiDailyPipelineClaimRecoveryRequired,
  reclaimGithubAiDailyPipelineClaim,
  recoverGithubAiDailyPipelineClaimToFailed,
} from "@/features/ai-intelligence-center/repositories/github-daily-pipeline-claim-repository";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  Database,
  GithubAiDailyPipelineClaimRow,
} from "@/lib/supabase/database.types";

vi.mock("server-only", () => ({}));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: vi.fn(),
}));

const ownerA = "11111111-1111-4111-8111-111111111111";
const ownerB = "22222222-2222-4222-8222-222222222222";
const slot = "2026-08-13T00:00:00.000Z";
const triggeredAt = "2026-08-13T00:00:01.000Z";
const startedAt = "2026-08-13T00:00:02.000Z";
const heartbeatAt = "2026-08-13T00:01:00.000Z";
const recoveryAt = "2026-08-13T00:02:00.000Z";
const reclaimedAt = "2026-08-13T00:03:00.000Z";
const finishedAt = "2026-08-13T00:10:00.000Z";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function recordValue(value: unknown) {
  if (!isRecord(value)) {
    throw new Error("Expected an object payload.");
  }

  return value;
}

function stringValue(value: Record<string, unknown>, key: string) {
  if (typeof value[key] !== "string") {
    throw new Error(`Expected ${key} to be a string.`);
  }

  return value[key] as string;
}

function numberValue(value: Record<string, unknown>, key: string) {
  if (typeof value[key] !== "number") {
    throw new Error(`Expected ${key} to be a number.`);
  }

  return value[key] as number;
}

function jsonResponse(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" },
  });
}

class ClaimControlPlaneApi {
  readonly rows: GithubAiDailyPipelineClaimRow[] = [];
  readonly rpcCalls: Array<{
    name: string;
    body: Record<string, unknown>;
  }> = [];
  nextError: string | null = null;
  malformedNextResponse = false;
  private sequence = 0;

  seed(ownerId: string, status = "running") {
    const row = this.makeRow({
      owner_id: ownerId,
      scheduled_for: `2026-08-${String(14 + this.sequence).padStart(2, "0")}T00:00:00.000Z`,
      triggered_at: triggeredAt,
      started_at: startedAt,
      status,
    });
    this.rows.push(row);
    return row;
  }

  readonly fetch: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const resource = url.pathname.split("/").at(-1) ?? "";

    if (request.method === "GET") {
      return this.read(url, resource);
    }

    if (request.method !== "POST") {
      return jsonResponse({ message: "Unsupported operation." }, 405);
    }

    const body = recordValue(await request.json());
    this.rpcCalls.push({ name: resource, body });

    if (this.nextError) {
      const error = this.nextError;
      this.nextError = null;
      return jsonResponse(
        {
          message: `${error} SUPABASE_SERVICE_ROLE_KEY=super-secret`,
          details: "Authorization: Bearer secret-value",
        },
        400,
      );
    }

    if (this.malformedNextResponse) {
      this.malformedNextResponse = false;
      return jsonResponse({ unsafe: true });
    }

    if (resource === "acquire_github_ai_daily_pipeline_claim") {
      return this.acquire(body);
    }

    const row = this.claim(body);

    if (row instanceof Response) {
      return row;
    }

    if (resource === "heartbeat_github_ai_daily_pipeline_claim") {
      row.updated_at = stringValue(body, "p_observed_at");
    } else if (resource === "complete_github_ai_daily_pipeline_claim") {
      row.status = stringValue(body, "p_outcome");
      row.finished_at = stringValue(body, "p_finished_at");
      row.failure_code =
        typeof body.p_failure_code === "string" ? body.p_failure_code : null;
      row.failure_summary =
        typeof body.p_failure_summary === "string"
          ? body.p_failure_summary
          : null;
      row.updated_at = row.finished_at;
    } else if (resource === "fail_github_ai_daily_pipeline_claim") {
      row.status = "failed";
      row.finished_at = stringValue(body, "p_finished_at");
      row.failure_code = stringValue(body, "p_failure_code");
      row.failure_summary = stringValue(body, "p_failure_summary");
      row.updated_at = row.finished_at;
    } else if (
      resource ===
      "mark_github_ai_daily_pipeline_claim_recovery_required"
    ) {
      row.status = "recovery_required";
      row.recovery_required_at = stringValue(
        body,
        "p_recovery_required_at",
      );
      row.failure_code = stringValue(body, "p_failure_code");
      row.failure_summary = stringValue(body, "p_failure_summary");
      row.updated_at = row.recovery_required_at;
    } else if (
      resource === "recover_github_ai_daily_pipeline_claim_to_failed"
    ) {
      row.status = "failed";
      row.recovery_required_at = null;
      row.finished_at = stringValue(body, "p_finished_at");
      row.failure_code = "GITHUB_AI_CLAIM_FINALIZATION_RECOVERY";
      row.failure_summary = stringValue(body, "p_failure_summary");
      row.updated_at = row.finished_at;
    } else if (resource === "reclaim_github_ai_daily_pipeline_claim") {
      row.status = "running";
      row.fencing_generation += 1;
      row.attempt_count += 1;
      row.triggered_at = stringValue(body, "p_triggered_at");
      row.started_at = stringValue(body, "p_started_at");
      row.recovery_required_at = null;
      row.finished_at = null;
      row.failure_code = null;
      row.failure_summary = null;
      row.updated_at = row.started_at;
    } else {
      return jsonResponse({ message: "Unknown RPC." }, 404);
    }

    return jsonResponse(row);
  };

  private makeRow(input: Record<string, unknown>) {
    this.sequence += 1;
    const status = stringValue(input, "status");
    const row: GithubAiDailyPipelineClaimRow = {
      id: `cccccccc-cccc-4ccc-8ccc-${String(this.sequence).padStart(12, "0")}`,
      owner_id: stringValue(input, "owner_id"),
      scheduled_for: stringValue(input, "scheduled_for"),
      triggered_at: stringValue(input, "triggered_at"),
      status,
      fencing_generation: 1,
      attempt_count: 1,
      started_at: stringValue(input, "started_at"),
      recovery_required_at:
        status === "recovery_required" ? recoveryAt : null,
      finished_at: ["succeeded", "partial", "failed"].includes(status)
        ? finishedAt
        : null,
      failure_code:
        status === "failed" || status === "recovery_required"
          ? "SAFE_FAILURE"
          : null,
      failure_summary:
        status === "failed" || status === "recovery_required"
          ? "Safe failure."
          : null,
      created_at: startedAt,
      updated_at:
        status === "recovery_required"
          ? recoveryAt
          : ["succeeded", "partial", "failed"].includes(status)
            ? finishedAt
            : startedAt,
    };
    return row;
  }

  private acquire(body: Record<string, unknown>) {
    const ownerId = stringValue(body, "p_owner_id");
    const scheduledFor = stringValue(body, "p_scheduled_for");
    const existing = this.rows.find(
      (row) =>
        row.owner_id === ownerId && row.scheduled_for === scheduledFor,
    );

    if (existing) {
      const disposition =
        existing.status === "running"
          ? "already_running"
          : existing.status === "recovery_required"
            ? "recovery_required"
            : existing.status === "failed"
              ? "already_failed"
              : "already_completed";
      return jsonResponse({ disposition, claim: existing });
    }

    const row = this.makeRow({
      owner_id: ownerId,
      scheduled_for: scheduledFor,
      triggered_at: stringValue(body, "p_triggered_at"),
      started_at: stringValue(body, "p_started_at"),
      status: "running",
    });
    this.rows.push(row);
    return jsonResponse({ disposition: "acquired", claim: row });
  }

  private claim(body: Record<string, unknown>) {
    const claimId = stringValue(body, "p_claim_id");
    const ownerId = stringValue(body, "p_owner_id");
    const row = this.rows.find((candidate) => candidate.id === claimId);

    if (!row) {
      return jsonResponse({ message: "GITHUB_AI_CLAIM_NOT_FOUND" }, 400);
    }

    if (row.owner_id !== ownerId) {
      return jsonResponse(
        { message: "GITHUB_AI_CLAIM_OWNER_MISMATCH" },
        400,
      );
    }

    const expectedFence = numberValue(
      body,
      "p_expected_fencing_generation",
    );
    if (row.fencing_generation !== expectedFence) {
      return jsonResponse(
        { message: "GITHUB_AI_CLAIM_STALE_FENCE" },
        400,
      );
    }

    return row;
  }

  private read(url: URL, resource: string) {
    if (resource !== "github_ai_daily_pipeline_claims") {
      return jsonResponse({ message: "Unknown table." }, 404);
    }

    return jsonResponse(
      this.rows.filter(
        (row) =>
          this.matches(url, "owner_id", row.owner_id) &&
          this.matches(url, "id", row.id) &&
          this.matches(url, "scheduled_for", row.scheduled_for),
      ),
    );
  }

  private matches(url: URL, key: string, value: string) {
    const filter = url.searchParams.get(key);
    return filter === null || filter === `eq.${value}`;
  }
}

describe("GitHub AI daily pipeline Claim Repository", () => {
  let api: ClaimControlPlaneApi;

  beforeEach(() => {
    process.env.OWNER_USER_ID = ownerA;
    api = new ClaimControlPlaneApi();
    vi.mocked(createSupabaseAdminClient).mockReturnValue(
      createClient<Database>("https://claim-test.supabase.co", "test-key", {
        global: { fetch: api.fetch },
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      }),
    );
  });

  it("acquires one Owner-scoped daily Claim and returns duplicate disposition", async () => {
    const first = await acquireGithubAiDailyPipelineClaim({
      scheduledFor: slot,
      triggeredAt,
      startedAt,
    });
    const duplicate = await acquireGithubAiDailyPipelineClaim({
      scheduledFor: slot,
      triggeredAt,
      startedAt,
    });

    expect(first.disposition).toBe("acquired");
    expect(duplicate.disposition).toBe("already_running");
    expect(duplicate.claim.id).toBe(first.claim.id);
    expect(api.rows).toHaveLength(1);
    expect(api.rpcCalls[0].body.p_owner_id).toBe(ownerA);
  });

  it("supports Owner-scoped reads without exposing cross-owner Claims", async () => {
    const own = api.seed(ownerA);
    const other = api.seed(ownerB);

    await expect(findGithubAiDailyPipelineClaimById(own.id)).resolves.toEqual(
      own,
    );
    await expect(
      findGithubAiDailyPipelineClaimBySlot(own.scheduled_for),
    ).resolves.toEqual(own);
    await expect(
      findGithubAiDailyPipelineClaimById(other.id),
    ).resolves.toBeNull();
  });

  it("normalizes PostgreSQL timestamptz output before runtime identity checks", async () => {
    const own = api.seed(ownerA);
    own.scheduled_for = "2026-08-14T00:00:00+00:00";
    own.triggered_at = "2026-08-13T00:00:01+00:00";
    own.started_at = "2026-08-13T00:00:02+00:00";
    own.created_at = "2026-08-13T00:00:02+00:00";
    own.updated_at = "2026-08-13T00:00:02+00:00";

    await expect(findGithubAiDailyPipelineClaimById(own.id)).resolves.toMatchObject({
      scheduled_for: "2026-08-14T00:00:00.000Z",
      triggered_at: "2026-08-13T00:00:01.000Z",
      started_at: "2026-08-13T00:00:02.000Z",
      created_at: "2026-08-13T00:00:02.000Z",
      updated_at: "2026-08-13T00:00:02.000Z",
    });
  });

  it("heartbeats and completes a fenced running Claim", async () => {
    const claim = api.seed(ownerA);

    const heartbeat = await heartbeatGithubAiDailyPipelineClaim({
      claimId: claim.id,
      fencingGeneration: 1,
      observedAt: heartbeatAt,
    });
    const completed = await completeGithubAiDailyPipelineClaim({
      claimId: claim.id,
      fencingGeneration: 1,
      outcome: "succeeded",
      finishedAt,
    });

    expect(heartbeat.updated_at).toBe(heartbeatAt);
    expect(completed.status).toBe("succeeded");
    expect(completed.finished_at).toBe(finishedAt);
    expect(completed.failure_code).toBeNull();
  });

  it("sanitizes bounded Partial and failure summaries before RPC calls", async () => {
    const partialClaim = api.seed(ownerA);
    const failedClaim = api.seed(ownerA);

    await completeGithubAiDailyPipelineClaim({
      claimId: partialClaim.id,
      fencingGeneration: 1,
      outcome: "partial",
      finishedAt,
      failureCode: "PARTIAL_COVERAGE",
      failureSummary: "Authorization: Bearer partial-secret",
    });
    await failGithubAiDailyPipelineClaim({
      claimId: failedClaim.id,
      fencingGeneration: 1,
      finishedAt,
      failureCode: "EXECUTION_FAILED",
      failureSummary: "SUPABASE_SERVICE_ROLE_KEY=database-secret",
    });

    const serialized = JSON.stringify(api.rpcCalls);
    expect(serialized).not.toContain("partial-secret");
    expect(serialized).not.toContain("database-secret");
    expect(serialized).toContain("[REDACTED]");
  });

  it("maps stale fences to a stable error without serializing database secrets", async () => {
    const claim = api.seed(ownerA);
    api.nextError = "GITHUB_AI_CLAIM_STALE_FENCE";

    const error = await heartbeatGithubAiDailyPipelineClaim({
      claimId: claim.id,
      fencingGeneration: 1,
      observedAt: heartbeatAt,
    }).catch((caught) => caught);

    expect(error).toBeInstanceOf(GithubAiDailyPipelineClaimError);
    expect(error.code).toBe("GITHUB_AI_CLAIM_STALE_FENCE");
    expect(JSON.stringify(error)).not.toContain("super-secret");
    expect(JSON.stringify(error)).not.toContain("secret-value");
  });

  it("marks Recovery Required, reclaims with a new Fence, and rejects the stale Fence", async () => {
    const claim = api.seed(ownerA);

    const recoveryRequired =
      await markGithubAiDailyPipelineClaimRecoveryRequired({
        claimId: claim.id,
        fencingGeneration: 1,
        recoveryRequiredAt: recoveryAt,
        failureCode: "CLAIM_FINALIZATION_UNCERTAIN",
        failureSummary: "Finalization requires explicit recovery.",
      });
    const reclaimed = await reclaimGithubAiDailyPipelineClaim({
      claimId: claim.id,
      fencingGeneration: 1,
      triggeredAt: reclaimedAt,
      startedAt: reclaimedAt,
    });

    expect(recoveryRequired.status).toBe("recovery_required");
    expect(reclaimed.status).toBe("running");
    expect(reclaimed.fencing_generation).toBe(2);
    expect(reclaimed.attempt_count).toBe(2);

    await expect(
      completeGithubAiDailyPipelineClaim({
        claimId: claim.id,
        fencingGeneration: 1,
        outcome: "succeeded",
        finishedAt,
      }),
    ).rejects.toMatchObject({ code: "GITHUB_AI_CLAIM_STALE_FENCE" });
  });

  it("recovers unresolved Claims to failed and preserves a safe failure contract", async () => {
    const claim = api.seed(ownerA, "recovery_required");

    const recovered = await recoverGithubAiDailyPipelineClaimToFailed({
      claimId: claim.id,
      fencingGeneration: 1,
      finishedAt,
      failureSummary: "Authorization: Bearer recovery-secret",
    });

    expect(recovered.status).toBe("failed");
    expect(recovered.finished_at).toBe(finishedAt);
    expect(recovered.failure_code).toBe(
      "GITHUB_AI_CLAIM_FINALIZATION_RECOVERY",
    );
    expect(recovered.failure_summary).not.toContain("recovery-secret");
  });

  it("uses authoritative readback after an uncertain terminal response", async () => {
    const claim = api.seed(ownerA, "succeeded");
    api.nextError = "SUPABASE_TEMPORARY_FAILURE";

    const confirmed = await completeGithubAiDailyPipelineClaim({
      claimId: claim.id,
      fencingGeneration: 1,
      outcome: "succeeded",
      finishedAt,
    });

    expect(confirmed.status).toBe("succeeded");
    expect(confirmed.finished_at).toBe(finishedAt);
  });

  it("returns a safe Recovery Required error when finalization remains unresolved", async () => {
    const claim = api.seed(ownerA);
    api.nextError = "SUPABASE_TEMPORARY_FAILURE";

    const error = await completeGithubAiDailyPipelineClaim({
      claimId: claim.id,
      fencingGeneration: 1,
      outcome: "succeeded",
      finishedAt,
    }).catch((caught) => caught);

    expect(error).toBeInstanceOf(
      GithubAiDailyPipelineClaimRecoveryRequiredError,
    );
    expect(error).toMatchObject({
      code: "GITHUB_AI_CLAIM_RECOVERY_REQUIRED",
      claimId: claim.id,
      fencingGeneration: 1,
      recoveryRequired: true,
    });
    expect(JSON.stringify(error)).not.toContain("super-secret");
    expect(JSON.stringify(error)).not.toContain("secret-value");
  });

  it("rejects unknown fields and malformed RPC responses", async () => {
    await expect(
      acquireGithubAiDailyPipelineClaim({
        scheduledFor: slot,
        triggeredAt,
        startedAt,
        query: "is:public",
      } as never),
    ).rejects.toMatchObject({ code: "GITHUB_AI_CLAIM_INVALID_INPUT" });

    api.malformedNextResponse = true;
    await expect(
      acquireGithubAiDailyPipelineClaim({
        scheduledFor: slot,
        triggeredAt,
        startedAt,
      }),
    ).rejects.toMatchObject({ code: "GITHUB_AI_CLAIM_TRANSACTION_FAILED" });
  });
});
