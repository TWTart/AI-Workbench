import "server-only";

import type { GithubRateLimitMetadata } from "@/features/ai-intelligence-center/ingestion/github-client";
import { GithubRepositoryFetchError } from "@/features/ai-intelligence-center/ingestion/github-repository-fetch-service";

export type GithubRequestStopReason =
  | "HTTP_ATTEMPT_BUDGET_EXHAUSTED"
  | "RETRY_BUDGET_EXHAUSTED"
  | "WAIT_BUDGET_EXHAUSTED"
  | "WAIT_INTERRUPTED"
  | "PRIMARY_RATE_LIMIT_RESET_UNAVAILABLE"
  | "PRIMARY_RATE_LIMIT_WAIT_BUDGET_EXCEEDED"
  | "SECONDARY_RATE_LIMIT_RETRY_AFTER_UNAVAILABLE"
  | "SECONDARY_RATE_LIMIT_WAIT_BUDGET_EXCEEDED"
  | "NON_RETRYABLE_FAILURE";

export type GithubRequestFailureClassification =
  | "ATTEMPT_BUDGET_EXHAUSTED"
  | "RETRY_EXHAUSTED"
  | "WAIT_BUDGET_EXHAUSTED"
  | "PRIMARY_RATE_LIMIT"
  | "SECONDARY_RATE_LIMIT"
  | "NON_RETRYABLE";

export type GithubRunRequestStatistics = Readonly<{
  requestsCount: number;
  retryCount: number;
  totalWaitMs: number;
  rateLimit: Readonly<GithubRateLimitMetadata> | null;
}>;

export type GithubRunRequestControllerOptions = Readonly<{
  maxAttempts?: number;
  maxRetries?: number;
  baseBackoffMs?: number;
  maxSingleWaitMs?: number;
  maxTotalWaitMs?: number;
}>;

type GithubRunRequestControllerDependencies = Readonly<{
  now?: () => Date;
  sleep?: (milliseconds: number) => Promise<void>;
}>;

type RateLimitedFailure = Readonly<{
  kind: "primary-rate-limit" | "secondary-rate-limit";
  sourceCode: string;
  sourceStatus: number | null;
  rateLimit: GithubRateLimitMetadata | null;
}>;

type RetryableFailure = Readonly<{
  kind: "retryable";
  sourceCode: string;
  sourceStatus: number | null;
}>;

type NonRetryableFailure = Readonly<{
  kind: "non-retryable";
  sourceCode: string | null;
  sourceStatus: number | null;
}>;

type ClassifiedFailure =
  | RateLimitedFailure
  | RetryableFailure
  | NonRetryableFailure;

const defaultOptions = Object.freeze({
  maxAttempts: 30,
  maxRetries: 2,
  baseBackoffMs: 1_000,
  maxSingleWaitMs: 30_000,
  maxTotalWaitMs: 60_000,
});

const controllerErrorMessage = "GitHub request execution was stopped.";
const maxConfiguredAttempts = 10_000;
const maxConfiguredWaitMs = 3_600_000;

export class GithubRunRequestStoppedError extends Error {
  readonly code = "GITHUB_RUN_REQUEST_STOPPED" as const;
  readonly classification: GithubRequestFailureClassification;
  readonly stopReason: GithubRequestStopReason;
  readonly sourceCode: string | null;
  readonly sourceStatus: number | null;
  readonly statistics: GithubRunRequestStatistics;

  constructor(options: {
    classification: GithubRequestFailureClassification;
    stopReason: GithubRequestStopReason;
    sourceCode?: string | null;
    sourceStatus?: number | null;
    statistics: GithubRunRequestStatistics;
  }) {
    super(controllerErrorMessage);
    this.name = "GithubRunRequestStoppedError";
    this.classification = options.classification;
    this.stopReason = options.stopReason;
    this.sourceCode = options.sourceCode ?? null;
    this.sourceStatus = options.sourceStatus ?? null;
    this.statistics = options.statistics;
  }
}

