import { describe, expect, it, vi } from "vitest";

import {
  GithubIngestionRunRecoveryError,
  GithubIngestionRunRecoveryService,
} from "@/features/ai-intelligence-center/ingestion/github-ingestion-run-recovery-service";

vi.mock("server-only", () => ({}));

const runId = "11111111-1111-4111-8111-111111111111";
const finishedAt = "2026-08-12T00:00:02.000Z";

type RunRecord = {
  id: string;
  status: string;
  finished_at: string | null;
};

function runningRun(): RunRecord {
  return { id: runId, status: "running", finished_at: null };
}

function failedRun(): RunRecord {
  return { id: runId, status: "failed", finished_at: finishedAt };
}

function dependencies() {
  return {
    findRun: vi.fn().mockResolvedValue(runningRun()),
    markRunFailed: vi.fn().mockResolvedValue(failedRun()),
  };
}

function recoveryRequest(failureSummary = "Finalization recovery required.") {
  return { runId, failureSummary, finishedAt };
}

async function expectRecoveryError(
  promise: Promise<unknown>,
  code: GithubIngestionRunRecoveryError["code"],
) {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(GithubIngestionRunRecoveryError);
    expect(error).toMatchObject({ code });
    return error as GithubIngestionRunRecoveryError;
  }

  throw new Error("Expected a GithubIngestionRunRecoveryError.");
}

describe("GithubIngestionRunRecoveryService", () => {
  it("converts a running run to failed and confirms its finished_at", async () => {
    const recovery = dependencies();
    const token = "github_pat_recovery_secret";
    recovery.findRun
      .mockResolvedValueOnce(runningRun())
      .mockResolvedValueOnce(failedRun());
    const service = new GithubIngestionRunRecoveryService(recovery);

    const result = await service.recover(
      recoveryRequest(`Authorization: Bearer ${token}`),
    );

    expect(recovery.markRunFailed).toHaveBeenCalledWith(runId, {
      finished_at: finishedAt,
      failure_code: "GITHUB_INGESTION_FINALIZATION_RECOVERY",
      failure_summary: "Authorization: [REDACTED]",
    });
    expect(recovery.findRun).toHaveBeenCalledTimes(2);
    expect(result).toEqual({
      runId,
      status: "failed",
      finishedAt,
      recovered: true,
    });
    expect(JSON.stringify(recovery.markRunFailed.mock.calls[0][1])).not.toContain(
      token,
    );
  });

  it("is idempotent when recovery is repeated for the same run", async () => {
    const recovery = dependencies();
    let state = runningRun();
    recovery.findRun.mockImplementation(() => Promise.resolve({ ...state }));
    recovery.markRunFailed.mockImplementation((_runId, input) => {
      state = { id: runId, status: "failed", finished_at: input.finished_at };
      return Promise.resolve({ ...state });
    });
    const service = new GithubIngestionRunRecoveryService(recovery);

    const first = await service.recover(recoveryRequest());
    const second = await service.recover(recoveryRequest());

    expect(first.recovered).toBe(true);
    expect(second).toEqual({
      runId,
      status: "failed",
      finishedAt,
      recovered: false,
    });
    expect(recovery.markRunFailed).toHaveBeenCalledOnce();
  });

  it("does not change an already succeeded run", async () => {
    const recovery = dependencies();
    recovery.findRun.mockResolvedValue({
      id: runId,
      status: "succeeded",
      finished_at: finishedAt,
    });
    const service = new GithubIngestionRunRecoveryService(recovery);

    const result = await service.recover(recoveryRequest());

    expect(result).toEqual({
      runId,
      status: "succeeded",
      finishedAt,
      recovered: false,
    });
    expect(recovery.markRunFailed).not.toHaveBeenCalled();
  });

  it("does not rewrite an already failed run", async () => {
    const recovery = dependencies();
    recovery.findRun.mockResolvedValue(failedRun());
    const service = new GithubIngestionRunRecoveryService(recovery);

    const result = await service.recover(recoveryRequest());

    expect(result).toEqual({
      runId,
      status: "failed",
      finishedAt,
      recovered: false,
    });
    expect(recovery.markRunFailed).not.toHaveBeenCalled();
  });

  it("confirms an ambiguous recovery write through readback", async () => {
    const recovery = dependencies();
    let state = runningRun();
    recovery.findRun.mockImplementation(() => Promise.resolve({ ...state }));
    recovery.markRunFailed.mockImplementation((_runId, input) => {
      state = { id: runId, status: "failed", finished_at: input.finished_at };
      return Promise.reject(new Error("recovery response was lost"));
    });
    const service = new GithubIngestionRunRecoveryService(recovery);

    const result = await service.recover(recoveryRequest());

    expect(result).toMatchObject({
      runId,
      status: "failed",
      finishedAt,
      recovered: true,
    });
    expect(recovery.findRun).toHaveBeenCalledTimes(2);
  });

  it("returns a safe recovery-required error when final state cannot be read", async () => {
    const recovery = dependencies();
    const databaseSecret = "sb_secret_recovery_database_key";
    recovery.findRun
      .mockResolvedValueOnce(runningRun())
      .mockRejectedValueOnce(new Error(`Database failed: ${databaseSecret}`));
    recovery.markRunFailed.mockRejectedValue(
      new Error(`Database failed: ${databaseSecret}`),
    );
    const service = new GithubIngestionRunRecoveryService(recovery);

    const error = await expectRecoveryError(
      service.recover(recoveryRequest()),
      "GITHUB_INGESTION_RECOVERY_READ_FAILED",
    );

    expect(error).toMatchObject({ runId, recoveryRequired: true });
    expect(error.message).not.toContain(databaseSecret);
    expect(JSON.stringify(error)).not.toContain(databaseSecret);
  });

  it("does not report recovery when readback remains running", async () => {
    const recovery = dependencies();
    recovery.findRun.mockResolvedValue(runningRun());
    recovery.markRunFailed.mockRejectedValue(
      new Error("recovery transition failed"),
    );
    const service = new GithubIngestionRunRecoveryService(recovery);

    const error = await expectRecoveryError(
      service.recover(recoveryRequest()),
      "GITHUB_INGESTION_RECOVERY_FINALIZATION_FAILED",
    );

    expect(error).toMatchObject({ runId, recoveryRequired: true });
    expect(recovery.findRun).toHaveBeenCalledTimes(2);
  });
});
