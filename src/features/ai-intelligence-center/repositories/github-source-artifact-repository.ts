import "server-only";

import {
  createGithubAiSourceArtifact,
  GithubAiSourceArtifactError,
  type GithubAiSourceArtifact,
} from "@/features/ai-intelligence-center/sources/github-source-artifact";
import type { GithubSourceAdapterResult } from "@/features/ai-intelligence-center/sources/github-source-adapter";
import { getOwnerUserId } from "@/lib/auth/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Database, Json } from "@/lib/supabase/database.types";

type SourceArtifactTable =
  Database["public"]["Tables"]["github_ai_ingestion_source_artifacts"];
type SourceArtifactInsert = SourceArtifactTable["Insert"];
export type GithubAiSourceArtifactRow = SourceArtifactTable["Row"];
type AdminClient = ReturnType<typeof createSupabaseAdminClient>;

export type GithubAiSourceArtifactPersistenceResult = Readonly<{
  artifact: GithubAiSourceArtifact;
  record: GithubAiSourceArtifactRow;
}>;

export class GithubAiSourceArtifactPersistenceError extends Error {
  readonly code = "GITHUB_AI_SOURCE_ARTIFACT_PERSISTENCE_FAILED" as const;

  constructor() {
    super("GitHub AI Source Artifact persistence failed.");
    this.name = "GithubAiSourceArtifactPersistenceError";
  }
}

export class GithubAiSourceArtifactConflictError extends Error {
  readonly code = "GITHUB_AI_SOURCE_ARTIFACT_CONFLICT" as const;