function requireIntegerInRange(
  value: number,
  minimum: number,
  maximum: number,
) {
  if (
    !Number.isSafeInteger(value) ||
    value < minimum ||
    value > maximum
  ) {
    throw new GithubRunRequestStoppedError({
      classification: "NON_RETRYABLE",
      stopReason: "NON_RETRYABLE_FAILURE",
      sourceCode: "GITHUB_RUN_REQUEST_CONTROLLER_CONFIGURATION_ERROR",
      statistics: Object.freeze({
        requestsCount: 0,
        retryCount: 0,
        totalWaitMs: 0,
        rateLimit: null,
      }),
    });
  }

  return value;
}

function normalizeOptions(options: GithubRunRequestControllerOptions) {
  return Object.freeze({
    maxAttempts: requireIntegerInRange(
      options.maxAttempts ?? defaultOptions.maxAttempts,
      1,
      maxConfiguredAttempts,
    ),
    maxRetries: requireIntegerInRange(
      options.maxRetries ?? defaultOptions.maxRetries,
      0,
      maxConfiguredAttempts,
    ),
    baseBackoffMs: requireIntegerInRange(
      options.baseBackoffMs ?? defaultOptions.baseBackoffMs,
      1,
      maxConfiguredWaitMs,
    ),
    maxSingleWaitMs: requireIntegerInRange(
      options.maxSingleWaitMs ?? defaultOptions.maxSingleWaitMs,
      0,
      maxConfiguredWaitMs,
    ),
    maxTotalWaitMs: requireIntegerInRange(
      options.maxTotalWaitMs ?? defaultOptions.maxTotalWaitMs,
      0,
      maxConfiguredWaitMs,
    ),
  });
}

async function defaultSleep(milliseconds: number) {
  await new Promise<void>((resolve) => setTimeout(resolve, milliseconds));
}

function freezeRateLimit(
  rateLimit: GithubRateLimitMetadata,
): Readonly<GithubRateLimitMetadata> {
  return Object.freeze({ ...rateLimit });
}

function shouldReplaceRateLimitSnapshot(
  current: Readonly<GithubRateLimitMetadata> | null,
  candidate: GithubRateLimitMetadata,
) {
  if (current === null) {
    return true;
  }

  if (candidate.remaining === null) {
    return current.remaining === null;
  }

  if (current.remaining === null) {
    return true;
  }

  return candidate.remaining <= current.remaining;
}

function classifyFailure(error: unknown): ClassifiedFailure {
  if (!(error instanceof GithubRepositoryFetchError)) {
    return {
      kind: "non-retryable",
      sourceCode: null,
      sourceStatus: null,
    };
  }

  if (error.code === "GITHUB_REPOSITORY_FETCH_RATE_LIMITED") {
    const isClearlyPrimary =
      error.status !== 429 &&
      error.rateLimit?.remaining === 0 &&
      error.rateLimit.retryAfterSeconds === null;

    return {
      kind: isClearlyPrimary ? "primary-rate-limit" : "secondary-rate-limit",
      sourceCode: error.code,
      sourceStatus: error.status,
      rateLimit: error.rateLimit,
    };
  }

  if (error.retryable) {
    return {
      kind: "retryable",
      sourceCode: error.code,
      sourceStatus: error.status,
    };
  }

  return {
    kind: "non-retryable",
    sourceCode: error.code,
    sourceStatus: error.status,
  };
}

/** One controller instance owns the budgets and statistics for one run. */
export class GithubRunRequestController {
  private readonly options: ReturnType<typeof normalizeOptions>;
  private readonly now: () => Date;
  private readonly sleep: (milliseconds: number) => Promise<void>;
  private requestsCount = 0;
  private retryCount = 0;
  private totalWaitMs = 0;
  private rateLimit: Readonly<GithubRateLimitMetadata> | null = null;
  private pendingPrimaryGate: Readonly<{ resetAt: string | null }> | null =
    null;
  private executionTail: Promise<void> = Promise.resolve();
  private stopped: Readonly<{
    classification: GithubRequestFailureClassification;
    stopReason: GithubRequestStopReason;
    sourceCode: string | null;
    sourceStatus: number | null;
  }> | null = null;

  constructor(
    options: GithubRunRequestControllerOptions = {},
    dependencies: GithubRunRequestControllerDependencies = {},
  ) {
    this.options = normalizeOptions(options);
    this.now = dependencies.now ?? (() => new Date());
    this.sleep = dependencies.sleep ?? defaultSleep;
  }

