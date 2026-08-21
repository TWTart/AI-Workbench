import "server-only";

import { sanitizeFailureText } from "@/features/ai-intelligence-center/security/credential-sanitizer";
import { getOwnerUserId } from "@/lib/auth/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";

type ClaimRow =
  Database["public"]["Tables"]["github_ai_daily_pipeline_claims"]["Row"];
type ClaimFunctions = Database["public"]["Functions"];
type AdminClient = ReturnType<typeof createSupabaseAdminClient>;

export type GithubAiDailyPipelineClaimStatus =
  | "running"
  | "succeeded"
  | "partial"
  | "failed"
  | "recovery_required";

export type GithubAiDailyPipelineClaimDisposition =
  | "acquired"
  | "already_running"
  | "already_completed"
  | "already_failed"
  | "recovery_required";

export type GithubAiDailyPipelineClaim = Readonly<
  Omit<ClaimRow, "status"> & { status: GithubAiDailyPipelineClaimStatus }
>;

export type GithubAiDailyPipelineClaimAcquisition = Readonly<{
  disposition: GithubAiDailyPipelineClaimDisposition;
  claim: GithubAiDailyPipelineClaim;
}>;

export type GithubAiDailyPipelineClaimErrorCode =
  | "GITHUB_AI_CLAIM_INVALID_INPUT"
  | "GITHUB_AI_CLAIM_NOT_FOUND"
  | "GITHUB_AI_CLAIM_OWNER_MISMATCH"
  | "GITHUB_AI_CLAIM_INVALID_TRANSITION"
  | "GITHUB_AI_CLAIM_STALE_FENCE"
  | "GITHUB_AI_CLAIM_ATTEMPT_LIMIT_REACHED"
  | "GITHUB_AI_CLAIM_RECOVERY_REQUIRED"
  | "GITHUB_AI_CLAIM_TRANSACTION_FAILED";

const claimErrorMessages: Record<
  GithubAiDailyPipelineClaimErrorCode,
  string
> = {
  GITHUB_AI_CLAIM_INVALID_INPUT: "GitHub AI daily Claim input is invalid.",
  GITHUB_AI_CLAIM_NOT_FOUND: "GitHub AI daily Claim was not found.",
  GITHUB_AI_CLAIM_OWNER_MISMATCH:
    "GitHub AI daily Claim does not belong to the current Owner.",
  GITHUB_AI_CLAIM_INVALID_TRANSITION:
    "GitHub AI daily Claim lifecycle transition is not allowed.",
  GITHUB_AI_CLAIM_STALE_FENCE:
    "GitHub AI daily Claim fencing generation is stale.",
  GITHUB_AI_CLAIM_ATTEMPT_LIMIT_REACHED:
    "GitHub AI daily Claim attempt limit was reached.",
  GITHUB_AI_CLAIM_RECOVERY_REQUIRED:
    "GitHub AI daily Claim requires explicit recovery.",
  GITHUB_AI_CLAIM_TRANSACTION_FAILED:
    "GitHub AI daily Claim transaction failed.",
};

export class GithubAiDailyPipelineClaimError extends Error {
  readonly code: GithubAiDailyPipelineClaimErrorCode;

  constructor(code: GithubAiDailyPipelineClaimErrorCode) {
    super(claimErrorMessages[code]);
    this.name = "GithubAiDailyPipelineClaimError";
    this.code = code;
  }
}

export class GithubAiDailyPipelineClaimRecoveryRequiredError extends Error {
  readonly code = "GITHUB_AI_CLAIM_RECOVERY_REQUIRED" as const;
  readonly claimId: string;
  readonly fencingGeneration: number;
  readonly recoveryRequired = true as const;

  constructor(claimId: string, fencingGeneration: number) {
    super(claimErrorMessages.GITHUB_AI_CLAIM_RECOVERY_REQUIRED);
    this.name = "GithubAiDailyPipelineClaimRecoveryRequiredError";
    this.claimId = claimId;
    this.fencingGeneration = fencingGeneration;
  }
}

export type GithubAiDailyPipelineClaimAcquireInput = Readonly<{
  scheduledFor: string;
  triggeredAt: string;
  startedAt: string;
}>;

