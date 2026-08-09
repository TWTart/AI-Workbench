import "server-only";

import { getOwnerUserId } from "@/lib/auth/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Database, Json } from "@/lib/supabase/database.types";

type RankingInsert = Database["public"]["Tables"]["github_ai_rankings"]["Insert"];
type PublishRankingsFunction =
  Database["public"]["Functions"]["publish_github_ai_rankings"];

export type GithubRankingPersistenceInput = Required<
  Pick<
    RankingInsert,
    | "repository_id"
    | "rank"
    | "score"
    | "score_breakdown"
    | "algorithm_version"
  >
> &
  Pick<RankingInsert, "created_at">;

export class GithubRankingPersistenceError extends Error {
  constructor() {
    super("GitHub ranking persistence failed.");
    this.name = "GithubRankingPersistenceError";
  }
}

function toRankingPayload(
  rankings: readonly GithubRankingPersistenceInput[],
): Json {
  return rankings.map((ranking) => ({
    repository_id: ranking.repository_id,
    rank: ranking.rank,
    score: ranking.score,
    score_breakdown: ranking.score_breakdown,
    algorithm_version: ranking.algorithm_version,
    ...(ranking.created_at === undefined ? {} : { created_at: ranking.created_at }),
  }));
}

export async function publishGithubRanking(
  rankingDate: PublishRankingsFunction["Args"]["p_ranking_date"],
  category: PublishRankingsFunction["Args"]["p_category"],
  rankings: readonly GithubRankingPersistenceInput[],
): Promise<number> {
  const args: PublishRankingsFunction["Args"] = {
    p_owner_id: getOwnerUserId(),
    p_ranking_date: rankingDate,
    p_category: category,
    p_rankings: toRankingPayload(rankings),
  };
  const client = createSupabaseAdminClient();

  try {
    const { data, error } = await client.rpc("publish_github_ai_rankings", args);

    if (error || data === null) {
      throw new GithubRankingPersistenceError();
    }

    return data;
  } catch (error) {
    if (error instanceof GithubRankingPersistenceError) {
      throw error;
    }

    throw new GithubRankingPersistenceError();
  }
}