  getStatistics(): GithubRunRequestStatistics {
    return Object.freeze({
      requestsCount: this.requestsCount,
      retryCount: this.retryCount,
      totalWaitMs: this.totalWaitMs,
      rateLimit: this.rateLimit,
    });
  }

  private observeRateLimit(
    rateLimit: GithubRateLimitMetadata | null,
    enablePrimaryPreflight: boolean,
  ) {
    if (rateLimit === null) {
      return;
    }

    if (shouldReplaceRateLimitSnapshot(this.rateLimit, rateLimit)) {
      this.rateLimit = freezeRateLimit(rateLimit);
    }

    if (enablePrimaryPreflight && rateLimit.remaining === 0) {
      this.pendingPrimaryGate = Object.freeze({
        resetAt: rateLimit.resetAt,
      });
    }
  }

  private throwStopped(): never {
    if (this.stopped === null) {
      throw new Error("GitHub request controller stop state is missing.");
    }

    throw new GithubRunRequestStoppedError({
      ...this.stopped,
      statistics: this.getStatistics(),
    });
  }

  private stop(
    classification: GithubRequestFailureClassification,
    stopReason: GithubRequestStopReason,
    sourceCode: string | null = null,
    sourceStatus: number | null = null,
  ): never {
    this.stopped = Object.freeze({
      classification,
      stopReason,
      sourceCode,
      sourceStatus,
    });
    this.throwStopped();
  }

  private currentTimeMilliseconds() {
    let current: Date;

    try {
      current = this.now();
    } catch {
      return null;
    }

    return current instanceof Date && Number.isFinite(current.getTime())
      ? current.getTime()
      : null;
  }

  private resetDelay(resetAt: string | null) {
    const now = this.currentTimeMilliseconds();
    const reset = resetAt === null ? Number.NaN : Date.parse(resetAt);

    if (now === null || !Number.isFinite(reset)) {
      return null;
    }

    return Math.max(0, reset - now);
  }

  private async wait(
    milliseconds: number,
    classification: GithubRequestFailureClassification,
    budgetStopReason: GithubRequestStopReason,
    sourceCode: string | null,
    sourceStatus: number | null,
  ) {
    if (
      milliseconds > this.options.maxSingleWaitMs ||
      this.totalWaitMs + milliseconds > this.options.maxTotalWaitMs
    ) {
      this.stop(classification, budgetStopReason, sourceCode, sourceStatus);
    }

    if (milliseconds === 0) {
      return;
    }

    try {
      await this.sleep(milliseconds);
    } catch {
      this.stop(
        "WAIT_BUDGET_EXHAUSTED",
        "WAIT_INTERRUPTED",
        sourceCode,
        sourceStatus,
      );
    }

    this.totalWaitMs += milliseconds;
  }

  private async applyPrimaryPreflight() {
    if (this.pendingPrimaryGate === null) {
      return;
    }

    const { resetAt } = this.pendingPrimaryGate;
    this.pendingPrimaryGate = null;
    const delay = this.resetDelay(resetAt);

    if (delay === null) {
      this.stop(
        "PRIMARY_RATE_LIMIT",
        "PRIMARY_RATE_LIMIT_RESET_UNAVAILABLE",
      );
    }

    await this.wait(
      delay,
      "PRIMARY_RATE_LIMIT",
      "PRIMARY_RATE_LIMIT_WAIT_BUDGET_EXCEEDED",
      null,
      null,
    );
  }

  private ensureAttemptAvailable(
    sourceCode: string | null,
    sourceStatus: number | null,
  ) {
    if (this.requestsCount >= this.options.maxAttempts) {
      this.stop(
        "ATTEMPT_BUDGET_EXHAUSTED",
        "HTTP_ATTEMPT_BUDGET_EXHAUSTED",
        sourceCode,
        sourceStatus,
      );
    }
  }