export type GithubAiDailyPipelineClaimHeartbeatInput = Readonly<{
  claimId: string;
  fencingGeneration: number;
  observedAt: string;
}>;

export type GithubAiDailyPipelineClaimCompletionInput = Readonly<{
  claimId: string;
  fencingGeneration: number;
  outcome: "succeeded" | "partial";
  finishedAt: string;
  failureCode?: string;
  failureSummary?: string;
}>;

export type GithubAiDailyPipelineClaimFailureInput = Readonly<{
  claimId: string;
  fencingGeneration: number;
  finishedAt: string;
  failureCode: string;
  failureSummary: string;
}>;

export type GithubAiDailyPipelineClaimRecoveryRequiredInput = Readonly<{
  claimId: string;
  fencingGeneration: number;
  recoveryRequiredAt: string;
  failureCode: string;
  failureSummary: string;
}>;

export type GithubAiDailyPipelineClaimRecoveryInput = Readonly<{
  claimId: string;
  fencingGeneration: number;
  finishedAt: string;
  failureSummary: string;
}>;

export type GithubAiDailyPipelineClaimReclaimInput = Readonly<{
  claimId: string;
  fencingGeneration: number;
  triggeredAt: string;
  startedAt: string;
}>;

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const failureCodePattern = /^[A-Z0-9_]{1,100}$/;
const claimStatuses = new Set<GithubAiDailyPipelineClaimStatus>([
  "running",
  "succeeded",
  "partial",
  "failed",
  "recovery_required",
]);
const claimDispositions = new Set<GithubAiDailyPipelineClaimDisposition>([
  "acquired",
  "already_running",
  "already_completed",
  "already_failed",
  "recovery_required",
]);

function invalidInput(): never {
  throw new GithubAiDailyPipelineClaimError("GITHUB_AI_CLAIM_INVALID_INPUT");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(
  value: Record<string, unknown>,
  allowed: ReadonlySet<string>,
  required: ReadonlySet<string>,
) {
  const keys = Object.keys(value);
  return (
    keys.every((key) => allowed.has(key)) &&
    [...required].every((key) => Object.hasOwn(value, key))
  );
}

function requireUuid(value: unknown) {
  if (typeof value !== "string" || !uuidPattern.test(value)) {
    return invalidInput();
  }

  return value.toLowerCase();
}

function requireTimestamp(value: unknown) {
  if (typeof value !== "string") {
    return invalidInput();
  }

  const epoch = Date.parse(value);

  if (!Number.isFinite(epoch) || new Date(epoch).toISOString() !== value) {
    return invalidInput();
  }

  return value;
}

function requireUtcDailySlot(value: unknown) {
  const timestamp = requireTimestamp(value);

  if (!timestamp.endsWith("T00:00:00.000Z")) {
    return invalidInput();
  }

  return timestamp;
}

function requireFence(value: unknown) {
  if (!Number.isSafeInteger(value) || (value as number) < 1) {
    return invalidInput();
  }

  return value as number;
}

function requireFailureCode(value: unknown) {
  if (typeof value !== "string" || !failureCodePattern.test(value)) {
    return invalidInput();
  }

  return value;
}

function requireFailureSummary(value: unknown) {
  const summary = sanitizeFailureText(value, 500);

  if (summary === null) {
    return invalidInput();
  }

  return summary;
}

function requireOwnerId() {
  try {
    return getOwnerUserId();
  } catch {
    throw new GithubAiDailyPipelineClaimError(
      "GITHUB_AI_CLAIM_TRANSACTION_FAILED",
    );
  }
}

function nullableTimestamp(value: unknown) {
  if (value === null) {
    return null;
  }

  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) {
    throw new GithubAiDailyPipelineClaimError(
      "GITHUB_AI_CLAIM_TRANSACTION_FAILED",
    );
  }

  return new Date(value).toISOString();
}

function databaseTimestamp(value: unknown) {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) {
    throw new GithubAiDailyPipelineClaimError(
      "GITHUB_AI_CLAIM_TRANSACTION_FAILED",
    );
  }

  return new Date(value).toISOString();
}

