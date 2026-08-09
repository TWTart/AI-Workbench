import "server-only";

import { getOwnerUserId } from "@/lib/auth/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";

type MetricsTable = Database["public"]["Tables"]["github_ai_repository_metrics"];
type MetricsInsert = MetricsTable["Insert"];

export type GithubMetricsPersistenceInput = Required<
  Pick<
    MetricsInsert,
    | "repository_id"
    | "observation_date"
    | "stars"
    | "forks"
    | "open_issues"
    | "observed_at"
  >
>;

export class GithubMetricsPersistenceError extends Error {
  constructor() {
    super("GitHub repository metrics persistence failed.");
    this.name = "GithubMetricsPersistenceError";
  }
}

const metricsConflictTarget = "owner_id,repository_id,observation_date";

function toMetricsInsert(
  input: GithubMetricsPersistenceInput,
  ownerId: string,
): MetricsInsert {
  return {
    owner_id: ownerId,
    repository_id: input.repository_id,
    observation_date: input.observation_date,
    stars: input.stars,
    forks: input.forks,
    open_issues: input.open_issues,
    observed_at: input.observed_at,
  };
}

export async function upsertGithubRepositoryMetrics(
  inputs: readonly GithubMetricsPersistenceInput[],
): Promise<MetricsTable["Row"][]> {
  if (inputs.length === 0) {
    return [];
  }

  const ownerId = getOwnerUserId();
  const client = createSupabaseAdminClient();
  const uniqueInputs = [
    ...new Map(
      inputs.map((input) => [
        `${input.repository_id}:${input.observation_date}`,
        input,
      ]),
    ).values(),
  ];
  const records = uniqueInputs.map((input) => toMetricsInsert(input, ownerId));

  try {
    const { data, error } = await client
      .from("github_ai_repository_metrics")
      .upsert(records, {
        onConflict: metricsConflictTarget,
        defaultToNull: false,
      })
      .select("*");

    if (error || !data) {
      throw new GithubMetricsPersistenceError();
    }

    return data;
  } catch (error) {
    if (error instanceof GithubMetricsPersistenceError) {
      throw error;
    }

    throw new GithubMetricsPersistenceError();
  }
}

export async function upsertGithubRepositoryMetric(
  input: GithubMetricsPersistenceInput,
): Promise<MetricsTable["Row"]> {
  const [metric] = await upsertGithubRepositoryMetrics([input]);

  if (!metric) {
    throw new GithubMetricsPersistenceError();
  }

  return metric;
}
