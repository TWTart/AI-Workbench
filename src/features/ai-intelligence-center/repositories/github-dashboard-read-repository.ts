import "server-only";

import { readGithubDashboardSourceAttribution } from "@/features/ai-intelligence-center/dashboard/github-dashboard-source-attribution";
import { createGithubAiPublicationManifest } from "@/features/ai-intelligence-center/intelligence/manifest/github-ai-publication-manifest";
import type {
  AiDiscoveryProjectionRepositoryEvidence,
} from "@/features/ai-intelligence-center/intelligence/projection/ai-discovery-category-projection";
import type { GithubAiRankingSnapshot } from "@/features/ai-intelligence-center/intelligence/snapshot/github-ai-ranking-snapshot";
import {
  getLatestPublishedGithubAiSnapshot,
  type GithubAiLastKnownGood,
} from "@/features/ai-intelligence-center/repositories/github-analysis-manifest-lifecycle-repository";
import { findGithubAiRankingSnapshotById } from "@/features/ai-intelligence-center/repositories/github-ranking-snapshot-repository";
import { getOwnerUserId } from "@/lib/auth/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";

type ManifestRow =
  Database["public"]["Tables"]["github_ai_analysis_manifests"]["Row"];
type RepositoryRow =
  Database["public"]["Tables"]["github_ai_repositories"]["Row"];

export type AiDiscoveryDashboardProjectionEvidence = Readonly<{
  sourceArtifactDigest: string;
  collectedAt: string;
  repositories: readonly AiDiscoveryProjectionRepositoryEvidence[];
}>;

export type AiDiscoveryDashboardPublishedSnapshotSummary = Readonly<{
  analysisDate: string;
}>;

export class GithubAiDashboardReadError extends Error {
  readonly code = "AI_DISCOVERY_DASHBOARD_READ_FAILED" as const;

  constructor() {
    super("AI Discovery Dashboard read failed.");
    this.name = "GithubAiDashboardReadError";
  }
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const digestPattern = /^[a-f0-9]{64}$/;
const repositoryChunkSize = 200;

function readFailed(): never {
  throw new GithubAiDashboardReadError();
}

function requireOwner(ownerId: unknown) {
  if (typeof ownerId !== "string" || !uuidPattern.test(ownerId)) {
    return readFailed();
  }

  let configuredOwner: string;

  try {
    configuredOwner = getOwnerUserId();
  } catch {
    return readFailed();
  }

  if (configuredOwner.toLowerCase() !== ownerId.toLowerCase()) {
    return readFailed();
  }

  return configuredOwner.toLowerCase();
}

function requireDate(value: unknown) {
  if (typeof value !== "string" || !datePattern.test(value)) {
    return readFailed();
  }

  const timestamp = Date.parse(`${value}T00:00:00.000Z`);

  if (
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10) !== value
  ) {
    return readFailed();
  }

  return value;
}

function isPublishedManifest(row: ManifestRow, ownerId: string) {
  return (
    row.owner_id === ownerId &&
    row.lifecycle_status === "published" &&
    row.coverage_status === "complete" &&
    row.publication_status === "eligible" &&
    row.snapshot_id !== null &&
    row.snapshot_digest !== null &&
    digestPattern.test(row.snapshot_digest) &&
    row.input_digest !== null &&
    digestPattern.test(row.input_digest) &&
    row.finished_at !== null &&
    row.published_at !== null
  );
}

function samePublishedArtifact(
  published: GithubAiLastKnownGood,
  ownerId: string,
) {
  if (!isPublishedManifest(published.manifest, ownerId)) {
    return readFailed();
  }

  const snapshot = published.snapshot;
  let validated;

  try {
    validated = createGithubAiPublicationManifest(
      snapshot.snapshot_payload as unknown as GithubAiRankingSnapshot,
    );
  } catch {
    return readFailed();
  }

  if (
    snapshot.owner_id !== ownerId ||
    published.manifest.snapshot_id !== snapshot.id ||
    published.manifest.snapshot_digest !== snapshot.snapshot_digest ||
    published.manifest.input_digest !== snapshot.input_digest ||
    validated.snapshotDigest !== snapshot.snapshot_digest ||
    validated.inputDigest !== snapshot.input_digest ||
    validated.analysisDate !== published.manifest.analysis_date ||
    validated.coverageStatus !== "complete" ||
    validated.publicationStatus !== "eligible"
  ) {
    return readFailed();
  }

  return published;
}