function parseClaim(value: unknown): GithubAiDailyPipelineClaim {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    !uuidPattern.test(value.id) ||
    typeof value.owner_id !== "string" ||
    !uuidPattern.test(value.owner_id) ||
    typeof value.scheduled_for !== "string" ||
    !Number.isFinite(Date.parse(value.scheduled_for)) ||
    typeof value.triggered_at !== "string" ||
    !Number.isFinite(Date.parse(value.triggered_at)) ||
    typeof value.status !== "string" ||
    !claimStatuses.has(value.status as GithubAiDailyPipelineClaimStatus) ||
    !Number.isSafeInteger(value.fencing_generation) ||
    (value.fencing_generation as number) < 1 ||
    !Number.isSafeInteger(value.attempt_count) ||
    (value.attempt_count as number) < 1 ||
    typeof value.started_at !== "string" ||
    !Number.isFinite(Date.parse(value.started_at)) ||
    typeof value.created_at !== "string" ||
    !Number.isFinite(Date.parse(value.created_at)) ||
    typeof value.updated_at !== "string" ||
    !Number.isFinite(Date.parse(value.updated_at)) ||
    (value.failure_code !== null && typeof value.failure_code !== "string") ||
    (value.failure_summary !== null &&
      typeof value.failure_summary !== "string")
  ) {
    throw new GithubAiDailyPipelineClaimError(
      "GITHUB_AI_CLAIM_TRANSACTION_FAILED",
    );
  }

  return Object.freeze({
    ...value,
    scheduled_for: databaseTimestamp(value.scheduled_for),
    triggered_at: databaseTimestamp(value.triggered_at),
    started_at: databaseTimestamp(value.started_at),
    recovery_required_at: nullableTimestamp(value.recovery_required_at),
    finished_at: nullableTimestamp(value.finished_at),
    created_at: databaseTimestamp(value.created_at),
    updated_at: databaseTimestamp(value.updated_at),
  }) as unknown as GithubAiDailyPipelineClaim;
}

function parseAcquisition(value: unknown): GithubAiDailyPipelineClaimAcquisition {
  if (
    !isRecord(value) ||
    typeof value.disposition !== "string" ||
    !claimDispositions.has(
      value.disposition as GithubAiDailyPipelineClaimDisposition,
    )
  ) {
    throw new GithubAiDailyPipelineClaimError(
      "GITHUB_AI_CLAIM_TRANSACTION_FAILED",
    );
  }

  return Object.freeze({
    disposition: value.disposition as GithubAiDailyPipelineClaimDisposition,
    claim: parseClaim(value.claim),
  });
}

function safeErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  if (isRecord(error) && typeof error.message === "string") {
    return error.message;
  }

  return "";
}

function mapRpcError(error: unknown) {
  const message = safeErrorMessage(error);
  const codes: readonly GithubAiDailyPipelineClaimErrorCode[] = [
    "GITHUB_AI_CLAIM_INVALID_INPUT",
    "GITHUB_AI_CLAIM_NOT_FOUND",
    "GITHUB_AI_CLAIM_OWNER_MISMATCH",
    "GITHUB_AI_CLAIM_INVALID_TRANSITION",
    "GITHUB_AI_CLAIM_STALE_FENCE",
    "GITHUB_AI_CLAIM_ATTEMPT_LIMIT_REACHED",
    "GITHUB_AI_CLAIM_RECOVERY_REQUIRED",
  ];

  for (const code of codes) {
    if (message.includes(code)) {
      return new GithubAiDailyPipelineClaimError(code);
    }
  }

  return new GithubAiDailyPipelineClaimError(
    "GITHUB_AI_CLAIM_TRANSACTION_FAILED",
  );
}

async function queryClaim(
  client: AdminClient,
  ownerId: string,
  filters: Readonly<Record<string, string>>,
) {
  let query = client
    .from("github_ai_daily_pipeline_claims")
    .select("*")
    .eq("owner_id", ownerId);

  for (const [field, value] of Object.entries(filters)) {
    query = query.eq(field, value);
  }

  const { data, error } = await query.limit(1);

  if (error) {
    throw new GithubAiDailyPipelineClaimError(
      "GITHUB_AI_CLAIM_TRANSACTION_FAILED",
    );
  }

  return data?.[0] ? parseClaim(data[0]) : null;
}

