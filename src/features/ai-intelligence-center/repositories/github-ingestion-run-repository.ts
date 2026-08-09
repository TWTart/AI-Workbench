import "server-only";

import { getOwnerUserId } from "@/lib/auth/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";

type RunTable = Database["public"]["Tables"]["github_ai_ingestion_runs"];
type RunInsert = RunTable["Insert"];
type RunUpdate = RunTable["Update"];
type RunRow = RunTable["Row"];
type AdminClient = ReturnType<typeof createSupabaseAdminClient>;

type ProgressFields =
  | "requests_count"
  | "candidates_count"
  | "unique_repositories_count"
  | "updated_repositories_count"
  | "ranked_repositories_count"
  | "rate_limit_remaining"
  | "rate_limit_reset_at";

export type GithubIngestionRunCreateInput = Required<
  Pick<RunInsert, "scheduled_for" | "started_at">
>;

export type GithubIngestionRunProgressInput = Pick<RunUpdate, ProgressFields>;

export type GithubIngestionRunCompletionInput = Required<
  Pick<RunUpdate, "finished_at">
> &
  GithubIngestionRunProgressInput;

export type GithubIngestionRunFailureInput = GithubIngestionRunCompletionInput &
  Pick<RunUpdate, "failure_code" | "failure_summary">;

type TerminalRunStatus = "succeeded" | "partial" | "failed";

export class GithubIngestionRunPersistenceError extends Error {
  constructor() {
    super("GitHub ingestion run persistence failed.");
    this.name = "GithubIngestionRunPersistenceError";
  }
}

export class GithubIngestionRunTransitionError extends Error {
  constructor() {
    super("GitHub ingestion run transition is not allowed.");
    this.name = "GithubIngestionRunTransitionError";
  }
}

const runConflictTarget = "owner_id,scheduled_for";
const maxFailureCodeLength = 100;
const maxFailureSummaryLength = 500;
const sensitiveAssignmentPattern =
  /\b(?:GITHUB_TOKEN|AUTHORIZATION|COOKIE|SUPABASE_SERVICE_ROLE_KEY|CRON_SECRET|DATABASE_URL|DATABASE_PASSWORD|PASSWORD)\b\s*[:=]\s*(?:Bearer\s+)?[^\s,;]+/gi;
const bearerTokenPattern = /\bBearer\s+[^\s,;]+/gi;

function sanitizeFailureText(
  value: string | null | undefined,
  maxLength: number,
): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== "string") {
    throw new GithubIngestionRunPersistenceError();
  }

  const sanitized = value
    .replace(sensitiveAssignmentPattern, "[REDACTED]")
    .replace(bearerTokenPattern, "[REDACTED]")
    .trim()
    .slice(0, maxLength);

  return sanitized.length === 0 ? null : sanitized;
}

function validateProgress(input: GithubIngestionRunProgressInput) {
  const counts = [
    input.requests_count,
    input.candidates_count,
    input.unique_repositories_count,
    input.updated_repositories_count,
    input.ranked_repositories_count,
  ];

  if (
    counts.some(
      (value) => value !== undefined && (!Number.isFinite(value) || value < 0),
    ) ||
    (input.rate_limit_remaining !== undefined &&
      input.rate_limit_remaining !== null &&
      (!Number.isFinite(input.rate_limit_remaining) ||
        input.rate_limit_remaining < 0))
  ) {
    throw new GithubIngestionRunPersistenceError();
  }
}

function toProgressUpdate(input: GithubIngestionRunProgressInput): RunUpdate {
  validateProgress(input);

  return {
    ...(input.requests_count === undefined
      ? {}
      : { requests_count: input.requests_count }),
    ...(input.candidates_count === undefined
      ? {}
      : { candidates_count: input.candidates_count }),
    ...(input.unique_repositories_count === undefined
      ? {}
      : { unique_repositories_count: input.unique_repositories_count }),
    ...(input.updated_repositories_count === undefined
      ? {}
      : { updated_repositories_count: input.updated_repositories_count }),
    ...(input.ranked_repositories_count === undefined
      ? {}
      : { ranked_repositories_count: input.ranked_repositories_count }),
    ...(input.rate_limit_remaining === undefined
      ? {}
      : { rate_limit_remaining: input.rate_limit_remaining }),
    ...(input.rate_limit_reset_at === undefined
      ? {}
      : { rate_limit_reset_at: input.rate_limit_reset_at }),
  };
}

async function queryRunById(
  client: AdminClient,
  ownerId: string,
  runId: string,
): Promise<RunRow | null> {
  const { data, error } = await client
    .from("github_ai_ingestion_runs")
    .select("*")
    .eq("owner_id", ownerId)
    .eq("id", runId)
    .limit(1);

  if (error) {
    throw new GithubIngestionRunPersistenceError();
  }

  return data?.[0] ?? null;
}

async function queryRunByScheduledFor(
  client: AdminClient,
  ownerId: string,
  scheduledFor: string,
): Promise<RunRow | null> {
  const { data, error } = await client
    .from("github_ai_ingestion_runs")
    .select("*")
    .eq("owner_id", ownerId)
    .eq("scheduled_for", scheduledFor)
    .limit(1);

  if (error) {
    throw new GithubIngestionRunPersistenceError();
  }

  return data?.[0] ?? null;
}

