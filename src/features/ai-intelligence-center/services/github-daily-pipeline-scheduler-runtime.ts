import "server-only";

import {
  acquireGithubAiDailyPipelineClaim,
  completeGithubAiDailyPipelineClaim,
  failGithubAiDailyPipelineClaim,
  findGithubAiDailyPipelineClaimById,
  GithubAiDailyPipelineClaimError,
  GithubAiDailyPipelineClaimRecoveryRequiredError,
  heartbeatGithubAiDailyPipelineClaim,
  markGithubAiDailyPipelineClaimRecoveryRequired,
  reclaimGithubAiDailyPipelineClaim,
  recoverGithubAiDailyPipelineClaimToFailed,
  type GithubAiDailyPipelineClaim,
  type GithubAiDailyPipelineClaimAcquisition,
} from "@/features/ai-intelligence-center/repositories/github-daily-pipeline-claim-repository";
import { sanitizeFailureText } from "@/features/ai-intelligence-center/security/credential-sanitizer";
import { getOwnerUserId } from "@/lib/auth/config";

export const GITHUB_AI_SCHEDULER_RUNTIME_V1_VERSION =
  "github-ai-scheduler-runtime-v1" as const;

export type GithubAiSchedulerRuntimeState =
  | "created"
  | "claimed"
  | "running"
  | "completed"
  | "failed"
  | "recovery_required";

export type GithubAiSchedulerExecutionCreateInput = Readonly<{
  scheduledFor: string;
  triggeredAt: string;
  startedAt: string;
}>;

type GithubAiSchedulerExecutionBase = Readonly<{
  runtimeVersion: typeof GITHUB_AI_SCHEDULER_RUNTIME_V1_VERSION;
  scheduledFor: string;
  triggeredAt: string;
  startedAt: string;
  lifecycle: readonly GithubAiSchedulerRuntimeState[];
}>;

export type GithubAiSchedulerCreatedExecutionContext =
  GithubAiSchedulerExecutionBase &
    Readonly<{
      state: "created";
    }>;

export type GithubAiSchedulerClaimedExecutionContext =
  GithubAiSchedulerExecutionBase &
    Readonly<{
      state: "claimed";
      executionId: string;
      claimId: string;
      fencingGeneration: number;
      attempt: number;
      lastObservedAt: string;
    }>;

export type GithubAiSchedulerRunningExecutionContext = Omit<
  GithubAiSchedulerClaimedExecutionContext,
  "state"
> &
  Readonly<{
    state: "running";
  }>;

export type GithubAiSchedulerCompletedExecutionContext = Omit<
  GithubAiSchedulerRunningExecutionContext,
  "state"
> &
  Readonly<{
    state: "completed";
    outcome: "succeeded" | "partial";
    finishedAt: string;
  }>;

export type GithubAiSchedulerFailedExecutionContext = Omit<
  GithubAiSchedulerRunningExecutionContext,
  "state"
> &
  Readonly<{
    state: "failed";
    finishedAt: string;
  }>;

export type GithubAiSchedulerRecoveryRequiredExecutionContext = Omit<
  GithubAiSchedulerRunningExecutionContext,
  "state"
> &
  Readonly<{
    state: "recovery_required";
    recoveryRequiredAt: string;
  }>;

export type GithubAiSchedulerExecutionContext =
  | GithubAiSchedulerCreatedExecutionContext
  | GithubAiSchedulerClaimedExecutionContext
  | GithubAiSchedulerRunningExecutionContext
  | GithubAiSchedulerCompletedExecutionContext
  | GithubAiSchedulerFailedExecutionContext
  | GithubAiSchedulerRecoveryRequiredExecutionContext;

export type GithubAiSchedulerExistingExecution = Readonly<{
  executionId: string;
  claimId: string;
  scheduledFor: string;
  state: "running" | "completed" | "failed" | "recovery_required";
  outcome: "succeeded" | "partial" | null;
  fencingGeneration: number;
  attempt: number;
}>;

export type GithubAiSchedulerClaimResult =
  | Readonly<{
      acquired: true;
      disposition: "acquired";
      context: GithubAiSchedulerClaimedExecutionContext;
      existing: null;
    }>
  | Readonly<{
      acquired: false;
      disposition: Exclude<
        GithubAiDailyPipelineClaimAcquisition["disposition"],
        "acquired"
      >;
      context: null;
      existing: GithubAiSchedulerExistingExecution;
    }>;