  constructor() {
    super("GitHub AI Source Artifact conflicts with persisted evidence.");
    this.name = "GithubAiSourceArtifactConflictError";
  }
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const digestPattern = /^[a-f0-9]{64}$/;
const sourceArtifactConflictTarget = "owner_id,execution_claim_id";

function requireUuid(value: unknown) {
  if (typeof value !== "string" || !uuidPattern.test(value)) {
    throw new GithubAiSourceArtifactPersistenceError();
  }

  return value.toLowerCase();
}

function requireDigest(value: unknown) {
  if (typeof value !== "string" || !digestPattern.test(value)) {
    throw new GithubAiSourceArtifactPersistenceError();
  }

  return value;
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
  return JSON.stringify(canonicalJson(left)) ===
    JSON.stringify(canonicalJson(right));
}

function timestampIdentity(value: string) {
  const epoch = Date.parse(value);

  if (!Number.isFinite(epoch)) {
    throw new GithubAiSourceArtifactPersistenceError();
  }

  return new Date(epoch).toISOString();
}

function artifactRecord(
  ownerId: string,
  artifact: GithubAiSourceArtifact,
): SourceArtifactInsert {
  return {
    owner_id: ownerId,
    execution_claim_id: artifact.executionContextReference,
    artifact_version: artifact.artifactVersion,
    source_identifier: artifact.sourceIdentifier,
    source_version: artifact.sourceVersion,
    registry_version: artifact.registryVersion,
    collected_at: artifact.collectedAt,
    coverage_status: artifact.coverageStatus,
    candidate_count: artifact.candidateCount,
    payload_digest: artifact.payloadDigest,
    acquisition_metadata: artifact.acquisitionMetadata,
    artifact_payload: artifact.artifactPayload,
  };
}

function immutableIdentity(row: SourceArtifactInsert | GithubAiSourceArtifactRow) {
  return {
    owner_id: row.owner_id,
    execution_claim_id: row.execution_claim_id,
    artifact_version: row.artifact_version,
    source_identifier: row.source_identifier,
    source_version: row.source_version,
    registry_version: row.registry_version,
    collected_at: timestampIdentity(row.collected_at),
    coverage_status: row.coverage_status,
    candidate_count: row.candidate_count,
    payload_digest: row.payload_digest,
  };
}

function requireEquivalentArtifact(
  existing: GithubAiSourceArtifactRow,
  expected: SourceArtifactInsert,
) {
  if (
    JSON.stringify(immutableIdentity(existing)) !==
      JSON.stringify(immutableIdentity(expected)) ||
    !sameJson(existing.acquisition_metadata, expected.acquisition_metadata) ||
    !sameJson(existing.artifact_payload, expected.artifact_payload)
  ) {
    throw new GithubAiSourceArtifactConflictError();
  }

  return existing;
}

async function queryArtifact(
  client: AdminClient,
  ownerId: string,
  field: "id" | "execution_claim_id" | "payload_digest",
  value: string,
): Promise<GithubAiSourceArtifactRow | null> {
  const { data, error } = await client
    .from("github_ai_ingestion_source_artifacts")
    .select("*")
    .eq("owner_id", ownerId)
    .eq(field, value)
    .limit(1);

  if (error) {
    throw new GithubAiSourceArtifactPersistenceError();
  }

  return data?.[0] ?? null;
}

async function findExistingForInsert(
  client: AdminClient,
  ownerId: string,
  expected: SourceArtifactInsert,
) {
  const byExecution = await queryArtifact(
    client,
    ownerId,
    "execution_claim_id",
    expected.execution_claim_id,
  );

  if (byExecution) {
    return requireEquivalentArtifact(byExecution, expected);
  }

  const byDigest = await queryArtifact(
    client,
    ownerId,
    "payload_digest",
    expected.payload_digest,
  );

  if (byDigest) {
    return requireEquivalentArtifact(byDigest, expected);
  }

  return null;
}

function keepKnownError(error: unknown): never {
  if (
    error instanceof GithubAiSourceArtifactPersistenceError ||
    error instanceof GithubAiSourceArtifactConflictError ||
    error instanceof GithubAiSourceArtifactError
  ) {
    throw error;
  }

  throw new GithubAiSourceArtifactPersistenceError();
}

export async function persistGithubAiSourceArtifact(
  source: GithubSourceAdapterResult,
): Promise<GithubAiSourceArtifactPersistenceResult> {
  try {
    const ownerId = getOwnerUserId();
    const artifact = createGithubAiSourceArtifact(source);
    const expected = artifactRecord(ownerId, artifact);
    const client = createSupabaseAdminClient();
    const existing = await findExistingForInsert(client, ownerId, expected);

    if (existing) {
      return Object.freeze({ artifact, record: existing });
    }

    const { data, error } = await client
      .from("github_ai_ingestion_source_artifacts")
      .upsert(expected, {
        onConflict: sourceArtifactConflictTarget,
        ignoreDuplicates: true,
        defaultToNull: false,
      })
      .select("*");

    if (error) {
      const concurrent = await findExistingForInsert(
        client,
        ownerId,
        expected,
      );

      if (concurrent) {
        return Object.freeze({ artifact, record: concurrent });
      }

      throw new GithubAiSourceArtifactPersistenceError();
    }

    const inserted = data?.[0];

    if (inserted) {
      return Object.freeze({
        artifact,
        record: requireEquivalentArtifact(inserted, expected),
      });
    }

    const concurrent = await findExistingForInsert(
      client,
      ownerId,
      expected,
    );

    if (!concurrent) {
      throw new GithubAiSourceArtifactPersistenceError();
    }

    return Object.freeze({ artifact, record: concurrent });
  } catch (error) {
    return keepKnownError(error);
  }
}

export async function findGithubAiSourceArtifactById(
  artifactId: string,
) {
  try {
    const ownerId = getOwnerUserId();
    return await queryArtifact(
      createSupabaseAdminClient(),
      ownerId,
      "id",
      requireUuid(artifactId),
    );
  } catch (error) {
    return keepKnownError(error);
  }
}

export async function findGithubAiSourceArtifactByDigest(
  payloadDigest: string,
) {
  try {
    const ownerId = getOwnerUserId();
    return await queryArtifact(
      createSupabaseAdminClient(),
      ownerId,
      "payload_digest",
      requireDigest(payloadDigest),
    );
  } catch (error) {
    return keepKnownError(error);
  }
}

export async function findGithubAiSourceArtifactByExecutionClaimId(
  executionClaimId: string,
) {
  try {
    const ownerId = getOwnerUserId();
    return await queryArtifact(
      createSupabaseAdminClient(),
      ownerId,
      "execution_claim_id",
      requireUuid(executionClaimId),
    );
  } catch (error) {
    return keepKnownError(error);
  }
}
