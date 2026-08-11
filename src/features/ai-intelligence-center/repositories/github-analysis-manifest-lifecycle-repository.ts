import "server-only";

import {
  createGithubAiPublicationManifest,
  type GithubAiPublicationManifest,
} from "@/features/ai-intelligence-center/intelligence/manifest/github-ai-publication-manifest";
import type { GithubAiRankingSnapshot } from "@/features/ai-intelligence-center/intelligence/snapshot/github-ai-ranking-snapshot";
import { getGithubAiTaxonomyRegistry } from "@/features/ai-intelligence-center/intelligence/taxonomy/github-ai-taxonomy-registry";
import {
  assertGithubAiManifestPayloadCapacity,
  assertGithubAiSnapshotPayloadCapacity,
} from "@/features/ai-intelligence-center/repositories/github-artifact-capacity";
import { findGithubAiAnalysisManifestById } from "@/features/ai-intelligence-center/repositories/github-analysis-manifest-repository";
import { sanitizeFailureText } from "@/features/ai-intelligence-center/security/credential-sanitizer";
import { getOwnerUserId } from "@/lib/auth/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Database, Json } from "@/lib/supabase/database.types";

type ManifestRow =
  Database["public"]["Tables"]["github_ai_analysis_manifests"]["Row"];
type SnapshotRow =
  Database["public"]["Tables"]["github_ai_ranking_snapshots"]["Row"];
type FinalizeFunction =
  Database["public"]["Functions"]["finalize_github_ai_analysis_manifest"];
type FailFunction =
  Database["public"]["Functions"]["fail_github_ai_analysis_manifest"];
type RecoverFunction =
  Database["public"]["Functions"]["recover_github_ai_analysis_manifest"];
type LastKnownGoodFunction =
  Database["public"]["Functions"]["get_latest_published_github_ai_snapshot"];

export type GithubAiManifestLifecycleErrorCode =
  | "GITHUB_AI_MANIFEST_INVALID_INPUT"
  | "GITHUB_AI_MANIFEST_OWNER_MISMATCH"
  | "GITHUB_AI_MANIFEST_INVALID_TRANSITION"
  | "GITHUB_AI_MANIFEST_DIGEST_CONFLICT"
  | "GITHUB_AI_MANIFEST_SAME_DAY_DIFFERENT_DIGEST"
  | "GITHUB_AI_SNAPSHOT_MANIFEST_MISMATCH"
  | "GITHUB_AI_MANIFEST_TRANSACTION_FAILED";

const lifecycleErrorMessages: Record<
  GithubAiManifestLifecycleErrorCode,
  string
> = {
  GITHUB_AI_MANIFEST_INVALID_INPUT:
    "GitHub AI Manifest lifecycle input is invalid.",
  GITHUB_AI_MANIFEST_OWNER_MISMATCH:
    "GitHub AI Manifest does not belong to the current Owner.",
  GITHUB_AI_MANIFEST_INVALID_TRANSITION:
    "GitHub AI Manifest lifecycle transition is not allowed.",
  GITHUB_AI_MANIFEST_DIGEST_CONFLICT:
    "GitHub AI Snapshot Digest conflicts with persisted data.",
  GITHUB_AI_MANIFEST_SAME_DAY_DIFFERENT_DIGEST:
    "GitHub AI publication conflicts with a different same-day Snapshot.",
  GITHUB_AI_SNAPSHOT_MANIFEST_MISMATCH:
    "GitHub AI Snapshot and Manifest do not match.",
  GITHUB_AI_MANIFEST_TRANSACTION_FAILED:
    "GitHub AI Manifest transaction failed.",
};

export class GithubAiManifestLifecycleError extends Error {
  readonly code: GithubAiManifestLifecycleErrorCode;

  constructor(code: GithubAiManifestLifecycleErrorCode) {
    super(lifecycleErrorMessages[code]);
    this.name = "GithubAiManifestLifecycleError";
    this.code = code;
  }
}

export class GithubAiManifestRecoveryRequiredError extends Error {
  readonly code = "GITHUB_AI_MANIFEST_RECOVERY_REQUIRED" as const;
  readonly manifestId: string;
  readonly recoveryRequired = true as const;

