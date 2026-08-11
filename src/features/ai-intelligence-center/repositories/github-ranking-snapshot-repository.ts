import "server-only";

import { findGithubIngestionRunById } from "@/features/ai-intelligence-center/repositories/github-ingestion-run-repository";
import { createGithubAiPublicationManifest } from "@/features/ai-intelligence-center/intelligence/manifest/github-ai-publication-manifest";
import type { GithubAiRankingSnapshot } from "@/features/ai-intelligence-center/intelligence/snapshot/github-ai-ranking-snapshot";
import { assertGithubAiSnapshotPayloadCapacity } from "@/features/ai-intelligence-center/repositories/github-artifact-capacity";
import { getOwnerUserId } from "@/lib/auth/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Database, Json } from "@/lib/supabase/database.types";

type SnapshotTable =
  Database["public"]["Tables"]["github_ai_ranking_snapshots"];
type SnapshotInsert = SnapshotTable["Insert"];
type SnapshotRow = SnapshotTable["Row"];
type AdminClient = ReturnType<typeof createSupabaseAdminClient>;

export type GithubAiRankingSnapshotPersistenceInput = Readonly<{
  sourceIngestionRunId: string;
  snapshot: GithubAiRankingSnapshot;
}>;

export class GithubAiRankingSnapshotPersistenceError extends Error {
  readonly code = "GITHUB_AI_SNAPSHOT_PERSISTENCE_FAILED" as const;

  constructor() {
    super("GitHub AI ranking Snapshot persistence failed.");
    this.name = "GithubAiRankingSnapshotPersistenceError";
  }
}

export class GithubAiRankingSnapshotConflictError extends Error {
  readonly code = "GITHUB_AI_SNAPSHOT_INTEGRITY_CONFLICT" as const;