async function findPublishedManifestByDate(ownerId: string, analysisDate: string) {
  const client = createSupabaseAdminClient();
  const { data, error } = await client
    .from("github_ai_analysis_manifests")
    .select("*")
    .eq("owner_id", ownerId)
    .eq("analysis_date", analysisDate)
    .eq("lifecycle_status", "published")
    .eq("coverage_status", "complete")
    .eq("publication_status", "eligible")
    .order("analysis_at", { ascending: false })
    .order("published_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1);

  if (error) {
    return readFailed();
  }

  return data?.[0] ?? null;
}

export async function getLatestAiDiscoveryDashboardPublishedSnapshot(
  authorizedOwnerId: string,
) {
  try {
    const ownerId = requireOwner(authorizedOwnerId);
    const published = await getLatestPublishedGithubAiSnapshot();
    return published === null ? null : samePublishedArtifact(published, ownerId);
  } catch (error) {
    if (error instanceof GithubAiDashboardReadError) {
      throw error;
    }

    return readFailed();
  }
}

export async function findAiDiscoveryDashboardPublishedSnapshotByDate(
  authorizedOwnerId: string,
  requestedDate: string,
): Promise<GithubAiLastKnownGood | null> {
  try {
    const ownerId = requireOwner(authorizedOwnerId);
    const analysisDate = requireDate(requestedDate);
    const manifest = await findPublishedManifestByDate(ownerId, analysisDate);

    if (manifest === null) {
      return null;
    }

    if (!isPublishedManifest(manifest, ownerId) || manifest.snapshot_id === null) {
      return readFailed();
    }

    const snapshot = await findGithubAiRankingSnapshotById(manifest.snapshot_id);

    if (snapshot === null) {
      return readFailed();
    }

    return samePublishedArtifact({ manifest, snapshot }, ownerId);
  } catch (error) {
    if (error instanceof GithubAiDashboardReadError) {
      throw error;
    }

    return readFailed();
  }
}

export async function listAiDiscoveryDashboardPublishedSnapshots(
  authorizedOwnerId: string,
  options: Readonly<{ limit: number; before: string | null }>,
): Promise<readonly AiDiscoveryDashboardPublishedSnapshotSummary[]> {
  try {
    const ownerId = requireOwner(authorizedOwnerId);

    if (
      !Number.isSafeInteger(options.limit) ||
      options.limit < 1 ||
      options.limit > 91
    ) {
      return readFailed();
    }

    const client = createSupabaseAdminClient();
    let query = client
      .from("github_ai_analysis_manifests")
      .select("id,owner_id,analysis_date,lifecycle_status,coverage_status,publication_status,snapshot_id,snapshot_digest,input_digest,finished_at,published_at")
      .eq("owner_id", ownerId)
      .eq("lifecycle_status", "published")
      .eq("coverage_status", "complete")
      .eq("publication_status", "eligible")
      .order("analysis_at", { ascending: false })
      .order("published_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(options.limit);

    if (options.before !== null) {
      query = query.lt("analysis_date", requireDate(options.before));
    }

    const { data, error } = await query;

    if (error) {
      return readFailed();
    }

    const dates = new Set<string>();

    for (const row of data ?? []) {
      if (!isPublishedManifest(row as ManifestRow, ownerId)) {
        return readFailed();
      }

      dates.add(requireDate(row.analysis_date));
    }

    return Object.freeze(
      [...dates].map((analysisDate) => Object.freeze({ analysisDate })),
    );
  } catch (error) {
    if (error instanceof GithubAiDashboardReadError) {
      throw error;
    }

    return readFailed();
  }
}

function rankedRepositoryEvidence(snapshot: GithubAiRankingSnapshot) {
  const selected = new Map<
    number,
    Readonly<{ stars: number; forks: number; observedAt: string }>
  >();

  for (const category of snapshot.categories) {
    for (const repository of category.repositories) {
      const stars = repository.scoreBreakdown.tieBreak.currentStars;
      const forks = repository.scoreBreakdown.signals.forks.rawValue;

      if (
        !Number.isSafeInteger(stars) ||
        stars < 0 ||
        !Number.isSafeInteger(forks) ||
        (forks as number) < 0
      ) {
        return readFailed();
      }

      const existing = selected.get(repository.githubRepositoryId);
      const evidence = Object.freeze({
        stars,
        forks: forks as number,
        observedAt: snapshot.analysisAt,
      });

      if (
        existing &&
        (existing.stars !== evidence.stars || existing.forks !== evidence.forks)
      ) {
        return readFailed();
      }

      selected.set(repository.githubRepositoryId, evidence);
    }
  }

  return selected;
}

async function findSourceArtifactAttribution(
  ownerId: string,
  snapshot: GithubAiRankingSnapshot,
  repositoryIds: readonly number[],
) {
  const client = createSupabaseAdminClient();
  const { data, error } = await client
    .from("github_ai_ingestion_source_artifacts")
    .select("payload_digest,collected_at,coverage_status,candidate_count,registry_version,artifact_payload")
    .eq("owner_id", ownerId)
    .eq("collected_at", snapshot.analysisAt)
    .eq("coverage_status", "complete")
    .eq("candidate_count", snapshot.candidateCount)
    .limit(2);

  if (
    error ||
    data?.length !== 1 ||
    !digestPattern.test(data[0].payload_digest) ||
    data[0].registry_version !== snapshot.searchProfileRegistryVersion
  ) {
    return readFailed();
  }

  try {
    return readGithubDashboardSourceAttribution({
      artifactPayload: data[0].artifact_payload,
      payloadDigest: data[0].payload_digest,
      registryVersion: data[0].registry_version,
      collectedAt: data[0].collected_at,
      candidateCount: data[0].candidate_count,
      requestedRepositoryIds: repositoryIds,
    });
  } catch {
    return readFailed();
  }
}

async function findRepositoryRows(ownerId: string, repositoryIds: readonly number[]) {
  const client = createSupabaseAdminClient();
  const rows: RepositoryRow[] = [];

  for (let offset = 0; offset < repositoryIds.length; offset += repositoryChunkSize) {
    const chunk = repositoryIds.slice(offset, offset + repositoryChunkSize);
    const { data, error } = await client
      .from("github_ai_repositories")
      .select("id,owner_id,github_repository_id,repository_name,html_url,description,language,github_topics,github_updated_at")
      .eq("owner_id", ownerId)
      .in("github_repository_id", chunk);

    if (error) {
      return readFailed();
    }

    rows.push(...((data ?? []) as RepositoryRow[]));
  }

  return rows;
}

export async function getAiDiscoveryDashboardProjectionEvidence(
  authorizedOwnerId: string,
  snapshot: GithubAiRankingSnapshot,
): Promise<AiDiscoveryDashboardProjectionEvidence> {
  try {
    const ownerId = requireOwner(authorizedOwnerId);
    const rankedEvidence = rankedRepositoryEvidence(snapshot);
    const repositoryIds = [...rankedEvidence.keys()].sort((left, right) => left - right);
    const sourceAttribution = await findSourceArtifactAttribution(
      ownerId,
      snapshot,
      repositoryIds,
    );
    const rows = await findRepositoryRows(ownerId, repositoryIds);

    if (rows.length !== repositoryIds.length) {
      return readFailed();
    }

    const repositories = rows.map((row) => {
      const metrics = rankedEvidence.get(row.github_repository_id);
      const sourceCategoryAttributions =
        sourceAttribution.categoriesByRepositoryId.get(
          row.github_repository_id,
        );

      if (
        row.owner_id !== ownerId ||
        !metrics ||
        !sourceCategoryAttributions ||
        !Array.isArray(row.github_topics)
      ) {
        return readFailed();
      }

      return Object.freeze({
        githubRepositoryId: row.github_repository_id,
        repositoryName: row.repository_name,
        repositoryUrl: row.html_url,
        description: row.description,
        language: row.language,
        topics: Object.freeze([...row.github_topics]),
        sourceCategoryAttributions,
        stars: metrics.stars,
        forks: metrics.forks,
        githubUpdatedAt: row.github_updated_at,
        observedAt: metrics.observedAt,
      });
    });

    return Object.freeze({
      sourceArtifactDigest: sourceAttribution.sourceArtifactDigest,
      collectedAt: snapshot.analysisAt,
      repositories: Object.freeze(repositories),
    });
  } catch (error) {
    if (error instanceof GithubAiDashboardReadError) {
      throw error;
    }

    return readFailed();
  }
}