  private ensureRetryAvailable(failure: ClassifiedFailure) {
    if (this.requestsCount >= this.options.maxAttempts) {
      this.stop(
        "ATTEMPT_BUDGET_EXHAUSTED",
        "HTTP_ATTEMPT_BUDGET_EXHAUSTED",
        failure.sourceCode,
        failure.sourceStatus,
      );
    }

    if (this.retryCount >= this.options.maxRetries) {
      const classification =
        failure.kind === "primary-rate-limit"
          ? "PRIMARY_RATE_LIMIT"
          : failure.kind === "secondary-rate-limit"
            ? "SECONDARY_RATE_LIMIT"
            : "RETRY_EXHAUSTED";

      this.stop(
        classification,
        "RETRY_BUDGET_EXHAUSTED",
        failure.sourceCode,
        failure.sourceStatus,
      );
    }
  }

  private genericBackoffDelay() {
    const exponentialDelay =
      this.options.baseBackoffMs * 2 ** this.retryCount;
    return Math.min(exponentialDelay, this.options.maxSingleWaitMs);
  }

  private async waitForRetry(failure: ClassifiedFailure) {
    this.ensureRetryAvailable(failure);

    if (failure.kind === "primary-rate-limit") {
      const delay = this.resetDelay(failure.rateLimit?.resetAt ?? null);

      if (delay === null) {
        this.stop(
          "PRIMARY_RATE_LIMIT",
          "PRIMARY_RATE_LIMIT_RESET_UNAVAILABLE",
          failure.sourceCode,
          failure.sourceStatus,
        );
      }

      await this.wait(
        delay,
        "PRIMARY_RATE_LIMIT",
        "PRIMARY_RATE_LIMIT_WAIT_BUDGET_EXCEEDED",
        failure.sourceCode,
        failure.sourceStatus,
      );
      return;
    }

    if (failure.kind === "secondary-rate-limit") {
      const retryAfterSeconds = failure.rateLimit?.retryAfterSeconds;

      if (retryAfterSeconds === null || retryAfterSeconds === undefined) {
        this.stop(
          "SECONDARY_RATE_LIMIT",
          "SECONDARY_RATE_LIMIT_RETRY_AFTER_UNAVAILABLE",
          failure.sourceCode,
          failure.sourceStatus,
        );
      }

      const delay = retryAfterSeconds * 1_000;

      await this.wait(
        delay,
        "SECONDARY_RATE_LIMIT",
        "SECONDARY_RATE_LIMIT_WAIT_BUDGET_EXCEEDED",
        failure.sourceCode,
        failure.sourceStatus,
      );
      return;
    }

    await this.wait(
      this.genericBackoffDelay(),
      "WAIT_BUDGET_EXHAUSTED",
      "WAIT_BUDGET_EXHAUSTED",
      failure.sourceCode,
      failure.sourceStatus,
    );
  }

  private async executeExclusively<
    T extends { rateLimit: GithubRateLimitMetadata },
  >(
    attempt: () => Promise<T>,
  ): Promise<T> {
    if (this.stopped !== null) {
      this.throwStopped();
    }

    this.ensureAttemptAvailable(null, null);
    await this.applyPrimaryPreflight();
    let isRetry = false;

    while (true) {
      this.ensureAttemptAvailable(null, null);

      if (isRetry) {
        this.retryCount += 1;
      }

      this.requestsCount += 1;

      try {
        const result = await attempt();
        this.observeRateLimit(result.rateLimit, true);
        return result;
      } catch (error) {
        const failure = classifyFailure(error);

        if (error instanceof GithubRepositoryFetchError) {
          this.observeRateLimit(error.rateLimit, false);
        }

        if (failure.kind === "non-retryable") {
          this.stop(
            "NON_RETRYABLE",
            "NON_RETRYABLE_FAILURE",
            failure.sourceCode,
            failure.sourceStatus,
          );
        }

        await this.waitForRetry(failure);
        isRetry = true;
      }
    }
  }

  async execute<T extends { rateLimit: GithubRateLimitMetadata }>(
    attempt: () => Promise<T>,
  ): Promise<T> {
    const previousExecution = this.executionTail;
    let releaseExecution: () => void = () => undefined;
    const currentExecution = new Promise<void>((resolve) => {
      releaseExecution = resolve;
    });

    this.executionTail = previousExecution.then(() => currentExecution);
    await previousExecution;

    try {
      return await this.executeExclusively(attempt);
    } finally {
      releaseExecution();
    }
  }
}