export async function findGithubAiDailyPipelineClaimById(claimId: string) {
  const normalizedClaimId = requireUuid(claimId);
  return queryClaim(
    createSupabaseAdminClient(),
    requireOwnerId(),
    { id: normalizedClaimId },
  );
}

export async function findGithubAiDailyPipelineClaimBySlot(
  scheduledFor: string,
) {
  const normalizedSlot = requireUtcDailySlot(scheduledFor);
  return queryClaim(
    createSupabaseAdminClient(),
    requireOwnerId(),
    { scheduled_for: normalizedSlot },
  );
}

async function invokeClaimRpc(
  name: keyof ClaimFunctions,
  args: Record<string, unknown>,
) {
  try {
    const client = createSupabaseAdminClient();
    const { data, error } = await client.rpc(
      name,
      args as never,
    );

    if (error || data === null) {
      throw mapRpcError(error);
    }

    return data;
  } catch (error) {
    if (error instanceof GithubAiDailyPipelineClaimError) {
      throw error;
    }

    throw new GithubAiDailyPipelineClaimError(
      "GITHUB_AI_CLAIM_TRANSACTION_FAILED",
    );
  }
}

async function invokeClaimTransitionWithReadback(
  name: keyof ClaimFunctions,
  args: Record<string, unknown>,
  claimId: string,
  fencingGeneration: number,
  isExpectedState: (claim: GithubAiDailyPipelineClaim) => boolean,
) {
  try {
    return parseClaim(await invokeClaimRpc(name, args));
  } catch (error) {
    if (
      !(error instanceof GithubAiDailyPipelineClaimError) ||
      error.code !== "GITHUB_AI_CLAIM_TRANSACTION_FAILED"
    ) {
      throw error;
    }

    const confirmed = await findGithubAiDailyPipelineClaimById(claimId).catch(
      () => null,
    );

    if (confirmed && isExpectedState(confirmed)) {
      return confirmed;
    }

    if (confirmed && confirmed.fencing_generation > fencingGeneration) {
      throw new GithubAiDailyPipelineClaimError(
        "GITHUB_AI_CLAIM_STALE_FENCE",
      );
    }

    throw new GithubAiDailyPipelineClaimRecoveryRequiredError(
      claimId,
      fencingGeneration,
    );
  }
}

export async function acquireGithubAiDailyPipelineClaim(
  input: GithubAiDailyPipelineClaimAcquireInput,
) {
  const fields = new Set(["scheduledFor", "triggeredAt", "startedAt"]);

  if (!isRecord(input) || !hasOnlyKeys(input, fields, fields)) {
    return invalidInput();
  }

  const scheduledFor = requireUtcDailySlot(input.scheduledFor);
  const triggeredAt = requireTimestamp(input.triggeredAt);
  const startedAt = requireTimestamp(input.startedAt);

  if (
    Date.parse(triggeredAt) < Date.parse(scheduledFor) ||
    Date.parse(startedAt) < Date.parse(triggeredAt)
  ) {
    return invalidInput();
  }

  const args: ClaimFunctions["acquire_github_ai_daily_pipeline_claim"]["Args"] = {
    p_owner_id: requireOwnerId(),
    p_scheduled_for: scheduledFor,
    p_triggered_at: triggeredAt,
    p_started_at: startedAt,
  };

  try {
    return parseAcquisition(
      await invokeClaimRpc("acquire_github_ai_daily_pipeline_claim", args),
    );
  } catch (error) {
    if (
      error instanceof GithubAiDailyPipelineClaimError &&
      error.code === "GITHUB_AI_CLAIM_TRANSACTION_FAILED"
    ) {
      const confirmed = await findGithubAiDailyPipelineClaimBySlot(
        scheduledFor,
      ).catch(() => null);

      if (confirmed) {
        const disposition: GithubAiDailyPipelineClaimDisposition =
          confirmed.status === "running"
            ? "already_running"
            : confirmed.status === "recovery_required"
              ? "recovery_required"
              : confirmed.status === "failed"
                ? "already_failed"
                : "already_completed";

        return Object.freeze({ disposition, claim: confirmed });
      }
    }

    throw error;
  }
}

