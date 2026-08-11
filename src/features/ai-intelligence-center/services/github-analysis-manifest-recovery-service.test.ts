import { describe, expect, it, vi } from "vitest";

import {
  GithubAiAnalysisManifestRecoveryError,
  GithubAiAnalysisManifestRecoveryService,
} from "@/features/ai-intelligence-center/services/github-analysis-manifest-recovery-service";
import type { GithubAiAnalysisManifestRow } from "@/lib/supabase/database.types";

vi.mock("server-only", () => ({}));

const manifestId = "dddddddd-dddd-4ddd-8ddd-ddddddddddd1";
const ownerId = "11111111-1111-4111-8111-111111111111";
const finishedAt = "2026-08-11T00:10:00.000Z";

function manifest(
  lifecycleStatus: "running" | "failed" | "shadow_complete" | "published",
): GithubAiAnalysisManifestRow {
  const terminal = lifecycleStatus !== "running";
  const artifact = lifecycleStatus === "shadow_complete" || lifecycleStatus === "published";
  const published = lifecycleStatus === "published";
  const failed = lifecycleStatus === "failed";

  return {
    id: manifestId,
    owner_id: ownerId,
    source_ingestion_run_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
    snapshot_id: artifact ? "cccccccc-cccc-4ccc-8ccc-ccccccccccc1" : null,
    mode: published ? "publish" : "shadow",
    lifecycle_status: lifecycleStatus,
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
    input_digest: artifact ? "a".repeat(64) : null,
    snapshot_digest: artifact ? "b".repeat(64) : null,
    analysis_at: "2026-08-11T00:00:00.000Z",
    analysis_date: "2026-08-11",
    coverage_status: artifact ? "complete" : null,
    publication_status: artifact ? "eligible" : null,
    manifest_payload: artifact ? { manifestVersion: "v1" } : null,
    started_at: "2026-08-11T00:00:01.000Z",
    finished_at: terminal ? finishedAt : null,
    published_at: published ? "2026-08-11T00:09:00.000Z" : null,
    failure_code: failed ? "GITHUB_AI_MANIFEST_FINALIZATION_RECOVERY" : null,
    failure_summary: failed ? "Recovered safely." : null,
    created_at: "2026-08-11T00:00:01.000Z",
  };
}

function request() {
  return {
    manifestId,
    failureSummary: "Recovery after finalization uncertainty.",
    finishedAt,
  };
}

describe("GitHub AI Analysis Manifest Recovery Service", () => {
  it("recovers running to failed and confirms finished_at", async () => {
    const running = manifest("running");
    const failed = manifest("failed");
    const service = new GithubAiAnalysisManifestRecoveryService({
      findManifest: vi.fn().mockResolvedValueOnce(running),
      recoverManifest: vi.fn().mockResolvedValueOnce(failed),
    });

    await expect(service.recover(request())).resolves.toEqual({
      manifestId,
      status: "failed",
      finishedAt,
      recovered: true,
    });
  });

  it("confirms a committed recovery after an uncertain RPC response", async () => {
    const findManifest = vi
      .fn()
      .mockResolvedValueOnce(manifest("running"))
      .mockResolvedValueOnce(manifest("failed"));
    const service = new GithubAiAnalysisManifestRecoveryService({
      findManifest,
      recoverManifest: vi.fn().mockRejectedValueOnce(
        new Error("response lost Authorization: Bearer secret-token"),
      ),
    });

    await expect(service.recover(request())).resolves.toMatchObject({
      status: "failed",
      recovered: true,
    });
  });

  it("returns recoveryRequired when every attempt remains running", async () => {
    const service = new GithubAiAnalysisManifestRecoveryService({
      findManifest: vi.fn().mockResolvedValue(manifest("running")),
      recoverManifest: vi.fn().mockRejectedValue(new Error("database unavailable")),
    });

    await expect(service.recover(request())).rejects.toMatchObject({
      code: "GITHUB_AI_MANIFEST_RECOVERY_FINALIZATION_FAILED",
      manifestId,
      recoveryRequired: true,
    });
  });

  it("is idempotent for an already failed Manifest", async () => {
    const recoverManifest = vi.fn();
    const service = new GithubAiAnalysisManifestRecoveryService({
      findManifest: vi.fn().mockResolvedValue(manifest("failed")),
      recoverManifest,
    });

    await expect(service.recover(request())).resolves.toMatchObject({
      status: "failed",
      recovered: false,
    });
    expect(recoverManifest).not.toHaveBeenCalled();
  });

  it("never modifies an already Published Manifest", async () => {
    const recoverManifest = vi.fn();
    const service = new GithubAiAnalysisManifestRecoveryService({
      findManifest: vi.fn().mockResolvedValue(manifest("published")),
      recoverManifest,
    });

    await expect(service.recover(request())).resolves.toMatchObject({
      status: "published",
      recovered: false,
    });
    expect(recoverManifest).not.toHaveBeenCalled();
  });

  it("preserves an already completed Shadow Manifest", async () => {
    const recoverManifest = vi.fn();
    const service = new GithubAiAnalysisManifestRecoveryService({
      findManifest: vi.fn().mockResolvedValue(manifest("shadow_complete")),
      recoverManifest,
    });

    await expect(service.recover(request())).resolves.toMatchObject({
      status: "shadow_complete",
      recovered: false,
    });
    expect(recoverManifest).not.toHaveBeenCalled();
  });

  it("rejects an incomplete illegal state without reporting success", async () => {
    const invalid = { ...manifest("failed"), finished_at: null };
    const service = new GithubAiAnalysisManifestRecoveryService({
      findManifest: vi.fn().mockResolvedValue(invalid),
      recoverManifest: vi.fn(),
    });

    await expect(service.recover(request())).rejects.toBeInstanceOf(
      GithubAiAnalysisManifestRecoveryError,
    );
    await expect(service.recover(request())).rejects.toMatchObject({
      code: "GITHUB_AI_MANIFEST_RECOVERY_STATE_INVALID",
      recoveryRequired: true,
    });
  });

  it("returns safe metadata when initial read fails", async () => {
    const service = new GithubAiAnalysisManifestRecoveryService({
      findManifest: vi.fn().mockRejectedValue(
        new Error("SQL SUPABASE_SERVICE_ROLE_KEY=secret-value"),
      ),
      recoverManifest: vi.fn(),
    });

    let thrown: unknown;
    try {
      await service.recover(request());
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toMatchObject({
      code: "GITHUB_AI_MANIFEST_RECOVERY_READ_FAILED",
      manifestId,
      recoveryRequired: true,
    });
    expect(JSON.stringify(thrown)).not.toContain("secret-value");
    expect(String(thrown)).not.toContain("SQL");
  });
});
