import "server-only";

import { GITHUB_AI_CLASSIFIER_V1_VERSION } from "@/features/ai-intelligence-center/intelligence/classification/github-ai-classifier";
import { GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION } from "@/features/ai-intelligence-center/intelligence/growth/github-ai-growth-calculator";
import { GITHUB_AI_PUBLICATION_MANIFEST_V1_VERSION } from "@/features/ai-intelligence-center/intelligence/manifest/github-ai-publication-manifest";
import {
  GITHUB_AI_RANKING_V1_VERSION,
  GITHUB_AI_SCORE_BREAKDOWN_V1_VERSION,
} from "@/features/ai-intelligence-center/intelligence/ranking/github-ai-ranking-engine";
import { GITHUB_AI_RANKING_SNAPSHOT_V1_VERSION } from "@/features/ai-intelligence-center/intelligence/snapshot/github-ai-ranking-snapshot";
import { getGithubAiTaxonomyRegistry } from "@/features/ai-intelligence-center/intelligence/taxonomy/github-ai-taxonomy-registry";
import { getGithubSearchProfileRegistry } from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry";
import { findGithubIngestionRunById } from "@/features/ai-intelligence-center/repositories/github-ingestion-run-repository";
import { getOwnerUserId } from "@/lib/auth/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";

type ManifestTable =
  Database["public"]["Tables"]["github_ai_analysis_manifests"];
type ManifestInsert = ManifestTable["Insert"];
type ManifestRow = ManifestTable["Row"];
type AdminClient = ReturnType<typeof createSupabaseAdminClient>;

export type GithubAiRunningManifestMode = "publish" | "shadow";

export type GithubAiRunningManifestPersistenceInput = Readonly<{
  sourceIngestionRunId: string;
  mode: GithubAiRunningManifestMode;
  searchProfileRegistryVersion: string;
  taxonomyVersion: string;
  analysisAt: string;
  analysisDate: string;
  startedAt: string;
}>;

export type GithubAiAnalysisManifestIdentity = Readonly<{
  sourceIngestionRunId: string;
  taxonomyVersion: string;
}>;

export class GithubAiAnalysisManifestPersistenceError extends Error {
  readonly code = "GITHUB_AI_ANALYSIS_MANIFEST_PERSISTENCE_FAILED" as const;

  constructor() {
    super("GitHub AI analysis Manifest persistence failed.");
    this.name = "GithubAiAnalysisManifestPersistenceError";
  }
}

export class GithubAiAnalysisManifestConflictError extends Error {
  readonly code = "GITHUB_AI_ANALYSIS_MANIFEST_IDENTITY_CONFLICT" as const;