export async function heartbeatGithubAiDailyPipelineClaim(
  input: GithubAiDailyPipelineClaimHeartbeatInput,
) {
  const fields = new Set(["claimId", "fencingGeneration", "observedAt"]);

  if (!isRecord(input) || !hasOnlyKeys(input, fields, fields)) {
    return invalidInput();
  }

  const args: ClaimFunctions["heartbeat_github_ai_daily_pipeline_claim"]["Args"] = {
    p_owner_id: requireOwnerId(),
    p_claim_id: requireUuid(input.claimId),
    p_expected_fencing_generation: requireFence(input.fencingGeneration),
    p_observed_at: requireTimestamp(input.observedAt),
  };

  return parseClaim(
    await invokeClaimRpc("heartbeat_github_ai_daily_pipeline_claim", args),
  );
}

export async function completeGithubAiDailyPipelineClaim(
  input: GithubAiDailyPipelineClaimCompletionInput,
) {
  const allowed = new Set([
    "claimId",
    "fencingGeneration",
    "outcome",
    "finishedAt",
    "failureCode",
    "failureSummary",
  ]);
  const required = new Set([
    "claimId",
    "fencingGeneration",
    "outcome",
    "finishedAt",
  ]);

  if (!isRecord(input) || !hasOnlyKeys(input, allowed, required)) {
    return invalidInput();
  }

  if (input.outcome !== "succeeded" && input.outcome !== "partial") {
    return invalidInput();
  }

  const hasFailureCode = input.failureCode !== undefined;
  const hasFailureSummary = input.failureSummary !== undefined;

  if (
    hasFailureCode !== hasFailureSummary ||
    (input.outcome === "succeeded" && hasFailureCode)
  ) {
    return invalidInput();
  }

  const args: ClaimFunctions["complete_github_ai_daily_pipeline_claim"]["Args"] = {
    p_owner_id: requireOwnerId(),
    p_claim_id: requireUuid(input.claimId),
    p_expected_fencing_generation: requireFence(input.fencingGeneration),
    p_outcome: input.outcome,
    p_finished_at: requireTimestamp(input.finishedAt),
    p_failure_code: hasFailureCode
      ? requireFailureCode(input.failureCode)
      : null,
    p_failure_summary: hasFailureSummary
      ? requireFailureSummary(input.failureSummary)
      : null,
  };

  return invokeClaimTransitionWithReadback(
    "complete_github_ai_daily_pipeline_claim",
    args,
    args.p_claim_id,
    args.p_expected_fencing_generation,
    (claim) =>
      claim.status === args.p_outcome &&
      claim.finished_at === args.p_finished_at &&
      claim.failure_code === args.p_failure_code &&
      claim.failure_summary === args.p_failure_summary,
  );
}

export async function failGithubAiDailyPipelineClaim(
  input: GithubAiDailyPipelineClaimFailureInput,
) {
  const fields = new Set([
    "claimId",
    "fencingGeneration",
    "finishedAt",
    "failureCode",
    "failureSummary",
  ]);

  if (!isRecord(input) || !hasOnlyKeys(input, fields, fields)) {
    return invalidInput();
  }

  const args: ClaimFunctions["fail_github_ai_daily_pipeline_claim"]["Args"] = {
    p_owner_id: requireOwnerId(),
    p_claim_id: requireUuid(input.claimId),
    p_expected_fencing_generation: requireFence(input.fencingGeneration),
    p_finished_at: requireTimestamp(input.finishedAt),
    p_failure_code: requireFailureCode(input.failureCode),
    p_failure_summary: requireFailureSummary(input.failureSummary),
  };

  return invokeClaimTransitionWithReadback(
    "fail_github_ai_daily_pipeline_claim",
    args,
    args.p_claim_id,
    args.p_expected_fencing_generation,
    (claim) =>
      claim.status === "failed" &&
      claim.finished_at === args.p_finished_at &&
      claim.failure_code === args.p_failure_code &&
      claim.failure_summary === args.p_failure_summary,
  );
}