  constructor(manifestId: string) {
    super("GitHub AI Manifest finalization requires explicit recovery.");
    this.name = "GithubAiManifestRecoveryRequiredError";
    this.manifestId = manifestId;
  }
}

export type GithubAiManifestArtifactFinalizationInput = Readonly<{
  manifestId: string;
  snapshot: GithubAiRankingSnapshot;
  publicationManifest: GithubAiPublicationManifest;
  finishedAt: string;
}>;

export type GithubAiManifestPublicationInput =
  GithubAiManifestArtifactFinalizationInput &
    Readonly<{ publishedAt: string }>;

export type GithubAiManifestFailureInput = Readonly<{
  manifestId: string;
  failureCode: string;
  failureSummary: string;
  finishedAt: string;
}>;

export type GithubAiManifestRecoveryPersistenceInput = Readonly<{
  manifestId: string;
  failureSummary: string;
  finishedAt: string;
}>;

export type GithubAiLastKnownGood = Readonly<{
  manifest: ManifestRow;
  snapshot: SnapshotRow;
}>;

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const failureCodePattern = /^[A-Z0-9_]{1,100}$/;
const finalizationMaxAttempts = 2;

type JsonPrimitive = string | number | boolean | null;
type CanonicalJson =
  | JsonPrimitive
  | CanonicalJson[]
  | { [key: string]: CanonicalJson };

function invalidInput(): never {
  throw new GithubAiManifestLifecycleError(
    "GITHUB_AI_MANIFEST_INVALID_INPUT",
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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

function requireOwnerId() {
  try {
    return getOwnerUserId();
  } catch {
    throw new GithubAiManifestLifecycleError(
      "GITHUB_AI_MANIFEST_TRANSACTION_FAILED",
    );
  }
}

function canonicalize(value: unknown): CanonicalJson {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return value;
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return Object.is(value, -0) ? 0 : value;
  }

  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }

  if (isRecord(value)) {
    const result: Record<string, CanonicalJson> = {};

    for (const key of Object.keys(value).sort()) {
      if (value[key] === undefined) {
        return invalidInput();
      }

      result[key] = canonicalize(value[key]);
    }

    return result;
  }

  return invalidInput();
}

function sameJson(left: unknown, right: unknown) {
  return JSON.stringify(canonicalize(left)) === JSON.stringify(canonicalize(right));
}

function toJson(value: unknown): Json {
  try {
    return JSON.parse(JSON.stringify(value)) as Json;
  } catch {
    return invalidInput();
  }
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
  const mappings: ReadonlyArray<
    readonly [string, GithubAiManifestLifecycleErrorCode]
  > = [
    ["GITHUB_AI_OWNER_MISMATCH", "GITHUB_AI_MANIFEST_OWNER_MISMATCH"],
    ["GITHUB_AI_INVALID_TRANSITION", "GITHUB_AI_MANIFEST_INVALID_TRANSITION"],
    ["GITHUB_AI_DIGEST_CONFLICT", "GITHUB_AI_MANIFEST_DIGEST_CONFLICT"],
    [
      "GITHUB_AI_SAME_DAY_DIFFERENT_DIGEST",
      "GITHUB_AI_MANIFEST_SAME_DAY_DIFFERENT_DIGEST",
    ],
    [
      "GITHUB_AI_SNAPSHOT_MANIFEST_MISMATCH",
      "GITHUB_AI_SNAPSHOT_MANIFEST_MISMATCH",
    ],
    ["GITHUB_AI_INVALID_INPUT", "GITHUB_AI_MANIFEST_INVALID_INPUT"],
  ];

  for (const [databaseCode, applicationCode] of mappings) {
    if (message.includes(databaseCode)) {
      return new GithubAiManifestLifecycleError(applicationCode);
    }
  }

  return new GithubAiManifestLifecycleError(
    "GITHUB_AI_MANIFEST_TRANSACTION_FAILED",
  );
}