export async function createGithubIngestionRun(
  input: GithubIngestionRunCreateInput,
): Promise<RunRow> {
  const ownerId = getOwnerUserId();
  const client = createSupabaseAdminClient();
  const record: RunInsert = {
    owner_id: ownerId,
    scheduled_for: input.scheduled_for,
    status: "running",
    started_at: input.started_at,
    finished_at: null,
    failure_code: null,
    failure_summary: null,
  };

  try {
    const { data, error } = await client
      .from("github_ai_ingestion_runs")
      .upsert(record, {
        onConflict: runConflictTarget,
        ignoreDuplicates: true,
        defaultToNull: false,
      })
      .select("*");

    if (error) {
      throw new GithubIngestionRunPersistenceError();
    }

    const inserted = data?.[0];

    if (inserted) {
      return inserted;
    }

    const existing = await queryRunByScheduledFor(
      client,
      ownerId,
      input.scheduled_for,
    );

    if (!existing) {
      throw new GithubIngestionRunPersistenceError();
    }

    return existing;
  } catch (error) {
    if (error instanceof GithubIngestionRunPersistenceError) {
      throw error;
    }

    throw new GithubIngestionRunPersistenceError();
  }
}

export async function findGithubIngestionRunById(
  runId: string,
): Promise<RunRow | null> {
  const ownerId = getOwnerUserId();
  const client = createSupabaseAdminClient();

  try {
    return await queryRunById(client, ownerId, runId);
  } catch (error) {
    if (error instanceof GithubIngestionRunPersistenceError) {
      throw error;
    }

    throw new GithubIngestionRunPersistenceError();
  }
}

export async function findRunningGithubIngestionRuns(): Promise<RunRow[]> {
  const ownerId = getOwnerUserId();
  const client = createSupabaseAdminClient();

  try {
    const { data, error } = await client
      .from("github_ai_ingestion_runs")
      .select("*")
      .eq("owner_id", ownerId)
      .eq("status", "running")
      .order("scheduled_for", { ascending: true });

    if (error) {
      throw new GithubIngestionRunPersistenceError();
    }

    return data ?? [];
  } catch (error) {
    if (error instanceof GithubIngestionRunPersistenceError) {
      throw error;
    }

    throw new GithubIngestionRunPersistenceError();
  }
}

async function updateRunningRun(
  runId: string,
  update: RunUpdate,
): Promise<RunRow> {
  const ownerId = getOwnerUserId();
  const client = createSupabaseAdminClient();

  try {
    const { data, error } = await client
      .from("github_ai_ingestion_runs")
      .update(update)
      .eq("owner_id", ownerId)
      .eq("id", runId)
      .eq("status", "running")
      .select("*")
      .limit(1);

    if (error) {
      throw new GithubIngestionRunPersistenceError();
    }

    const updated = data?.[0];

    if (updated) {
      return updated;
    }

    const existing = await queryRunById(client, ownerId, runId);

    if (existing) {
      throw new GithubIngestionRunTransitionError();
    }

    throw new GithubIngestionRunPersistenceError();
  } catch (error) {
    if (
      error instanceof GithubIngestionRunPersistenceError ||
      error instanceof GithubIngestionRunTransitionError
    ) {
      throw error;
    }

    throw new GithubIngestionRunPersistenceError();
  }
}

export async function updateGithubIngestionRunProgress(
  runId: string,
  input: GithubIngestionRunProgressInput,
): Promise<RunRow> {
  return updateRunningRun(runId, toProgressUpdate(input));
}

async function completeGithubIngestionRun(
  runId: string,
  status: TerminalRunStatus,
  input: GithubIngestionRunCompletionInput,
  failureCode: string | null | undefined,
  failureSummary: string | null | undefined,
): Promise<RunRow> {
  const progress = toProgressUpdate(input);
  const update: RunUpdate = {
    ...progress,
    status,
    finished_at: input.finished_at,
    failure_code:
      status === "succeeded"
        ? null
        : sanitizeFailureText(failureCode, maxFailureCodeLength),
    failure_summary:
      status === "succeeded"
        ? null
        : sanitizeFailureText(failureSummary, maxFailureSummaryLength),
  };

  return updateRunningRun(runId, update);
}

export async function markGithubIngestionRunSucceeded(
  runId: string,
  input: GithubIngestionRunCompletionInput,
): Promise<RunRow> {
  return completeGithubIngestionRun(runId, "succeeded", input, null, null);
}

export async function markGithubIngestionRunPartial(
  runId: string,
  input: GithubIngestionRunFailureInput,
): Promise<RunRow> {
  return completeGithubIngestionRun(
    runId,
    "partial",
    input,
    input.failure_code,
    input.failure_summary,
  );
}

export async function markGithubIngestionRunFailed(
  runId: string,
  input: GithubIngestionRunFailureInput,
): Promise<RunRow> {
  return completeGithubIngestionRun(
    runId,
    "failed",
    input,
    input.failure_code,
    input.failure_summary,
  );
}
