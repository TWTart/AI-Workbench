import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  GithubAiDailyPipelineSchedulerRuntime,
  GithubAiSchedulerRuntimeError,
  type GithubAiSchedulerRecoveryRequiredExecutionContext,
  type GithubAiSchedulerRunningExecutionContext,
} from "@/features/ai-intelligence-center/services/github-daily-pipeline-scheduler-runtime";
import type {
  GithubAiDailyPipelineClaim,
  GithubAiDailyPipelineClaimAcquisition,
} from "@/features/ai-intelligence-center/repositories/github-daily-pipeline-claim-repository";

vi.mock("server-only", () => ({}));

const ownerA = "11111111-1111-4111-8111-111111111111";
const ownerB = "22222222-2222-4222-8222-222222222222";
const claimId = "cccccccc-cccc-4ccc-8ccc-000000000001";
const slot = "2026-08-13T00:00:00.000Z";
const triggeredAt = "2026-08-13T00:00:01.000Z";
const startedAt = "2026-08-13T00:00:02.000Z";
const heartbeatAt = "2026-08-13T00:01:00.000Z";
const recoveryAt = "2026-08-13T00:02:00.000Z";
const finishedAt = "2026-08-13T00:10:00.000Z";

function claim(
  overrides: Partial<GithubAiDailyPipelineClaim> = {},
): GithubAiDailyPipelineClaim {
  return {
    id: claimId,
    owner_id: ownerA,
    scheduled_for: slot,
    triggered_at: triggeredAt,
    status: "running",
    fencing_generation: 1,
    attempt_count: 1,
    started_at: startedAt,
    recovery_required_at: null,
    finished_at: null,
    failure_code: null,
    failure_summary: null,
    created_at: startedAt,
    updated_at: startedAt,
    ...overrides,
  };
}

class RuntimeControlPlane {
  current = claim();
  disposition: GithubAiDailyPipelineClaimAcquisition["disposition"] =
    "acquired";
  readonly calls: string[] = [];

  readonly dependencies = {
    resolveOwnerId: () => ownerA,
    acquireClaim: vi.fn(async () => {
      this.calls.push("acquire");
      return { disposition: this.disposition, claim: this.current };
    }),
    findClaim: vi.fn(async () => {
      this.calls.push("read");
      return this.current;
    }),
    heartbeatClaim: vi.fn(async (input: { observedAt: string }) => {
      this.calls.push("heartbeat");
      this.current = claim({ ...this.current, updated_at: input.observedAt });
      return this.current;
    }),
    completeClaim: vi.fn(
      async (input: {
        outcome: "succeeded" | "partial";
        finishedAt: string;
      }) => {
        this.calls.push("complete");
        this.current = claim({
          ...this.current,
          status: input.outcome,
          finished_at: input.finishedAt,
          updated_at: input.finishedAt,
        });
        return this.current;
      },
    ),
    failClaim: vi.fn(
      async (input: {
        finishedAt: string;
        failureCode: string;
        failureSummary: string;
      }) => {
        this.calls.push("fail");
        this.current = claim({
          ...this.current,
          status: "failed",
          finished_at: input.finishedAt,
          failure_code: input.failureCode,
          failure_summary: input.failureSummary,
          updated_at: input.finishedAt,
        });
        return this.current;
      },
    ),
    markRecoveryRequired: vi.fn(
      async (input: {
        recoveryRequiredAt: string;
        failureCode: string;
        failureSummary: string;
      }) => {
        this.calls.push("recovery_required");
        this.current = claim({
          ...this.current,
          status: "recovery_required",
          recovery_required_at: input.recoveryRequiredAt,
          failure_code: input.failureCode,
          failure_summary: input.failureSummary,
          updated_at: input.recoveryRequiredAt,
        });
        return this.current;
      },
    ),
    recoverClaim: vi.fn(
      async (input: { finishedAt: string; failureSummary: string }) => {
        this.calls.push("recover");
        this.current = claim({
          ...this.current,
          status: "failed",
          recovery_required_at: null,
          finished_at: input.finishedAt,
          failure_code: "GITHUB_AI_CLAIM_FINALIZATION_RECOVERY",
          failure_summary: input.failureSummary,
          updated_at: input.finishedAt,
        });
        return this.current;
      },
    ),
    reclaimClaim: vi.fn(
      async (input: { triggeredAt: string; startedAt: string }) => {
        this.calls.push("reclaim");
        this.current = claim({
          ...this.current,
          status: "running",
          triggered_at: input.triggeredAt,
          started_at: input.startedAt,
          fencing_generation: this.current.fencing_generation + 1,
          attempt_count: this.current.attempt_count + 1,
          recovery_required_at: null,
          failure_code: null,
          failure_summary: null,
          updated_at: input.startedAt,
        });
        return this.current;
      },
    ),
  };
}