export type GithubAiSchedulerRuntimeErrorCode =
  | "GITHUB_AI_SCHEDULER_INVALID_INPUT"
  | "GITHUB_AI_SCHEDULER_OWNER_MISMATCH"
  | "GITHUB_AI_SCHEDULER_EXECUTION_IDENTITY_MISMATCH"
  | "GITHUB_AI_SCHEDULER_INVALID_STATE"
  | "GITHUB_AI_SCHEDULER_STALE_FENCE"
  | "GITHUB_AI_SCHEDULER_STALE_ATTEMPT"
  | "GITHUB_AI_SCHEDULER_ATTEMPT_LIMIT_REACHED"
  | "GITHUB_AI_SCHEDULER_CLAIM_ACQUISITION_FAILED"
  | "GITHUB_AI_SCHEDULER_CLAIM_TRANSITION_FAILED"
  | "GITHUB_AI_SCHEDULER_RECOVERY_REQUIRED";

const runtimeErrorMessages: Record<GithubAiSchedulerRuntimeErrorCode, string> = {
  GITHUB_AI_SCHEDULER_INVALID_INPUT:
    "GitHub AI Scheduler Runtime input is invalid.",
  GITHUB_AI_SCHEDULER_OWNER_MISMATCH:
    "GitHub AI Scheduler execution is outside the current Owner scope.",
  GITHUB_AI_SCHEDULER_EXECUTION_IDENTITY_MISMATCH:
    "GitHub AI Scheduler execution identity is invalid.",
  GITHUB_AI_SCHEDULER_INVALID_STATE:
    "GitHub AI Scheduler lifecycle transition is not allowed.",
  GITHUB_AI_SCHEDULER_STALE_FENCE:
    "GitHub AI Scheduler fencing generation is stale.",
  GITHUB_AI_SCHEDULER_STALE_ATTEMPT:
    "GitHub AI Scheduler execution attempt is stale.",
  GITHUB_AI_SCHEDULER_ATTEMPT_LIMIT_REACHED:
    "GitHub AI Scheduler execution attempt limit was reached.",
  GITHUB_AI_SCHEDULER_CLAIM_ACQUISITION_FAILED:
    "GitHub AI Scheduler could not acquire the daily Claim.",
  GITHUB_AI_SCHEDULER_CLAIM_TRANSITION_FAILED:
    "GitHub AI Scheduler could not confirm the Claim transition.",
  GITHUB_AI_SCHEDULER_RECOVERY_REQUIRED:
    "GitHub AI Scheduler execution requires explicit recovery.",
};

export class GithubAiSchedulerRuntimeError extends Error {
  readonly code: GithubAiSchedulerRuntimeErrorCode;
  readonly executionId: string | null;
  readonly claimId: string | null;
  readonly fencingGeneration: number | null;
  readonly attempt: number | null;
  readonly recoveryRequired: boolean;

  constructor(
    code: GithubAiSchedulerRuntimeErrorCode,
    context?: Readonly<{
      executionId: string;
      claimId: string;
      fencingGeneration: number;
      attempt: number;
    }>,
  ) {
    super(runtimeErrorMessages[code]);
    this.name = "GithubAiSchedulerRuntimeError";
    this.code = code;
    this.executionId = context?.executionId ?? null;
    this.claimId = context?.claimId ?? null;
    this.fencingGeneration = context?.fencingGeneration ?? null;
    this.attempt = context?.attempt ?? null;
    this.recoveryRequired = code === "GITHUB_AI_SCHEDULER_RECOVERY_REQUIRED";
  }

  toJSON() {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      executionId: this.executionId,
      claimId: this.claimId,
      fencingGeneration: this.fencingGeneration,
      attempt: this.attempt,
      recoveryRequired: this.recoveryRequired,
    };
  }
}

