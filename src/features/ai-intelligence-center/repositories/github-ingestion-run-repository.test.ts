import { createClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, expectTypeOf, it, vi } from "vitest";

import {
  createGithubIngestionRun,
  findGithubIngestionRunById,
  findRunningGithubIngestionRuns,
  type GithubIngestionRunCompletionInput,
  GithubIngestionRunPersistenceError,
  GithubIngestionRunTransitionError,
  markGithubIngestionRunFailed,
  markGithubIngestionRunPartial,
  markGithubIngestionRunSucceeded,
  updateGithubIngestionRunProgress,
} from "@/features/ai-intelligence-center/repositories/github-ingestion-run-repository";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  Database,
  GithubAiIngestionRunRow,
} from "@/lib/supabase/database.types";

vi.mock("server-only", () => ({}));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: vi.fn(),
}));

const ownerA = "11111111-1111-4111-8111-111111111111";
const ownerB = "22222222-2222-4222-8222-222222222222";
const scheduledFor = "2026-08-10T01:00:00.000Z";
const startedAt = "2026-08-10T01:00:01.000Z";
const finishedAt = "2026-08-10T01:10:00.000Z";

type CapturedRequest = {
  method: string;
  onConflict: string | null;
  body: Record<string, unknown> | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function recordValue(value: unknown): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new Error("Expected a run object payload.");
  }

  return value;
}

function stringValue(record: Record<string, unknown>, key: string): string {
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

class InMemoryRunApi {
  readonly rows: GithubAiIngestionRunRow[] = [];
  readonly requests: CapturedRequest[] = [];

  private sequence = 0;
  private failingMethod: "GET" | "POST" | "PATCH" | null = null;

  failNext(method: "GET" | "POST" | "PATCH") {
    this.failingMethod = method;
  }

  seed(ownerId: string, status = "running") {
    const row = this.makeRow({
      owner_id: ownerId,
      scheduled_for: `2026-08-10T02:00:${String(this.sequence).padStart(2, "0")}.000Z`,
      status,
      started_at: startedAt,
      finished_at: status === "running" ? null : finishedAt,
    });
    this.rows.push(row);
    return row;
  }

  readonly fetch: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const table = url.pathname.split("/").at(-1);

    if (table !== "github_ai_ingestion_runs") {
      return jsonResponse({ message: "Unknown test table." }, 404);
    }

    const body = request.method === "GET" ? null : recordValue(await request.json());
    this.requests.push({
      method: request.method,
      onConflict: url.searchParams.get("on_conflict"),
      body,
    });

    if (this.failingMethod === request.method) {
      this.failingMethod = null;
      return jsonResponse(
        {
          message: "SUPABASE_SERVICE_ROLE_KEY=secret-value",
          details: "Authorization: Bearer secret-value",
        },
        500,
      );
    }

    if (request.method === "POST" && body) {
      return this.create(body);
    }

    if (request.method === "GET") {
      return this.read(url);
    }

    if (request.method === "PATCH" && body) {
      return this.update(url, body);
    }

    return jsonResponse({ message: "Unsupported test operation." }, 405);
  };

  private makeRow(input: Record<string, unknown>): GithubAiIngestionRunRow {
    this.sequence += 1;
    return {
      id: `cccccccc-cccc-4ccc-8ccc-${String(this.sequence).padStart(12, "0")}`,
      owner_id: stringValue(input, "owner_id"),
      scheduled_for: stringValue(input, "scheduled_for"),
      status: stringValue(input, "status"),
      started_at: stringValue(input, "started_at"),
      finished_at:
        typeof input.finished_at === "string" ? input.finished_at : null,
      requests_count: 0,
      candidates_count: 0,
      unique_repositories_count: 0,
      updated_repositories_count: 0,
      ranked_repositories_count: 0,
      rate_limit_remaining: null,
      rate_limit_reset_at: null,
      failure_code: null,
      failure_summary: null,
      created_at: "2026-08-10T01:00:00.000Z",
    };
  }

  private create(body: Record<string, unknown>) {
    const ownerId = stringValue(body, "owner_id");
    const scheduled = stringValue(body, "scheduled_for");
    const existing = this.rows.find(
      (row) => row.owner_id === ownerId && row.scheduled_for === scheduled,
    );

    if (existing) {
      return jsonResponse([], 201);
    }

    const row = this.makeRow(body);
    this.rows.push(row);
    return jsonResponse([row], 201);
  }

  private read(url: URL) {
    const rows = this.rows.filter((row) => {
      return (
        this.matches(url, "owner_id", row.owner_id) &&
        this.matches(url, "id", row.id) &&
        this.matches(url, "scheduled_for", row.scheduled_for) &&
        this.matches(url, "status", row.status)
      );
    });

    rows.sort((left, right) => left.scheduled_for.localeCompare(right.scheduled_for));
    return jsonResponse(rows);
  }

  private update(url: URL, body: Record<string, unknown>) {
    for (const key of [
      "requests_count",
      "candidates_count",
      "unique_repositories_count",
      "updated_repositories_count",
      "ranked_repositories_count",
      "rate_limit_remaining",
    ]) {
      const value = body[key];
      if (typeof value === "number" && value < 0) {
        return jsonResponse({ message: "count constraint failed" }, 400);
      }
    }

    const updated: GithubAiIngestionRunRow[] = [];
    for (let index = 0; index < this.rows.length; index += 1) {
      const row = this.rows[index];
      if (
        !this.matches(url, "owner_id", row.owner_id) ||
        !this.matches(url, "id", row.id) ||
        !this.matches(url, "status", row.status)
      ) {
        continue;
      }

      const next = { ...row, ...body };
      this.rows[index] = next;
      updated.push(next);
    }

    return jsonResponse(updated);
  }

  private matches(url: URL, key: string, actual: string) {
    const filter = url.searchParams.get(key);
    return filter === null || filter === `eq.${actual}`;
  }
}