export async function markGithubAiDailyPipelineClaimRecoveryRequired(
  input: GithubAiDailyPipelineClaimRecoveryRequiredInput,
) {
  const fields = new Set([
    "claimId",
    "fencingGeneration",
    "recoveryRequiredAt",
    "failureCode",
    "failureSummary",
  ]);

  if (!isRecord(input) || !hasOnlyKeys(input, fields, fields)) {
    return invalidInput();
  }

  const args: ClaimFunctions["mark_github_ai_daily_pipeline_claim_recovery_required"]["Args"] = {
    p_owner_id: requireOwnerId(),
    p_claim_id: requireUuid(input.claimId),
    p_expected_fencing_generation: requireFence(input.fencingGeneration),
    p_recovery_required_at: requireTimestamp(input.recoveryRequiredAt),
    p_failure_code: requireFailureCode(input.failureCode),
    p_failure_summary: requireFailureSummary(input.failureSummary),
  };

  return invokeClaimTransitionWithReadback(
    "mark_github_ai_daily_pipeline_claim_recovery_required",
    args,
    args.p_claim_id,
    args.p_expected_fencing_generation,
    (claim) =>
      claim.status === "recovery_required" &&
      claim.recovery_required_at === args.p_recovery_required_at &&
      claim.failure_code === args.p_failure_code &&
      claim.failure_summary === args.p_failure_summary,
  );
}

export async function recoverGithubAiDailyPipelineClaimToFailed(
  input: GithubAiDailyPipelineClaimRecoveryInput,
) {
  const fields = new Set([
    "claimId",
    "fencingGeneration",
    "finishedAt",
    "failureSummary",
  ]);

  if (!isRecord(input) || !hasOnlyKeys(input, fields, fields)) {
    return invalidInput();
  }

  const args: ClaimFunctions["recover_github_ai_daily_pipeline_claim_to_failed"]["Args"] = {
    p_owner_id: requireOwnerId(),
    p_claim_id: requireUuid(input.claimId),
    p_expected_fencing_generation: requireFence(input.fencingGeneration),
    p_finished_at: requireTimestamp(input.finishedAt),
    p_failure_summary: requireFailureSummary(input.failureSummary),
  };

  return invokeClaimTransitionWithReadback(
    "recover_github_ai_daily_pipeline_claim_to_failed",
    args,
    args.p_claim_id,
    args.p_expected_fencing_generation,
    (claim) =>
      (claim.status === "succeeded" ||
        claim.status === "partial" ||
        claim.status === "failed") &&
      claim.finished_at !== null,
  );
}

export async function reclaimGithubAiDailyPipelineClaim(
  input: GithubAiDailyPipelineClaimReclaimInput,
) {
  const fields = new Set([
    "claimId",
    "fencingGeneration",
    "triggeredAt",
    "startedAt",
  ]);

  if (!isRecord(input) || !hasOnlyKeys(input, fields, fields)) {
    return invalidInput();
  }

  const triggeredAt = requireTimestamp(input.triggeredAt);
  const startedAt = requireTimestamp(input.startedAt);

  if (Date.parse(startedAt) < Date.parse(triggeredAt)) {
    return invalidInput();
  }

  const args: ClaimFunctions["reclaim_github_ai_daily_pipeline_claim"]["Args"] = {
    p_owner_id: requireOwnerId(),
    p_claim_id: requireUuid(input.claimId),
    p_expected_fencing_generation: requireFence(input.fencingGeneration),
    p_triggered_at: triggeredAt,
    p_started_at: startedAt,
  };

  return invokeClaimTransitionWithReadback(
    "reclaim_github_ai_daily_pipeline_claim",
    args,
    args.p_claim_id,
    args.p_expected_fencing_generation,
    (claim) =>
      claim.status === "running" &&
      claim.fencing_generation === args.p_expected_fencing_generation + 1 &&
      claim.triggered_at === args.p_triggered_at &&
      claim.started_at === args.p_started_at &&
      claim.recovery_required_at === null &&
      claim.failure_code === null &&
      claim.failure_summary === null,
  );
}