function parseManifestRow(value: unknown): ManifestRow {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    !uuidPattern.test(value.id) ||
    typeof value.owner_id !== "string" ||
    !uuidPattern.test(value.owner_id) ||
    typeof value.lifecycle_status !== "string" ||
    !["running", "shadow_complete", "published", "failed"].includes(
      value.lifecycle_status,
    )
  ) {
    throw new GithubAiManifestLifecycleError(
      "GITHUB_AI_MANIFEST_TRANSACTION_FAILED",
    );
  }

  return value as ManifestRow;
}

function parseSnapshotRow(value: unknown): SnapshotRow {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    !uuidPattern.test(value.id) ||
    typeof value.owner_id !== "string" ||
    !uuidPattern.test(value.owner_id) ||
    !isRecord(value.snapshot_payload)
  ) {
    throw new GithubAiManifestLifecycleError(
      "GITHUB_AI_MANIFEST_TRANSACTION_FAILED",
    );
  }

  return value as SnapshotRow;
}

function normalizeArtifactInput(
  input: GithubAiManifestArtifactFinalizationInput,
) {
  if (!isRecord(input) || !isRecord(input.snapshot) || !isRecord(input.publicationManifest)) {
    return invalidInput();
  }

  const manifestId = requireUuid(input.manifestId);
  const finishedAt = requireTimestamp(input.finishedAt);

  try {
    const validatedManifest = createGithubAiPublicationManifest(input.snapshot);

    if (!sameJson(validatedManifest, input.publicationManifest)) {
      throw new GithubAiManifestLifecycleError(
        "GITHUB_AI_SNAPSHOT_MANIFEST_MISMATCH",
      );
    }

    assertGithubAiSnapshotPayloadCapacity(input.snapshot);
    assertGithubAiManifestPayloadCapacity(validatedManifest);

    return {
      manifestId,
      finishedAt,
      snapshot: input.snapshot,
      publicationManifest: validatedManifest,
      snapshotPayload: toJson(input.snapshot),
      manifestPayload: toJson(validatedManifest),
    };
  } catch (error) {
    if (error instanceof GithubAiManifestLifecycleError) {
      throw error;
    }

    throw new GithubAiManifestLifecycleError(
      "GITHUB_AI_MANIFEST_INVALID_INPUT",
    );
  }
}

function isExpectedArtifactTerminal(
  row: ManifestRow,
  ownerId: string,
  status: "shadow_complete" | "published",
  snapshot: GithubAiRankingSnapshot,
  publicationManifest: GithubAiPublicationManifest,
) {
  return (
    row.owner_id === ownerId &&
    row.lifecycle_status === status &&
    row.snapshot_id !== null &&
    row.input_digest === snapshot.inputDigest &&
    row.snapshot_digest === snapshot.snapshotDigest &&
    row.coverage_status === snapshot.coverageStatus &&
    row.publication_status === publicationManifest.publicationStatus &&
    row.finished_at !== null &&
    (status === "shadow_complete"
      ? row.published_at === null
      : row.published_at !== null) &&
    sameJson(row.manifest_payload, publicationManifest)
  );
}

async function safeManifestReadback(manifestId: string) {
  try {
    return await findGithubAiAnalysisManifestById(manifestId);
  } catch {
    return null;
  }
}

