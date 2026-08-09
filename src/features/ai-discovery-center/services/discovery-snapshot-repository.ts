import type { AiDiscoverySnapshotRow } from "@/lib/supabase/database.types";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  AiDiscoveryRankingData,
  GitHubProjectListItem,
  RankedGitHubProject,
} from "@/features/ai-discovery-center/types/github-project";

function previousUtcDate(date: string) {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() - 1);
  return value.toISOString().slice(0, 10);
}

function toListItem(
  row: AiDiscoverySnapshotRow,
  historicalStars: ReadonlyMap<number, number>,
): GitHubProjectListItem {
  const previousStars = historicalStars.get(row.repository_id);

  return {
    repositoryId: row.repository_id,
    name: row.name,
    url: row.url,
    stars: row.stars,
    forks: row.forks,
    language: row.language,
    description: row.description,
    pushedAt: row.pushed_at,
    starGrowth: previousStars === undefined ? null : Math.max(0, row.stars - previousStars),
    score: row.score,
    rank: row.rank,
  };
}

async function readStarsForDate(snapshotDate: string, useAdminClient: boolean) {
  const client = useAdminClient
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();
  const { data, error } = await client
    .from("ai_discovery_snapshots")
    .select("repository_id, stars")
    .eq("snapshot_date", snapshotDate);

  if (error) {
    throw new Error(`Unable to read AI discovery history: ${error.message}`);
  }

  return new Map((data ?? []).map((row) => [row.repository_id, row.stars]));
}

export async function getPreviousSnapshotStars(snapshotDate: string) {
  return readStarsForDate(previousUtcDate(snapshotDate), true);
}

export async function getLatestDiscoveryRanking(): Promise<AiDiscoveryRankingData> {
  const client = await createSupabaseServerClient();
  const { data: latestRows, error: latestError } = await client
    .from("ai_discovery_snapshots")
    .select("snapshot_date")
    .order("snapshot_date", { ascending: false })
    .limit(1);

  if (latestError) {
    throw new Error(`Unable to read the latest AI discovery snapshot: ${latestError.message}`);
  }

  const snapshotDate = latestRows?.[0]?.snapshot_date ?? null;

  if (!snapshotDate) {
    return { label: "AI Discovery Ranking", snapshotDate: null, projects: [] };
  }

  const [{ data: rows, error }, historicalStars] = await Promise.all([
    client
      .from("ai_discovery_snapshots")
      .select("*")
      .eq("snapshot_date", snapshotDate)
      .lte("rank", 10)
      .order("rank", { ascending: true }),
    readStarsForDate(previousUtcDate(snapshotDate), false),
  ]);

  if (error) {
    throw new Error(`Unable to read the AI discovery ranking: ${error.message}`);
  }

  return {
    label: "AI Discovery Ranking",
    snapshotDate,
    projects: (rows ?? []).map((row) => toListItem(row, historicalStars)),
  };
}

export async function replaceDailyDiscoverySnapshots(
  snapshotDate: string,
  projects: RankedGitHubProject[],
) {
  const client = createSupabaseAdminClient();
  const { error: deleteError } = await client
    .from("ai_discovery_snapshots")
    .delete()
    .eq("snapshot_date", snapshotDate);

  if (deleteError) {
    throw new Error(`Unable to replace today's AI discovery snapshot: ${deleteError.message}`);
  }

  const records = projects.map((project) => ({
    snapshot_date: snapshotDate,
    repository_id: project.repositoryId,
    name: project.name,
    url: project.url,
    stars: project.stars,
    forks: project.forks,
    language: project.language,
    description: project.description,
    pushed_at: project.pushedAt,
    score: project.score,
    rank: project.rank,
  }));

  const { error: insertError } = await client.from("ai_discovery_snapshots").insert(records);

  if (insertError) {
    throw new Error(`Unable to save today's AI discovery snapshot: ${insertError.message}`);
  }
}