describe("GitHub ingestion run persistence", () => {
  let api: InMemoryRunApi;

  beforeEach(() => {
    api = new InMemoryRunApi();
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

  it("creates a running run with authoritative owner and the idempotency key", async () => {
    const input = {
      scheduled_for: scheduledFor,
      started_at: startedAt,
      owner_id: ownerB,
      status: "failed",
    };
    const row = await createGithubIngestionRun(input);
    const request = api.requests[0];

    expect(row).toMatchObject({
      owner_id: ownerA,
      scheduled_for: scheduledFor,
      status: "running",
      finished_at: null,
    });
    expect(request?.onConflict).toBe("owner_id,scheduled_for");
    expect(request?.body).toMatchObject({
      owner_id: ownerA,
      status: "running",
      finished_at: null,
    });
  });

  it("requires a non-null timestamp at the terminal application type boundary", () => {
    expectTypeOf<GithubIngestionRunCompletionInput["finished_at"]>().toEqualTypeOf<string>();
  });

  it("rejects a non-null finished_at on running create and progress paths", async () => {
    await expect(
      Reflect.apply(createGithubIngestionRun, undefined, [
        {
          scheduled_for: scheduledFor,
          started_at: startedAt,
          finished_at: finishedAt,
        },
      ]),
    ).rejects.toBeInstanceOf(GithubIngestionRunPersistenceError);
    expect(api.requests).toHaveLength(0);

    const run = await createGithubIngestionRun({
      scheduled_for: scheduledFor,
      started_at: startedAt,
    });
    const requestsBefore = api.requests.length;

    await expect(
      Reflect.apply(updateGithubIngestionRunProgress, undefined, [
        run.id,
        { requests_count: 1, finished_at: finishedAt },
      ]),
    ).rejects.toBeInstanceOf(GithubIngestionRunPersistenceError);
    expect(api.requests).toHaveLength(requestsBefore);
  });

  it("returns the existing run for the same owner and schedule", async () => {
    const first = await createGithubIngestionRun({
      scheduled_for: scheduledFor,
      started_at: startedAt,
    });
    const second = await createGithubIngestionRun({
      scheduled_for: scheduledFor,
      started_at: "2026-08-10T01:00:02.000Z",
    });

    expect(second.id).toBe(first.id);
    expect(api.rows).toHaveLength(1);
  });

  it("queries runs only in the authoritative owner scope", async () => {
    const ownerBRun = api.seed(ownerB);
    const ownerARun = await createGithubIngestionRun({
      scheduled_for: scheduledFor,
      started_at: startedAt,
    });

    await expect(findGithubIngestionRunById(ownerBRun.id)).resolves.toBeNull();
    await expect(findGithubIngestionRunById(ownerARun.id)).resolves.toEqual(ownerARun);
    await expect(findRunningGithubIngestionRuns()).resolves.toEqual([ownerARun]);
  });

  it("updates progress counts and rate-limit state while remaining running", async () => {
    const run = await createGithubIngestionRun({
      scheduled_for: scheduledFor,
      started_at: startedAt,
    });
    const updated = await updateGithubIngestionRunProgress(run.id, {
      requests_count: 4,
      candidates_count: 20,
      unique_repositories_count: 12,
      updated_repositories_count: 9,
      ranked_repositories_count: 6,
      rate_limit_remaining: 4980,
      rate_limit_reset_at: "2026-08-10T02:00:00.000Z",
    });

    expect(updated).toMatchObject({
      status: "running",
      finished_at: null,
      requests_count: 4,
      candidates_count: 20,
      unique_repositories_count: 12,
      updated_repositories_count: 9,
      ranked_repositories_count: 6,
      rate_limit_remaining: 4980,
      rate_limit_reset_at: "2026-08-10T02:00:00.000Z",
    });
  });

  it("atomically marks a running run succeeded with finished_at and metrics", async () => {
    const run = await createGithubIngestionRun({
      scheduled_for: scheduledFor,
      started_at: startedAt,
    });
    const completed = await markGithubIngestionRunSucceeded(run.id, {
      finished_at: finishedAt,
      requests_count: 5,
      ranked_repositories_count: 3,
    });

    expect(completed).toMatchObject({
      status: "succeeded",
      finished_at: finishedAt,
      requests_count: 5,
      ranked_repositories_count: 3,
      failure_code: null,
      failure_summary: null,
    });
  });

  it.each([
    ["succeeded", markGithubIngestionRunSucceeded],
    ["partial", markGithubIngestionRunPartial],
    ["failed", markGithubIngestionRunFailed],
  ])("rejects a null finished_at for terminal status %s", async (_status, complete) => {
    const run = await createGithubIngestionRun({
      scheduled_for: scheduledFor,
      started_at: startedAt,
    });
    const requestsBefore = api.requests.length;

    await expect(
      Reflect.apply(complete, undefined, [
        run.id,
        {
          finished_at: null,
          failure_code: "FAKE_FAILURE",
          failure_summary: "ordinary failure context",
        },
      ]),
    ).rejects.toBeInstanceOf(GithubIngestionRunPersistenceError);
    expect(api.requests).toHaveLength(requestsBefore);
    expect(api.rows[0]).toMatchObject({ status: "running", finished_at: null });
  });

  it("rejects an invalid terminal timestamp before database access", async () => {
    const run = await createGithubIngestionRun({
      scheduled_for: scheduledFor,
      started_at: startedAt,
    });
    const requestsBefore = api.requests.length;

    await expect(
      Reflect.apply(markGithubIngestionRunSucceeded, undefined, [
        run.id,
        { finished_at: "not-a-timestamp" },
      ]),
    ).rejects.toBeInstanceOf(GithubIngestionRunPersistenceError);
    expect(api.requests).toHaveLength(requestsBefore);
  });

  it("marks partial and failed runs with bounded redacted failure text", async () => {
    const partialRun = await createGithubIngestionRun({
      scheduled_for: scheduledFor,
      started_at: startedAt,
    });
    const failedRun = await createGithubIngestionRun({
      scheduled_for: "2026-08-10T02:00:00.000Z",
      started_at: startedAt,
    });
    const partial = await markGithubIngestionRunPartial(partialRun.id, {
      finished_at: finishedAt,
      failure_code: "RATE_LIMIT",
      failure_summary: "GITHUB_TOKEN=top-secret request was partial",
    });
    const failed = await markGithubIngestionRunFailed(failedRun.id, {
      finished_at: finishedAt,
      failure_code: "UPSTREAM_FAILURE",
      failure_summary: `Authorization: Bearer hidden-token ${"x".repeat(600)}`,
    });

    expect(partial.status).toBe("partial");
    expect(partial.failure_summary).toBe(
      "GITHUB_TOKEN=[REDACTED] request was partial",
    );
    expect(failed.status).toBe("failed");
    expect(failed.failure_summary).not.toContain("hidden-token");
    expect(failed.failure_summary?.length).toBeLessThanOrEqual(500);
  });

  it("rejects all transitions and progress updates after a terminal state", async () => {
    const run = await createGithubIngestionRun({
      scheduled_for: scheduledFor,
      started_at: startedAt,
    });
    await markGithubIngestionRunSucceeded(run.id, { finished_at: finishedAt });

    await expect(
      markGithubIngestionRunFailed(run.id, {
        finished_at: "2026-08-10T01:20:00.000Z",
        failure_code: "LATE_FAILURE",
        failure_summary: "must not persist",
      }),
    ).rejects.toBeInstanceOf(GithubIngestionRunTransitionError);
    await expect(
      updateGithubIngestionRunProgress(run.id, { requests_count: 99 }),
    ).rejects.toBeInstanceOf(GithubIngestionRunTransitionError);
    expect(api.rows[0]).toMatchObject({
      status: "succeeded",
      requests_count: 0,
      failure_code: null,
    });
  });

  it("rejects negative progress before issuing a database update", async () => {
    const run = await createGithubIngestionRun({
      scheduled_for: scheduledFor,
      started_at: startedAt,
    });
    const patchesBefore = api.requests.filter((request) => request.method === "PATCH");

    await expect(
      updateGithubIngestionRunProgress(run.id, { requests_count: -1 }),
    ).rejects.toBeInstanceOf(GithubIngestionRunPersistenceError);
    expect(api.requests.filter((request) => request.method === "PATCH")).toEqual(
      patchesBefore,
    );
  });

  it("extracts and sanitizes a raw Error without persisting its stack", async () => {
    const run = await createGithubIngestionRun({
      scheduled_for: scheduledFor,
      started_at: startedAt,
    });
    const error = new Error("GITHUB_TOKEN=fake-error-secret request failed");
    error.stack = "STACK fake-stack-secret";

    const failed = await Reflect.apply(markGithubIngestionRunFailed, undefined, [
      run.id,
      {
        finished_at: finishedAt,
        failure_code: "UPSTREAM_FAILURE",
        failure_summary: error,
      },
    ]);

    expect(failed.failure_summary).toBe(
      "GITHUB_TOKEN=[REDACTED] request failed",
    );
    expect(failed.failure_summary).not.toContain("fake-stack-secret");
  });

  it("fails closed for cross-owner updates and database errors without leaking secrets", async () => {
    const ownerBRun = api.seed(ownerB);
    const ownerARun = api.seed(ownerA);

    await expect(
      markGithubIngestionRunSucceeded(ownerBRun.id, { finished_at: finishedAt }),
    ).rejects.toEqual(new GithubIngestionRunPersistenceError());
    expect(api.rows[0]?.status).toBe("running");

    api.failNext("POST");
    await expect(
      createGithubIngestionRun({
        scheduled_for: scheduledFor,
        started_at: startedAt,
      }),
    ).rejects.toEqual(new GithubIngestionRunPersistenceError());
    api.failNext("GET");
    await expect(findGithubIngestionRunById(ownerBRun.id)).rejects.toEqual(
      new GithubIngestionRunPersistenceError(),
    );
    api.failNext("PATCH");
    await expect(
      updateGithubIngestionRunProgress(ownerARun.id, { requests_count: 1 }),
    ).rejects.toEqual(new GithubIngestionRunPersistenceError());
    expect(new GithubIngestionRunPersistenceError().message).not.toContain(
      "secret-value",
    );
  });
});