  constructor() {
    super("GitHub AI ranking Snapshot conflicts with persisted data.");
    this.name = "GithubAiRankingSnapshotConflictError";
  }
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const digestPattern = /^[a-f0-9]{64}$/;
const snapshotConflictTarget = "owner_id,snapshot_digest";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireUuid(value: unknown) {
  if (typeof value !== "string" || !uuidPattern.test(value)) {
    throw new GithubAiRankingSnapshotPersistenceError();
  }

  return value.toLowerCase();
}

function requireDigest(value: unknown) {
  if (typeof value !== "string" || !digestPattern.test(value)) {
    throw new GithubAiRankingSnapshotPersistenceError();
  }

  return value;
}

function toJson(value: unknown): Json {
  try {
    return JSON.parse(JSON.stringify(value)) as Json;
  } catch {
    throw new GithubAiRankingSnapshotPersistenceError();
  }
}

function canonicalJson(value: Json): Json {
  if (Array.isArray(value)) {
    return value.map(canonicalJson);
  }

  if (typeof value === "object" && value !== null) {
    const result: { [key: string]: Json | undefined } = {};

    for (const key of Object.keys(value).sort()) {
      const child = value[key];

      if (child !== undefined) {
        result[key] = canonicalJson(child);
      }
    }

    return result;
  }

  return value;
}

function sameJson(left: Json, right: Json) {
  return JSON.stringify(canonicalJson(left)) === JSON.stringify(canonicalJson(right));
}

async function querySnapshot(
  client: AdminClient,
  ownerId: string,
  field: "id" | "input_digest" | "snapshot_digest",
  value: string,
): Promise<SnapshotRow | null> {
  const { data, error } = await client
    .from("github_ai_ranking_snapshots")
    .select("*")
    .eq("owner_id", ownerId)
    .eq(field, value)
    .limit(1);

  if (error) {
    throw new GithubAiRankingSnapshotPersistenceError();
  }

  return data?.[0] ?? null;
}

function snapshotArtifact(row: SnapshotRow | SnapshotInsert) {
  return {
    owner_id: row.owner_id,
    source_ingestion_run_id: row.source_ingestion_run_id,
    snapshot_version: row.snapshot_version,
    semantic_contract_version: row.semantic_contract_version,
    search_profile_registry_version: row.search_profile_registry_version,
    classifier_version: row.classifier_version,
    taxonomy_version: row.taxonomy_version,
    algorithm_version: row.algorithm_version,
    ranking_version: row.ranking_version,
    weight_version: row.weight_version,
    score_breakdown_version: row.score_breakdown_version,
    input_digest: row.input_digest,
    snapshot_digest: row.snapshot_digest,
    analysis_at: row.analysis_at,
    analysis_date: row.analysis_date,
    coverage_status: row.coverage_status,
    publication_status: row.publication_status,
    candidate_count: row.candidate_count,
  };
}

function requireEquivalentSnapshot(
  existing: SnapshotRow,
  expected: SnapshotInsert,
): SnapshotRow {
  if (
    JSON.stringify(snapshotArtifact(existing)) !==
      JSON.stringify(snapshotArtifact(expected)) ||
    !sameJson(existing.snapshot_payload, expected.snapshot_payload)
  ) {
    throw new GithubAiRankingSnapshotConflictError();
  }

  return existing;
}

async function findExistingSnapshotForInsert(
  client: AdminClient,
  ownerId: string,
  record: SnapshotInsert,
) {
  const byDigest = await querySnapshot(
    client,
    ownerId,
    "snapshot_digest",
    record.snapshot_digest,
  );

  if (byDigest) {
    return requireEquivalentSnapshot(byDigest, record);
  }

  const byInputDigest = await querySnapshot(
    client,
    ownerId,
    "input_digest",
    record.input_digest,
  );

  if (byInputDigest) {
    throw new GithubAiRankingSnapshotConflictError();
  }

  return null;
}

function validateSnapshotInput(
  input: GithubAiRankingSnapshotPersistenceInput,
  ownerId: string,
): SnapshotInsert {
  if (!isRecord(input) || !isRecord(input.snapshot)) {
    throw new GithubAiRankingSnapshotPersistenceError();
  }

  const sourceIngestionRunId = requireUuid(input.sourceIngestionRunId);

  try {
    const manifest = createGithubAiPublicationManifest(input.snapshot);
    const snapshotPayload = toJson(input.snapshot);
    assertGithubAiSnapshotPayloadCapacity(snapshotPayload);

    return {
      owner_id: ownerId,
      source_ingestion_run_id: sourceIngestionRunId,
      snapshot_version: manifest.snapshotVersion,
      semantic_contract_version: manifest.semanticContractVersion,
      search_profile_registry_version: manifest.searchProfileRegistryVersion,
      classifier_version: manifest.classifierVersion,
      taxonomy_version: manifest.taxonomyVersion,
      algorithm_version: manifest.algorithmVersion,
      ranking_version: manifest.rankingVersion,
      weight_version: manifest.weightVersion,
      score_breakdown_version: manifest.scoreBreakdownVersion,
      input_digest: requireDigest(manifest.inputDigest),
      snapshot_digest: requireDigest(manifest.snapshotDigest),
      analysis_at: manifest.analysisAt,
      analysis_date: manifest.analysisDate,
      coverage_status: manifest.coverageStatus,
      publication_status: manifest.publicationStatus,
      candidate_count: input.snapshot.candidateCount,
      snapshot_payload: snapshotPayload,
    };
  } catch (error) {
    if (error instanceof GithubAiRankingSnapshotPersistenceError) {
      throw error;
    }

    throw new GithubAiRankingSnapshotPersistenceError();
  }
}

async function requireCompatibleSourceRun(
  sourceIngestionRunId: string,
  snapshot: GithubAiRankingSnapshot,
) {
  const run = await findGithubIngestionRunById(sourceIngestionRunId);
  const expectedStatus =
    snapshot.coverageStatus === "complete" ? "succeeded" : "partial";

  if (
    !run ||
    run.status !== expectedStatus ||
    run.finished_at === null ||
    run.scheduled_for !== snapshot.analysisAt
  ) {
    throw new GithubAiRankingSnapshotPersistenceError();
  }
}

export async function createGithubAiRankingSnapshotRecord(
  input: GithubAiRankingSnapshotPersistenceInput,
): Promise<SnapshotRow> {
  try {
    const ownerId = getOwnerUserId();
    const record = validateSnapshotInput(input, ownerId);
    await requireCompatibleSourceRun(record.source_ingestion_run_id, input.snapshot);
    const client = createSupabaseAdminClient();
    const existing = await findExistingSnapshotForInsert(client, ownerId, record);

    if (existing) {
      return existing;
    }

    const { data, error } = await client
      .from("github_ai_ranking_snapshots")
      .upsert(record, {
        onConflict: snapshotConflictTarget,
        ignoreDuplicates: true,
        defaultToNull: false,
      })
      .select("*");

    if (error) {
      const concurrent = await findExistingSnapshotForInsert(client, ownerId, record);

      if (concurrent) {
        return concurrent;
      }

      throw new GithubAiRankingSnapshotPersistenceError();
    }

    const inserted = data?.[0];

    if (inserted) {
      return requireEquivalentSnapshot(inserted, record);
    }

    const concurrent = await findExistingSnapshotForInsert(client, ownerId, record);

    if (!concurrent) {
      throw new GithubAiRankingSnapshotPersistenceError();
    }

    return concurrent;
  } catch (error) {
    if (
      error instanceof GithubAiRankingSnapshotPersistenceError ||
      error instanceof GithubAiRankingSnapshotConflictError
    ) {
      throw error;
    }

    throw new GithubAiRankingSnapshotPersistenceError();
  }
}

export async function findGithubAiRankingSnapshotByDigest(
  snapshotDigest: string,
): Promise<SnapshotRow | null> {
  try {
    const ownerId = getOwnerUserId();
    const digest = requireDigest(snapshotDigest);
    const client = createSupabaseAdminClient();
    return await querySnapshot(client, ownerId, "snapshot_digest", digest);
  } catch (error) {
    if (error instanceof GithubAiRankingSnapshotPersistenceError) {
      throw error;
    }

    throw new GithubAiRankingSnapshotPersistenceError();
  }
}

export async function findGithubAiRankingSnapshotById(
  snapshotId: string,
): Promise<SnapshotRow | null> {
  try {
    const ownerId = getOwnerUserId();
    const id = requireUuid(snapshotId);
    const client = createSupabaseAdminClient();
    return await querySnapshot(client, ownerId, "id", id);
  } catch (error) {
    if (error instanceof GithubAiRankingSnapshotPersistenceError) {
      throw error;
    }

    throw new GithubAiRankingSnapshotPersistenceError();
  }
}