async function finalizeArtifact(
  input: GithubAiManifestArtifactFinalizationInput,
  status: "shadow_complete" | "published",
  publishedAt: string | null,
) {
  const normalized = normalizeArtifactInput(input);

  if (
    status === "published" &&
    (normalized.snapshot.coverageStatus !== "complete" ||
      normalized.publicationManifest.publicationStatus !== "eligible")
  ) {
    throw new GithubAiManifestLifecycleError(
      "GITHUB_AI_MANIFEST_INVALID_TRANSITION",
    );
  }

  const ownerId = requireOwnerId();
  const args: FinalizeFunction["Args"] = {
    p_owner_id: ownerId,
    p_manifest_id: normalized.manifestId,
    p_target_status: status,
    p_snapshot_payload: normalized.snapshotPayload,
    p_manifest_payload: normalized.manifestPayload,
    p_finished_at: normalized.finishedAt,
    p_published_at: publishedAt,
  };

  for (let attempt = 0; attempt < finalizationMaxAttempts; attempt += 1) {
    let uncertain = false;

    try {
      const client = createSupabaseAdminClient();
      const { data, error } = await client.rpc(
        "finalize_github_ai_analysis_manifest",
        args,
      );

      if (error || data === null) {
        throw mapRpcError(error);
      }

      const row = parseManifestRow(data);

      if (
        isExpectedArtifactTerminal(
          row,
          ownerId,
          status,
          normalized.snapshot,
          normalized.publicationManifest,
        )
      ) {
        return row;
      }

      throw new GithubAiManifestLifecycleError(
        "GITHUB_AI_SNAPSHOT_MANIFEST_MISMATCH",
      );
    } catch (error) {
      if (
        error instanceof GithubAiManifestLifecycleError &&
        error.code !== "GITHUB_AI_MANIFEST_TRANSACTION_FAILED"
      ) {
        throw error;
      }

      uncertain = true;
    }

    if (uncertain) {
      const confirmed = await safeManifestReadback(normalized.manifestId);

      if (
        confirmed &&
        isExpectedArtifactTerminal(
          confirmed,
          ownerId,
          status,
          normalized.snapshot,
          normalized.publicationManifest,
        )
      ) {
        return confirmed;
      }

      if (confirmed && confirmed.lifecycle_status !== "running") {
        throw new GithubAiManifestLifecycleError(
          "GITHUB_AI_MANIFEST_INVALID_TRANSITION",
        );
      }
    }
  }

  throw new GithubAiManifestRecoveryRequiredError(normalized.manifestId);
}

export async function completeGithubAiShadowManifest(
  input: GithubAiManifestArtifactFinalizationInput,
) {
  return finalizeArtifact(input, "shadow_complete", null);
}

export async function publishGithubAiSnapshot(
  input: GithubAiManifestPublicationInput,
) {
  if (!isRecord(input)) {
    return invalidInput();
  }

  const publishedAt = requireTimestamp(input.publishedAt);
  return finalizeArtifact(input, "published", publishedAt);
}

function normalizeFailureInput(input: GithubAiManifestFailureInput) {
  if (!isRecord(input)) {
    return invalidInput();
  }

  const manifestId = requireUuid(input.manifestId);
  const finishedAt = requireTimestamp(input.finishedAt);
  const failureSummary = sanitizeFailureText(input.failureSummary, 500);

  if (!failureCodePattern.test(input.failureCode) || failureSummary === null) {
    return invalidInput();
  }

  return {
    manifestId,
    finishedAt,
    failureCode: input.failureCode,
    failureSummary,
  };
}

export async function markGithubAiAnalysisManifestFailed(
  input: GithubAiManifestFailureInput,
) {
  const normalized = normalizeFailureInput(input);
  const ownerId = requireOwnerId();
  const args: FailFunction["Args"] = {
    p_owner_id: ownerId,
    p_manifest_id: normalized.manifestId,
    p_failure_code: normalized.failureCode,
    p_failure_summary: normalized.failureSummary,
    p_finished_at: normalized.finishedAt,
  };

  for (let attempt = 0; attempt < finalizationMaxAttempts; attempt += 1) {
    try {
      const client = createSupabaseAdminClient();
      const { data, error } = await client.rpc(
        "fail_github_ai_analysis_manifest",
        args,
      );

      if (error || data === null) {
        throw mapRpcError(error);
      }

      const row = parseManifestRow(data);

      if (
        row.owner_id === ownerId &&
        row.lifecycle_status === "failed" &&
        row.finished_at !== null &&
        row.published_at === null
      ) {
        return row;
      }

      throw new GithubAiManifestLifecycleError(
        "GITHUB_AI_MANIFEST_TRANSACTION_FAILED",
      );
    } catch (error) {
      if (
        error instanceof GithubAiManifestLifecycleError &&
        error.code !== "GITHUB_AI_MANIFEST_TRANSACTION_FAILED"
      ) {
        throw error;
      }
    }

    const confirmed = await safeManifestReadback(normalized.manifestId);

    if (
      confirmed?.owner_id === ownerId &&
      confirmed.lifecycle_status === "failed" &&
      confirmed.finished_at !== null
    ) {
      return confirmed;
    }

    if (confirmed && confirmed.lifecycle_status !== "running") {
      throw new GithubAiManifestLifecycleError(
        "GITHUB_AI_MANIFEST_INVALID_TRANSITION",
      );
    }
  }

  throw new GithubAiManifestRecoveryRequiredError(normalized.manifestId);
}