type SchedulerRuntimeDependencies = Readonly<{
  resolveOwnerId(): string;
  acquireClaim(
    input: GithubAiSchedulerExecutionCreateInput,
  ): Promise<GithubAiDailyPipelineClaimAcquisition>;
  findClaim(claimId: string): Promise<GithubAiDailyPipelineClaim | null>;
  heartbeatClaim(
    input: Parameters<typeof heartbeatGithubAiDailyPipelineClaim>[0],
  ): Promise<GithubAiDailyPipelineClaim>;
  completeClaim(
    input: Parameters<typeof completeGithubAiDailyPipelineClaim>[0],
  ): Promise<GithubAiDailyPipelineClaim>;
  failClaim(
    input: Parameters<typeof failGithubAiDailyPipelineClaim>[0],
  ): Promise<GithubAiDailyPipelineClaim>;
  markRecoveryRequired(
    input: Parameters<
      typeof markGithubAiDailyPipelineClaimRecoveryRequired
    >[0],
  ): Promise<GithubAiDailyPipelineClaim>;
  recoverClaim(
    input: Parameters<typeof recoverGithubAiDailyPipelineClaimToFailed>[0],
  ): Promise<GithubAiDailyPipelineClaim>;
  reclaimClaim(
    input: Parameters<typeof reclaimGithubAiDailyPipelineClaim>[0],
  ): Promise<GithubAiDailyPipelineClaim>;
}>;