describe("GitHub AI daily pipeline Scheduler Runtime", () => {
  let controlPlane: RuntimeControlPlane;
  let runtime: GithubAiDailyPipelineSchedulerRuntime;

  beforeEach(() => {
    controlPlane = new RuntimeControlPlane();
    runtime = new GithubAiDailyPipelineSchedulerRuntime(
      controlPlane.dependencies,
    );
  });

  function created() {
    return runtime.createExecutionContext({
      scheduledFor: slot,
      triggeredAt,
      startedAt,
    });
  }

  async function running() {
    const acquired = await runtime.claimExecution(created());

    if (!acquired.acquired) {
      throw new Error("Expected the test Claim to be acquired.");
    }

    return runtime.startExecution(acquired.context);
  }

  it("creates a deterministic immutable execution context without persistence", () => {
    const first = created();
    const second = created();

    expect(first).toEqual(second);
    expect(first).toMatchObject({
      state: "created",
      scheduledFor: slot,
      triggeredAt,
      startedAt,
      lifecycle: ["created"],
    });
    expect(Object.isFrozen(first)).toBe(true);
    expect(controlPlane.calls).toEqual([]);
  });

  it("uses acquire and authoritative readback for created → claimed → running", async () => {
    const acquisition = await runtime.claimExecution(created());

    expect(acquisition.acquired).toBe(true);
    if (!acquisition.acquired) {
      return;
    }

    expect(acquisition.context).toMatchObject({
      state: "claimed",
      executionId: claimId,
      claimId,
      fencingGeneration: 1,
      attempt: 1,
      lifecycle: ["created", "claimed"],
    });

    const active = await runtime.startExecution(acquisition.context);
    expect(active.state).toBe("running");
    expect(active.lifecycle).toEqual(["created", "claimed", "running"]);
    expect(controlPlane.calls).toEqual(["acquire", "read"]);
  });

  it("does not grant execution ownership for duplicate delivery", async () => {
    controlPlane.disposition = "already_running";

    const result = await runtime.claimExecution(created());

    expect(result).toMatchObject({
      acquired: false,
      disposition: "already_running",
      context: null,
      existing: {
        executionId: claimId,
        state: "running",
        fencingGeneration: 1,
        attempt: 1,
      },
    });
  });

  it("coordinates heartbeat and completed lifecycle through the Control Plane", async () => {
    const active = await running();
    const heartbeat = await runtime.heartbeatExecution(active, heartbeatAt);
    const completed = await runtime.completeExecution(heartbeat, {
      outcome: "succeeded",
      finishedAt,
    });

    expect(heartbeat.lastObservedAt).toBe(heartbeatAt);
    expect(completed).toMatchObject({
      state: "completed",
      outcome: "succeeded",
      finishedAt,
    });
    expect(completed.lifecycle).toEqual([
      "created",
      "claimed",
      "running",
      "completed",
    ]);
    expect(controlPlane.calls).toEqual([
      "acquire",
      "read",
      "read",
      "heartbeat",
      "read",
      "complete",
    ]);
  });

  it("coordinates failed and Recovery Required terminal choices", async () => {
    const failedRuntime = new GithubAiDailyPipelineSchedulerRuntime(
      controlPlane.dependencies,
    );
    const failed = await failedRuntime.failExecution(await running(), {
      finishedAt,
      failureCode: "PIPELINE_FAILED",
      failureSummary: "Authorization: Bearer failure-secret",
    });

    expect(failed.state).toBe("failed");
    expect(controlPlane.current.failure_summary).not.toContain(
      "failure-secret",
    );

    controlPlane = new RuntimeControlPlane();
    runtime = new GithubAiDailyPipelineSchedulerRuntime(
      controlPlane.dependencies,
    );
    const recoveryRequired = await runtime.markExecutionRecoveryRequired(
      await running(),
      {
        recoveryRequiredAt: recoveryAt,
        failureCode: "FINALIZATION_UNCERTAIN",
        failureSummary: "SUPABASE_SERVICE_ROLE_KEY=database-secret",
      },
    );

    expect(recoveryRequired.state).toBe("recovery_required");
    expect(controlPlane.current.failure_summary).not.toContain(
      "database-secret",
    );
  });

  it("supports explicit Recovery to failed without automatic recovery", async () => {
    const recoveryRequired = await runtime.markExecutionRecoveryRequired(
      await running(),
      {
        recoveryRequiredAt: recoveryAt,
        failureCode: "FINALIZATION_UNCERTAIN",
        failureSummary: "Finalization could not be confirmed.",
      },
    );
    const recovered = await runtime.recoverExecutionToFailed(
      recoveryRequired,
      {
        finishedAt,
        failureSummary: "Explicit recovery completed.",
      },
    );

    expect(recovered.state).toBe("failed");
    expect(recovered.lifecycle).toEqual([
      "created",
      "claimed",
      "running",
      "recovery_required",
      "failed",
    ]);
  });

  it("reclaims explicitly with a new generation and attempt before restarting", async () => {
    const recoveryRequired = await runtime.markExecutionRecoveryRequired(
      await running(),
      {
        recoveryRequiredAt: recoveryAt,
        failureCode: "FINALIZATION_UNCERTAIN",
        failureSummary: "Finalization could not be confirmed.",
      },
    );
    const reclaimed = await runtime.reclaimExecution(recoveryRequired, {
      triggeredAt: recoveryAt,
      startedAt: recoveryAt,
    });

    expect(reclaimed).toMatchObject({
      state: "claimed",
      fencingGeneration: 2,
      attempt: 2,
    });

    const restarted = await runtime.startExecution(reclaimed);
    expect(restarted.state).toBe("running");
    expect(restarted.lifecycle.slice(-2)).toEqual(["claimed", "running"]);
  });

  it.each([
    {
      name: "execution identity",
      mutate: (context: GithubAiSchedulerRunningExecutionContext) => ({
        ...context,
        executionId: "dddddddd-dddd-4ddd-8ddd-000000000002",
      }),
      code: "GITHUB_AI_SCHEDULER_INVALID_INPUT",
    },
    {
      name: "fencing generation",
      mutate: (context: GithubAiSchedulerRunningExecutionContext) => {
        controlPlane.current = claim({ fencing_generation: 2 });
        return context;
      },
      code: "GITHUB_AI_SCHEDULER_STALE_FENCE",
    },
    {
      name: "attempt",
      mutate: (context: GithubAiSchedulerRunningExecutionContext) => {
        controlPlane.current = claim({ attempt_count: 2 });
        return context;
      },
      code: "GITHUB_AI_SCHEDULER_STALE_ATTEMPT",
    },
    {
      name: "owner",
      mutate: (context: GithubAiSchedulerRunningExecutionContext) => {
        controlPlane.current = claim({ owner_id: ownerB });
        return context;
      },
      code: "GITHUB_AI_SCHEDULER_OWNER_MISMATCH",
    },
  ])("fails closed on stale or invalid $name", async ({ mutate, code }) => {
    const active = await running();
    const candidate = mutate(active);

    const error = await runtime
      .heartbeatExecution(candidate as GithubAiSchedulerRunningExecutionContext, heartbeatAt)
      .catch((caught) => caught);

    expect(error).toBeInstanceOf(GithubAiSchedulerRuntimeError);
    expect(error.code).toBe(code);
    expect(controlPlane.dependencies.heartbeatClaim).not.toHaveBeenCalled();
  });

  it("returns a bounded recovery error without leaking raw dependency failures", async () => {
    const active = await running();
    controlPlane.dependencies.completeClaim.mockRejectedValueOnce(
      new Error(
        "SUPABASE_SERVICE_ROLE_KEY=secret Authorization: Bearer token SQL failed",
      ),
    );

    const error = await runtime
      .completeExecution(active, { outcome: "succeeded", finishedAt })
      .catch((caught) => caught);

    expect(error).toBeInstanceOf(GithubAiSchedulerRuntimeError);
    expect(error).toMatchObject({
      code: "GITHUB_AI_SCHEDULER_CLAIM_TRANSITION_FAILED",
      executionId: claimId,
      claimId,
      fencingGeneration: 1,
      attempt: 1,
      recoveryRequired: false,
    });
    expect(JSON.stringify(error)).not.toContain("secret");
    expect(JSON.stringify(error)).not.toContain("Bearer");
    expect(JSON.stringify(error)).not.toContain("SQL failed");
  });

  it("rejects a cross-owner transition response after an authoritative precheck", async () => {
    const active = await running();
    controlPlane.dependencies.heartbeatClaim.mockResolvedValueOnce(
      claim({ owner_id: ownerB, updated_at: heartbeatAt }),
    );

    await expect(
      runtime.heartbeatExecution(active, heartbeatAt),
    ).rejects.toMatchObject({
      code: "GITHUB_AI_SCHEDULER_OWNER_MISMATCH",
    });
  });

  it("rejects forged Recovery contexts before any reclaim write", async () => {
    const recovery = {
      ...(await runtime.markExecutionRecoveryRequired(await running(), {
        recoveryRequiredAt: recoveryAt,
        failureCode: "FINALIZATION_UNCERTAIN",
        failureSummary: "Finalization could not be confirmed.",
      })),
      attempt: 0,
    } as unknown as GithubAiSchedulerRecoveryRequiredExecutionContext;

    await expect(
      runtime.reclaimExecution(recovery, {
        triggeredAt: recoveryAt,
        startedAt: recoveryAt,
      }),
    ).rejects.toMatchObject({ code: "GITHUB_AI_SCHEDULER_INVALID_INPUT" });
  });
});