export async function recoverGithubAiAnalysisManifestRecord(
  input: GithubAiManifestRecoveryPersistenceInput,
) {
  if (!isRecord(input)) {
    return invalidInput();
  }

  const manifestId = requireUuid(input.manifestId);
  const finishedAt = requireTimestamp(input.finishedAt);
  const failureSummary = sanitizeFailureText(input.failureSummary, 500);

  if (failureSummary === null) {
    return invalidInput();
  }

  const args: RecoverFunction["Args"] = {
    p_owner_id: requireOwnerId(),
    p_manifest_id: manifestId,
    p_failure_summary: failureSummary,
    p_finished_at: finishedAt,
  };

  try {
    const client = createSupabaseAdminClient();
    const { data, error } = await client.rpc(
      "recover_github_ai_analysis_manifest",
      args,
    );

    if (error || data === null) {
      throw mapRpcError(error);
    }

    return parseManifestRow(data);
  } catch (error) {
    if (error instanceof GithubAiManifestLifecycleError) {
      throw error;
    }

    throw new GithubAiManifestLifecycleError(
      "GITHUB_AI_MANIFEST_TRANSACTION_FAILED",
    );
  }
}

export async function getLatestPublishedGithubAiSnapshot(
  options: Readonly<{ category?: string }> = {},
): Promise<GithubAiLastKnownGood | null> {
  if (!isRecord(options)) {
    return invalidInput();
  }

  let category: string | null = null;

  if (options.category !== undefined) {
    let registry;

    try {
      registry = getGithubAiTaxonomyRegistry("github-ai-taxonomy-v1");
    } catch {
      return invalidInput();
    }

    if (!registry.categories.some(({ slug }) => slug === options.category)) {
      return invalidInput();
    }

    category = options.category;
  }

  const ownerId = requireOwnerId();
  const args: LastKnownGoodFunction["Args"] = {
    p_owner_id: ownerId,
    p_category: category,
  };

  try {
    const client = createSupabaseAdminClient();
    const { data, error } = await client.rpc(
      "get_latest_published_github_ai_snapshot",
      args,
    );

    if (error) {
      throw mapRpcError(error);
    }

    if (data === null) {
      return null;
    }

    if (!isRecord(data)) {
      throw new GithubAiManifestLifecycleError(
        "GITHUB_AI_MANIFEST_TRANSACTION_FAILED",
      );
    }

    const manifest = parseManifestRow(data.manifest);
    const snapshot = parseSnapshotRow(data.snapshot);
    const validatedManifest = createGithubAiPublicationManifest(
      snapshot.snapshot_payload as unknown as GithubAiRankingSnapshot,
    );

    if (
      manifest.owner_id !== ownerId ||
      snapshot.owner_id !== ownerId ||
      manifest.lifecycle_status !== "published" ||
      manifest.coverage_status !== "complete" ||
      manifest.publication_status !== "eligible" ||
      manifest.snapshot_id !== snapshot.id ||
      manifest.snapshot_digest !== snapshot.snapshot_digest ||
      manifest.input_digest !== snapshot.input_digest ||
      !sameJson(manifest.manifest_payload, validatedManifest)
    ) {
      throw new GithubAiManifestLifecycleError(
        "GITHUB_AI_SNAPSHOT_MANIFEST_MISMATCH",
      );
    }

    return { manifest, snapshot };
  } catch (error) {
    if (error instanceof GithubAiManifestLifecycleError) {
      throw error;
    }

    throw new GithubAiManifestLifecycleError(
      "GITHUB_AI_MANIFEST_TRANSACTION_FAILED",
    );
  }
}