const defaultDependencies: SchedulerRuntimeDependencies = {
  resolveOwnerId: getOwnerUserId,
  acquireClaim: acquireGithubAiDailyPipelineClaim,
  findClaim: findGithubAiDailyPipelineClaimById,
  heartbeatClaim: heartbeatGithubAiDailyPipelineClaim,
  completeClaim: completeGithubAiDailyPipelineClaim,
  failClaim: failGithubAiDailyPipelineClaim,
  markRecoveryRequired: markGithubAiDailyPipelineClaimRecoveryRequired,
  recoverClaim: recoverGithubAiDailyPipelineClaimToFailed,
  reclaimClaim: reclaimGithubAiDailyPipelineClaim,
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const failureCodePattern = /^[A-Z0-9_]{1,100}$/;
const createFields = new Set(["scheduledFor", "triggeredAt", "startedAt"]);

function invalidInput(): never {
  throw new GithubAiSchedulerRuntimeError("GITHUB_AI_SCHEDULER_INVALID_INPUT");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasExactFields(value: Record<string, unknown>, fields: Set<string>) {
  const keys = Object.keys(value);
  return keys.length === fields.size && keys.every((key) => fields.has(key));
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

function normalizeCreateInput(input: GithubAiSchedulerExecutionCreateInput) {
  if (!isRecord(input) || !hasExactFields(input, createFields)) {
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

  return Object.freeze({ scheduledFor, triggeredAt, startedAt });
}

function requirePositiveInteger(value: unknown) {
  if (!Number.isSafeInteger(value) || (value as number) < 1) {
    return invalidInput();
  }

  return value as number;
}

function requireLifecycle(
  value: unknown,
  state: GithubAiSchedulerRuntimeState,
) {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.at(-1) !== state ||
    value.some(
      (item) =>
        item !== "created" &&
        item !== "claimed" &&
        item !== "running" &&
        item !== "completed" &&
        item !== "failed" &&
        item !== "recovery_required",
    )
  ) {
    return invalidInput();
  }

  return Object.freeze([...value]) as readonly GithubAiSchedulerRuntimeState[];
}

function appendLifecycle(
  lifecycle: readonly GithubAiSchedulerRuntimeState[],
  state: GithubAiSchedulerRuntimeState,
) {
  return Object.freeze([...lifecycle, state]) as readonly GithubAiSchedulerRuntimeState[];
}

function requireClaimContext<T extends Exclude<GithubAiSchedulerExecutionContext, GithubAiSchedulerCreatedExecutionContext>>(
  context: T,
  state: T["state"],
) {
  if (
    !isRecord(context) ||
    context.runtimeVersion !== GITHUB_AI_SCHEDULER_RUNTIME_V1_VERSION ||
    context.state !== state ||
    requireUuid(context.executionId) !== requireUuid(context.claimId)
  ) {
    return invalidInput();
  }

  requireUtcDailySlot(context.scheduledFor);
  requireTimestamp(context.triggeredAt);
  requireTimestamp(context.startedAt);
  requireTimestamp(context.lastObservedAt);
  requirePositiveInteger(context.fencingGeneration);
  requirePositiveInteger(context.attempt);
  requireLifecycle(context.lifecycle, state);
  return context;
}

function contextIdentity(context: {
  executionId: string;
  claimId: string;
  fencingGeneration: number;
  attempt: number;
}) {
  return {
    executionId: context.executionId,
    claimId: context.claimId,
    fencingGeneration: context.fencingGeneration,
    attempt: context.attempt,
  };
}

function mapClaimError(
  error: unknown,
  fallback: GithubAiSchedulerRuntimeErrorCode,
  context?: {
    executionId: string;
    claimId: string;
    fencingGeneration: number;
    attempt: number;
  },
) {
  if (error instanceof GithubAiSchedulerRuntimeError) {
    return error;
  }

  if (error instanceof GithubAiDailyPipelineClaimRecoveryRequiredError) {
    return new GithubAiSchedulerRuntimeError(
      "GITHUB_AI_SCHEDULER_RECOVERY_REQUIRED",
      context,
    );
  }

  if (error instanceof GithubAiDailyPipelineClaimError) {
    const code =
      error.code === "GITHUB_AI_CLAIM_OWNER_MISMATCH"
        ? "GITHUB_AI_SCHEDULER_OWNER_MISMATCH"
        : error.code === "GITHUB_AI_CLAIM_STALE_FENCE"
          ? "GITHUB_AI_SCHEDULER_STALE_FENCE"
          : error.code === "GITHUB_AI_CLAIM_ATTEMPT_LIMIT_REACHED"
            ? "GITHUB_AI_SCHEDULER_ATTEMPT_LIMIT_REACHED"
            : error.code === "GITHUB_AI_CLAIM_RECOVERY_REQUIRED"
              ? "GITHUB_AI_SCHEDULER_RECOVERY_REQUIRED"
              : error.code === "GITHUB_AI_CLAIM_INVALID_INPUT"
                ? "GITHUB_AI_SCHEDULER_INVALID_INPUT"
                : fallback;
    return new GithubAiSchedulerRuntimeError(code, context);
  }

  return new GithubAiSchedulerRuntimeError(fallback, context);
}

function runtimeStateForClaim(claim: GithubAiDailyPipelineClaim) {
  if (claim.status === "running") {
    return "running" as const;
  }

  if (claim.status === "succeeded" || claim.status === "partial") {
    return "completed" as const;
  }

  return claim.status;
}

function existingExecution(
  claim: GithubAiDailyPipelineClaim,
): GithubAiSchedulerExistingExecution {
  return Object.freeze({
    executionId: claim.id,
    claimId: claim.id,
    scheduledFor: claim.scheduled_for,
    state: runtimeStateForClaim(claim),
    outcome:
      claim.status === "succeeded" || claim.status === "partial"
        ? claim.status
        : null,
    fencingGeneration: claim.fencing_generation,
    attempt: claim.attempt_count,
  });
}

function claimedContext(
  claim: GithubAiDailyPipelineClaim,
  lifecycle: readonly GithubAiSchedulerRuntimeState[],
): GithubAiSchedulerClaimedExecutionContext {
  return Object.freeze({
    runtimeVersion: GITHUB_AI_SCHEDULER_RUNTIME_V1_VERSION,
    executionId: claim.id,
    claimId: claim.id,
    scheduledFor: claim.scheduled_for,
    triggeredAt: claim.triggered_at,
    startedAt: claim.started_at,
    state: "claimed",
    fencingGeneration: claim.fencing_generation,
    attempt: claim.attempt_count,
    lastObservedAt: claim.updated_at,
    lifecycle: appendLifecycle(lifecycle, "claimed"),
  });
}

function runningContext(
  context: GithubAiSchedulerClaimedExecutionContext,
  claim: GithubAiDailyPipelineClaim,
): GithubAiSchedulerRunningExecutionContext {
  return Object.freeze({
    ...context,
    state: "running",
    lastObservedAt: claim.updated_at,
    lifecycle: appendLifecycle(context.lifecycle, "running"),
  });
}

export class GithubAiDailyPipelineSchedulerRuntime {
  private readonly dependencies: SchedulerRuntimeDependencies;

  constructor(dependencies: Partial<SchedulerRuntimeDependencies> = {}) {
    this.dependencies = { ...defaultDependencies, ...dependencies };
  }

  createExecutionContext(
    input: GithubAiSchedulerExecutionCreateInput,
  ): GithubAiSchedulerCreatedExecutionContext {
    const normalized = normalizeCreateInput(input);
    return Object.freeze({
      runtimeVersion: GITHUB_AI_SCHEDULER_RUNTIME_V1_VERSION,
      ...normalized,
      state: "created",
      lifecycle: Object.freeze(["created"] as const),
    });
  }

  private requireOwnerId() {
    try {
      return requireUuid(this.dependencies.resolveOwnerId());
    } catch {
      throw new GithubAiSchedulerRuntimeError(
        "GITHUB_AI_SCHEDULER_OWNER_MISMATCH",
      );
    }
  }

  private validateClaimOwner(
    claim: GithubAiDailyPipelineClaim,
    ownerId: string,
  ) {
    if (claim.owner_id.toLowerCase() !== ownerId) {
      throw new GithubAiSchedulerRuntimeError(
        "GITHUB_AI_SCHEDULER_OWNER_MISMATCH",
      );
    }
  }

  async claimExecution(
    context: GithubAiSchedulerCreatedExecutionContext,
  ): Promise<GithubAiSchedulerClaimResult> {
    if (
      !isRecord(context) ||
      context.runtimeVersion !== GITHUB_AI_SCHEDULER_RUNTIME_V1_VERSION ||
      context.state !== "created" ||
      requireLifecycle(context.lifecycle, "created").length !== 1
    ) {
      return invalidInput();
    }

    const normalized = normalizeCreateInput({
      scheduledFor: context.scheduledFor,
      triggeredAt: context.triggeredAt,
      startedAt: context.startedAt,
    });
    const ownerId = this.requireOwnerId();
    let acquisition: GithubAiDailyPipelineClaimAcquisition;

    try {
      acquisition = await this.dependencies.acquireClaim(normalized);
    } catch (error) {
      throw mapClaimError(
        error,
        "GITHUB_AI_SCHEDULER_CLAIM_ACQUISITION_FAILED",
      );
    }

    this.validateClaimOwner(acquisition.claim, ownerId);

    if (acquisition.claim.scheduled_for !== normalized.scheduledFor) {
      throw new GithubAiSchedulerRuntimeError(
        "GITHUB_AI_SCHEDULER_EXECUTION_IDENTITY_MISMATCH",
      );
    }

    if (acquisition.disposition === "acquired") {
      if (acquisition.claim.status !== "running") {
        throw new GithubAiSchedulerRuntimeError(
          "GITHUB_AI_SCHEDULER_CLAIM_ACQUISITION_FAILED",
        );
      }

      return Object.freeze({
        acquired: true,
        disposition: "acquired",
        context: claimedContext(acquisition.claim, context.lifecycle),
        existing: null,
      });
    }

    const expectedDisposition =
      acquisition.claim.status === "running"
        ? "already_running"
        : acquisition.claim.status === "recovery_required"
          ? "recovery_required"
          : acquisition.claim.status === "failed"
            ? "already_failed"
            : "already_completed";

    if (acquisition.disposition !== expectedDisposition) {
      throw new GithubAiSchedulerRuntimeError(
        "GITHUB_AI_SCHEDULER_CLAIM_ACQUISITION_FAILED",
      );
    }

    return Object.freeze({
      acquired: false,
      disposition: acquisition.disposition,
      context: null,
      existing: existingExecution(acquisition.claim),
    });
  }

  private async authoritativeClaim(
    context:
      | GithubAiSchedulerClaimedExecutionContext
      | GithubAiSchedulerRunningExecutionContext
      | GithubAiSchedulerRecoveryRequiredExecutionContext,
    expectedStatus: "running" | "recovery_required",
  ) {
    const identity = contextIdentity(context);
    let claim: GithubAiDailyPipelineClaim | null;

    try {
      claim = await this.dependencies.findClaim(context.claimId);
    } catch (error) {
      throw mapClaimError(
        error,
        "GITHUB_AI_SCHEDULER_CLAIM_TRANSITION_FAILED",
        identity,
      );
    }

    if (claim === null) {
      throw new GithubAiSchedulerRuntimeError(
        "GITHUB_AI_SCHEDULER_OWNER_MISMATCH",
        identity,
      );
    }

    this.validateClaimOwner(claim, this.requireOwnerId());

    if (
      claim.id !== context.executionId ||
      claim.id !== context.claimId ||
      claim.scheduled_for !== context.scheduledFor
    ) {
      throw new GithubAiSchedulerRuntimeError(
        "GITHUB_AI_SCHEDULER_EXECUTION_IDENTITY_MISMATCH",
        identity,
      );
    }

    if (claim.fencing_generation !== context.fencingGeneration) {
      throw new GithubAiSchedulerRuntimeError(
        "GITHUB_AI_SCHEDULER_STALE_FENCE",
        identity,
      );
    }

    if (claim.attempt_count !== context.attempt) {
      throw new GithubAiSchedulerRuntimeError(
        "GITHUB_AI_SCHEDULER_STALE_ATTEMPT",
        identity,
      );
    }

    if (claim.status !== expectedStatus) {
      throw new GithubAiSchedulerRuntimeError(
        "GITHUB_AI_SCHEDULER_INVALID_STATE",
        identity,
      );
    }

    return claim;
  }

  private authoritativeRunning(
    context:
      | GithubAiSchedulerClaimedExecutionContext
      | GithubAiSchedulerRunningExecutionContext,
  ) {
    return this.authoritativeClaim(context, "running");
  }

  async startExecution(
    context: GithubAiSchedulerClaimedExecutionContext,
  ): Promise<GithubAiSchedulerRunningExecutionContext> {
    const normalized = requireClaimContext(context, "claimed");
    const claim = await this.authoritativeRunning(normalized);
    return runningContext(normalized, claim);
  }

  async heartbeatExecution(
    context: GithubAiSchedulerRunningExecutionContext,
    observedAt: string,
  ): Promise<GithubAiSchedulerRunningExecutionContext> {
    const normalized = requireClaimContext(context, "running");
    await this.authoritativeRunning(normalized);
    const timestamp = requireTimestamp(observedAt);
    let claim: GithubAiDailyPipelineClaim;

    try {
      claim = await this.dependencies.heartbeatClaim({
        claimId: normalized.claimId,
        fencingGeneration: normalized.fencingGeneration,
        observedAt: timestamp,
      });
    } catch (error) {
      throw mapClaimError(
        error,
        "GITHUB_AI_SCHEDULER_CLAIM_TRANSITION_FAILED",
        contextIdentity(normalized),
      );
    }

    this.validateClaimOwner(claim, this.requireOwnerId());

    if (
      claim.id !== normalized.claimId ||
      claim.scheduled_for !== normalized.scheduledFor ||
      claim.status !== "running" ||
      claim.fencing_generation !== normalized.fencingGeneration ||
      claim.attempt_count !== normalized.attempt ||
      claim.updated_at !== timestamp
    ) {
      throw new GithubAiSchedulerRuntimeError(
        "GITHUB_AI_SCHEDULER_CLAIM_TRANSITION_FAILED",
        contextIdentity(normalized),
      );
    }

    return Object.freeze({ ...normalized, lastObservedAt: timestamp });
  }

  async completeExecution(
    context: GithubAiSchedulerRunningExecutionContext,
    input: Readonly<{
      outcome: "succeeded" | "partial";
      finishedAt: string;
      failureCode?: string;
      failureSummary?: string;
    }>,
  ): Promise<GithubAiSchedulerCompletedExecutionContext> {
    const normalized = requireClaimContext(context, "running");
    await this.authoritativeRunning(normalized);
    const finishedAt = requireTimestamp(input.finishedAt);
    let claim: GithubAiDailyPipelineClaim;

    try {
      claim = await this.dependencies.completeClaim({
        claimId: normalized.claimId,
        fencingGeneration: normalized.fencingGeneration,
        outcome: input.outcome,
        finishedAt,
        ...(input.failureCode === undefined
          ? {}
          : { failureCode: input.failureCode }),
        ...(input.failureSummary === undefined
          ? {}
          : { failureSummary: input.failureSummary }),
      });
    } catch (error) {
      throw mapClaimError(
        error,
        "GITHUB_AI_SCHEDULER_CLAIM_TRANSITION_FAILED",
        contextIdentity(normalized),
      );
    }

    this.validateClaimOwner(claim, this.requireOwnerId());

    if (
      claim.id !== normalized.claimId ||
      claim.scheduled_for !== normalized.scheduledFor ||
      claim.status !== input.outcome ||
      claim.finished_at !== finishedAt ||
      claim.fencing_generation !== normalized.fencingGeneration ||
      claim.attempt_count !== normalized.attempt
    ) {
      throw new GithubAiSchedulerRuntimeError(
        "GITHUB_AI_SCHEDULER_CLAIM_TRANSITION_FAILED",
        contextIdentity(normalized),
      );
    }

    return Object.freeze({
      ...normalized,
      state: "completed",
      outcome: input.outcome,
      finishedAt,
      lastObservedAt: claim.updated_at,
      lifecycle: appendLifecycle(normalized.lifecycle, "completed"),
    });
  }

  async failExecution(
    context: GithubAiSchedulerRunningExecutionContext,
    input: Readonly<{
      finishedAt: string;
      failureCode: string;
      failureSummary: string;
    }>,
  ): Promise<GithubAiSchedulerFailedExecutionContext> {
    const normalized = requireClaimContext(context, "running");
    await this.authoritativeRunning(normalized);
    const finishedAt = requireTimestamp(input.finishedAt);
    const failureSummary = sanitizeFailureText(input.failureSummary, 500);

    if (
      !failureCodePattern.test(input.failureCode) ||
      failureSummary === null
    ) {
      return invalidInput();
    }

    let claim: GithubAiDailyPipelineClaim;

    try {
      claim = await this.dependencies.failClaim({
        claimId: normalized.claimId,
        fencingGeneration: normalized.fencingGeneration,
        finishedAt,
        failureCode: input.failureCode,
        failureSummary,
      });
    } catch (error) {
      throw mapClaimError(
        error,
        "GITHUB_AI_SCHEDULER_CLAIM_TRANSITION_FAILED",
        contextIdentity(normalized),
      );
    }

    this.validateClaimOwner(claim, this.requireOwnerId());

    if (
      claim.id !== normalized.claimId ||
      claim.scheduled_for !== normalized.scheduledFor ||
      claim.status !== "failed" ||
      claim.finished_at !== finishedAt ||
      claim.fencing_generation !== normalized.fencingGeneration ||
      claim.attempt_count !== normalized.attempt
    ) {
      throw new GithubAiSchedulerRuntimeError(
        "GITHUB_AI_SCHEDULER_CLAIM_TRANSITION_FAILED",
        contextIdentity(normalized),
      );
    }

    return Object.freeze({
      ...normalized,
      state: "failed",
      finishedAt,
      lastObservedAt: claim.updated_at,
      lifecycle: appendLifecycle(normalized.lifecycle, "failed"),
    });
  }

  async markExecutionRecoveryRequired(
    context: GithubAiSchedulerRunningExecutionContext,
    input: Readonly<{
      recoveryRequiredAt: string;
      failureCode: string;
      failureSummary: string;
    }>,
  ): Promise<GithubAiSchedulerRecoveryRequiredExecutionContext> {
    const normalized = requireClaimContext(context, "running");
    await this.authoritativeRunning(normalized);
    const recoveryRequiredAt = requireTimestamp(input.recoveryRequiredAt);
    const failureSummary = sanitizeFailureText(input.failureSummary, 500);

    if (
      !failureCodePattern.test(input.failureCode) ||
      failureSummary === null
    ) {
      return invalidInput();
    }

    let claim: GithubAiDailyPipelineClaim;

    try {
      claim = await this.dependencies.markRecoveryRequired({
        claimId: normalized.claimId,
        fencingGeneration: normalized.fencingGeneration,
        recoveryRequiredAt,
        failureCode: input.failureCode,
        failureSummary,
      });
    } catch (error) {
      throw mapClaimError(
        error,
        "GITHUB_AI_SCHEDULER_RECOVERY_REQUIRED",
        contextIdentity(normalized),
      );
    }

    this.validateClaimOwner(claim, this.requireOwnerId());

    if (
      claim.id !== normalized.claimId ||
      claim.scheduled_for !== normalized.scheduledFor ||
      claim.status !== "recovery_required" ||
      claim.recovery_required_at !== recoveryRequiredAt ||
      claim.fencing_generation !== normalized.fencingGeneration ||
      claim.attempt_count !== normalized.attempt
    ) {
      throw new GithubAiSchedulerRuntimeError(
        "GITHUB_AI_SCHEDULER_RECOVERY_REQUIRED",
        contextIdentity(normalized),
      );
    }

    return Object.freeze({
      ...normalized,
      state: "recovery_required",
      recoveryRequiredAt,
      lastObservedAt: claim.updated_at,
      lifecycle: appendLifecycle(normalized.lifecycle, "recovery_required"),
    });
  }

  async recoverExecutionToFailed(
    context: GithubAiSchedulerRecoveryRequiredExecutionContext,
    input: Readonly<{ finishedAt: string; failureSummary: string }>,
  ): Promise<GithubAiSchedulerFailedExecutionContext> {
    const normalized = requireClaimContext(context, "recovery_required");
    await this.authoritativeClaim(normalized, "recovery_required");
    const finishedAt = requireTimestamp(input.finishedAt);
    const failureSummary = sanitizeFailureText(input.failureSummary, 500);

    if (failureSummary === null) {
      return invalidInput();
    }

    let claim: GithubAiDailyPipelineClaim;

    try {
      claim = await this.dependencies.recoverClaim({
        claimId: normalized.claimId,
        fencingGeneration: normalized.fencingGeneration,
        finishedAt,
        failureSummary,
      });
    } catch (error) {
      throw mapClaimError(
        error,
        "GITHUB_AI_SCHEDULER_RECOVERY_REQUIRED",
        contextIdentity(normalized),
      );
    }

    this.validateClaimOwner(claim, this.requireOwnerId());

    if (
      claim.id !== normalized.claimId ||
      claim.scheduled_for !== normalized.scheduledFor ||
      claim.status !== "failed" ||
      claim.finished_at === null ||
      claim.fencing_generation !== normalized.fencingGeneration ||
      claim.attempt_count !== normalized.attempt
    ) {
      throw new GithubAiSchedulerRuntimeError(
        "GITHUB_AI_SCHEDULER_RECOVERY_REQUIRED",
        contextIdentity(normalized),
      );
    }

    return Object.freeze({
      runtimeVersion: normalized.runtimeVersion,
      executionId: normalized.executionId,
      claimId: normalized.claimId,
      scheduledFor: normalized.scheduledFor,
      triggeredAt: normalized.triggeredAt,
      startedAt: normalized.startedAt,
      state: "failed",
      fencingGeneration: normalized.fencingGeneration,
      attempt: normalized.attempt,
      lastObservedAt: claim.updated_at,
      finishedAt: claim.finished_at,
      lifecycle: appendLifecycle(normalized.lifecycle, "failed"),
    });
  }

  async reclaimExecution(
    context: GithubAiSchedulerRecoveryRequiredExecutionContext,
    input: Readonly<{ triggeredAt: string; startedAt: string }>,
  ): Promise<GithubAiSchedulerClaimedExecutionContext> {
    const normalized = requireClaimContext(context, "recovery_required");
    await this.authoritativeClaim(normalized, "recovery_required");
    const triggeredAt = requireTimestamp(input.triggeredAt);
    const startedAt = requireTimestamp(input.startedAt);

    if (Date.parse(startedAt) < Date.parse(triggeredAt)) {
      return invalidInput();
    }

    let claim: GithubAiDailyPipelineClaim;

    try {
      claim = await this.dependencies.reclaimClaim({
        claimId: normalized.claimId,
        fencingGeneration: normalized.fencingGeneration,
        triggeredAt,
        startedAt,
      });
    } catch (error) {
      throw mapClaimError(
        error,
        "GITHUB_AI_SCHEDULER_RECOVERY_REQUIRED",
        contextIdentity(normalized),
      );
    }

    this.validateClaimOwner(claim, this.requireOwnerId());

    if (
      claim.id !== normalized.claimId ||
      claim.scheduled_for !== normalized.scheduledFor ||
      claim.status !== "running" ||
      claim.fencing_generation !== normalized.fencingGeneration + 1 ||
      claim.attempt_count !== normalized.attempt + 1
    ) {
      throw new GithubAiSchedulerRuntimeError(
        "GITHUB_AI_SCHEDULER_RECOVERY_REQUIRED",
        contextIdentity(normalized),
      );
    }

    return claimedContext(claim, normalized.lifecycle);
  }
}