  constructor() {
    super("GitHub AI analysis Manifest conflicts with persisted data.");
    this.name = "GithubAiAnalysisManifestConflictError";
  }
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const manifestConflictTarget =
  "owner_id,source_ingestion_run_id,semantic_contract_version,taxonomy_version,algorithm_version";
const runningManifestCreateFields = new Set([
  "sourceIngestionRunId",
  "mode",
  "searchProfileRegistryVersion",
  "taxonomyVersion",
  "analysisAt",
  "analysisDate",
  "startedAt",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireUuid(value: unknown) {
  if (typeof value !== "string" || !uuidPattern.test(value)) {
    throw new GithubAiAnalysisManifestPersistenceError();
  }

  return value.toLowerCase();
}

function requireIsoTimestamp(value: unknown) {
  if (typeof value !== "string") {
    throw new GithubAiAnalysisManifestPersistenceError();
  }

  const epoch = Date.parse(value);

  if (!Number.isFinite(epoch) || new Date(epoch).toISOString() !== value) {
    throw new GithubAiAnalysisManifestPersistenceError();
  }

  return value;
}

function requireAnalysisDate(value: unknown, analysisAt: string) {
  if (typeof value !== "string" || !datePattern.test(value)) {
    throw new GithubAiAnalysisManifestPersistenceError();
  }

  const dateEpoch = Date.parse(`${value}T00:00:00.000Z`);

  if (
    !Number.isFinite(dateEpoch) ||
    new Date(dateEpoch).toISOString().slice(0, 10) !== value ||
    analysisAt.slice(0, 10) !== value
  ) {
    throw new GithubAiAnalysisManifestPersistenceError();
  }

  return value;
}

function timestampIdentity(value: string) {
  const epoch = Date.parse(value);

  if (!Number.isFinite(epoch)) {
    throw new GithubAiAnalysisManifestPersistenceError();
  }

  return new Date(epoch).toISOString();
}

function requireExactCreateFields(input: Record<string, unknown>) {
  if (
    Object.keys(input).length !== runningManifestCreateFields.size ||
    Object.keys(input).some((key) => !runningManifestCreateFields.has(key))
  ) {
    throw new GithubAiAnalysisManifestPersistenceError();
  }
}

function validateRunningManifestInput(
  input: GithubAiRunningManifestPersistenceInput,
  ownerId: string,
): ManifestInsert {
  if (!isRecord(input)) {
    throw new GithubAiAnalysisManifestPersistenceError();
  }

  requireExactCreateFields(input);

  if (input.mode !== "publish" && input.mode !== "shadow") {
    throw new GithubAiAnalysisManifestPersistenceError();
  }

  const sourceIngestionRunId = requireUuid(input.sourceIngestionRunId);
  const analysisAt = requireIsoTimestamp(input.analysisAt);
  const analysisDate = requireAnalysisDate(input.analysisDate, analysisAt);
  const startedAt = requireIsoTimestamp(input.startedAt);

  if (Date.parse(startedAt) < Date.parse(analysisAt)) {
    throw new GithubAiAnalysisManifestPersistenceError();
  }

  try {
    const searchRegistry = getGithubSearchProfileRegistry(
      input.searchProfileRegistryVersion,
    );
    const taxonomyRegistry = getGithubAiTaxonomyRegistry(input.taxonomyVersion);

    return {
      owner_id: ownerId,
      source_ingestion_run_id: sourceIngestionRunId,
      snapshot_id: null,
      mode: input.mode,
      lifecycle_status: "running",
      manifest_version: GITHUB_AI_PUBLICATION_MANIFEST_V1_VERSION,
      semantic_contract_version:
        GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION,
      search_profile_registry_version: searchRegistry.version,
      snapshot_version: GITHUB_AI_RANKING_SNAPSHOT_V1_VERSION,
      classifier_version: GITHUB_AI_CLASSIFIER_V1_VERSION,
      taxonomy_version: taxonomyRegistry.version,
      algorithm_version: GITHUB_AI_RANKING_V1_VERSION,
      ranking_version: GITHUB_AI_RANKING_V1_VERSION,
      weight_version: GITHUB_AI_RANKING_V1_VERSION,
      score_breakdown_version: GITHUB_AI_SCORE_BREAKDOWN_V1_VERSION,
      input_digest: null,
      snapshot_digest: null,
      analysis_at: analysisAt,
      analysis_date: analysisDate,
      coverage_status: null,
      publication_status: null,
      manifest_payload: null,
      started_at: startedAt,
      finished_at: null,
      published_at: null,
      failure_code: null,
      failure_summary: null,
    };
  } catch (error) {
    if (error instanceof GithubAiAnalysisManifestPersistenceError) {
      throw error;
    }

    throw new GithubAiAnalysisManifestPersistenceError();
  }
}

async function queryManifest(
  client: AdminClient,
  ownerId: string,
  filters: Readonly<Record<string, string>>,
): Promise<ManifestRow | null> {
  let query = client
    .from("github_ai_analysis_manifests")
    .select("*")
    .eq("owner_id", ownerId);

  for (const [field, value] of Object.entries(filters)) {
    query = query.eq(field, value);
  }

  const { data, error } = await query.limit(1);

  if (error) {
    throw new GithubAiAnalysisManifestPersistenceError();
  }

  return data?.[0] ?? null;
}

function runningManifestIdentity(record: ManifestRow | ManifestInsert) {
  return {
    owner_id: record.owner_id,
    source_ingestion_run_id: record.source_ingestion_run_id,
    mode: record.mode,
    lifecycle_status: record.lifecycle_status,
    manifest_version: record.manifest_version,
    semantic_contract_version: record.semantic_contract_version,
    search_profile_registry_version: record.search_profile_registry_version,
    snapshot_version: record.snapshot_version,
    classifier_version: record.classifier_version,
    taxonomy_version: record.taxonomy_version,
    algorithm_version: record.algorithm_version,
    ranking_version: record.ranking_version,
    weight_version: record.weight_version,
    score_breakdown_version: record.score_breakdown_version,
    analysis_at: timestampIdentity(record.analysis_at),
    analysis_date: record.analysis_date,
    started_at: timestampIdentity(record.started_at),
  };
}

function hasRunningInvariant(record: ManifestRow) {
  return (
    record.lifecycle_status === "running" &&
    record.snapshot_id === null &&
    record.manifest_payload === null &&
    record.snapshot_digest === null &&
    record.input_digest === null &&
    record.coverage_status === null &&
    record.publication_status === null &&
    record.finished_at === null &&
    record.published_at === null &&
    record.failure_code === null &&
    record.failure_summary === null
  );
}

function requireEquivalentRunningManifest(
  existing: ManifestRow,
  expected: ManifestInsert,
) {
  if (
    !hasRunningInvariant(existing) ||
    JSON.stringify(runningManifestIdentity(existing)) !==
      JSON.stringify(runningManifestIdentity(expected))
  ) {
    throw new GithubAiAnalysisManifestConflictError();
  }

  return existing;
}

async function queryManifestByIdentity(
  client: AdminClient,
  ownerId: string,
  sourceIngestionRunId: string,
  taxonomyVersion: string,
) {
  return queryManifest(client, ownerId, {
    source_ingestion_run_id: sourceIngestionRunId,
    semantic_contract_version:
      GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION,
    taxonomy_version: taxonomyVersion,
    algorithm_version: GITHUB_AI_RANKING_V1_VERSION,
  });
}

async function requireCompatibleSourceRun(record: ManifestInsert) {
  const run = await findGithubIngestionRunById(record.source_ingestion_run_id);
  const allowedStatus =
    record.mode === "publish"
      ? run?.status === "succeeded"
      : run?.status === "succeeded" || run?.status === "partial";

  if (
    !run ||
    !allowedStatus ||
    run.finished_at === null ||
    timestampIdentity(run.scheduled_for) !==
      timestampIdentity(record.analysis_at)
  ) {
    throw new GithubAiAnalysisManifestPersistenceError();
  }
}

export async function createRunningGithubAiAnalysisManifest(
  input: GithubAiRunningManifestPersistenceInput,
): Promise<ManifestRow> {
  try {
    const ownerId = getOwnerUserId();
    const record = validateRunningManifestInput(input, ownerId);
    await requireCompatibleSourceRun(record);
    const client = createSupabaseAdminClient();
    const existing = await queryManifestByIdentity(
      client,
      ownerId,
      record.source_ingestion_run_id,
      record.taxonomy_version,
    );

    if (existing) {
      return requireEquivalentRunningManifest(existing, record);
    }

    const { data, error } = await client
      .from("github_ai_analysis_manifests")
      .upsert(record, {
        onConflict: manifestConflictTarget,
        ignoreDuplicates: true,
        defaultToNull: false,
      })
      .select("*");

    if (error) {
      const concurrent = await queryManifestByIdentity(
        client,
        ownerId,
        record.source_ingestion_run_id,
        record.taxonomy_version,
      );

      if (concurrent) {
        return requireEquivalentRunningManifest(concurrent, record);
      }

      throw new GithubAiAnalysisManifestPersistenceError();
    }

    const inserted = data?.[0];

    if (inserted) {
      return requireEquivalentRunningManifest(inserted, record);
    }

    const concurrent = await queryManifestByIdentity(
      client,
      ownerId,
      record.source_ingestion_run_id,
      record.taxonomy_version,
    );

    if (!concurrent) {
      throw new GithubAiAnalysisManifestPersistenceError();
    }

    return requireEquivalentRunningManifest(concurrent, record);
  } catch (error) {
    if (
      error instanceof GithubAiAnalysisManifestPersistenceError ||
      error instanceof GithubAiAnalysisManifestConflictError
    ) {
      throw error;
    }

    throw new GithubAiAnalysisManifestPersistenceError();
  }
}

export async function findGithubAiAnalysisManifestByIdentity(
  identity: GithubAiAnalysisManifestIdentity,
): Promise<ManifestRow | null> {
  try {
    if (!isRecord(identity)) {
      throw new GithubAiAnalysisManifestPersistenceError();
    }

    const ownerId = getOwnerUserId();
    const sourceIngestionRunId = requireUuid(identity.sourceIngestionRunId);
    const taxonomy = getGithubAiTaxonomyRegistry(identity.taxonomyVersion);
    const client = createSupabaseAdminClient();

    return await queryManifestByIdentity(
      client,
      ownerId,
      sourceIngestionRunId,
      taxonomy.version,
    );
  } catch (error) {
    if (error instanceof GithubAiAnalysisManifestPersistenceError) {
      throw error;
    }

    throw new GithubAiAnalysisManifestPersistenceError();
  }
}

export async function findGithubAiAnalysisManifestById(
  manifestId: string,
): Promise<ManifestRow | null> {
  try {
    const ownerId = getOwnerUserId();
    const id = requireUuid(manifestId);
    const client = createSupabaseAdminClient();
    return await queryManifest(client, ownerId, { id });
  } catch (error) {
    if (error instanceof GithubAiAnalysisManifestPersistenceError) {
      throw error;
    }

    throw new GithubAiAnalysisManifestPersistenceError();
  }
}

export async function findGithubAiAnalysisManifestStatusById(
  manifestId: string,
): Promise<string | null> {
  const manifest = await findGithubAiAnalysisManifestById(manifestId);
  return manifest?.lifecycle_status ?? null;
}
