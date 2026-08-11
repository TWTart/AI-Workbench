import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, expectTypeOf, it } from "vitest";

import type { Database, Json } from "@/lib/supabase/database.types";

type Tables = Database["public"]["Tables"];
type Functions = Database["public"]["Functions"];

type ExpectedInsert<Row, Required extends keyof Row> = Pick<Row, Required> &
  Partial<Omit<Row, Required>>;

type RequiredKeys<Value> = {
  [Key in keyof Value]-?: Record<string, never> extends Pick<Value, Key> ? never : Key;
}[keyof Value];

type IsAny<Value> = 0 extends 1 & Value ? true : false;

type ExpectedRepositoryRow = {
  id: string;
  owner_id: string;
  github_repository_id: number;
  owner_login: string;
  repository_name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  github_topics: string[];
  license_spdx: string | null;
  is_archived: boolean;
  is_fork: boolean;
  github_created_at: string;
  github_updated_at: string;
  github_pushed_at: string | null;
  first_seen_at: string;
  last_seen_at: string;
  created_at: string;
  updated_at: string;
};

type ExpectedMetricRow = {
  id: string;
  owner_id: string;
  repository_id: string;
  observation_date: string;
  stars: number;
  forks: number;
  open_issues: number;
  observed_at: string;
};

type ExpectedCategoryRow = {
  id: string;
  owner_id: string;
  repository_id: string;
  category: string;
  is_primary: boolean;
  confidence: number;
  matched_signals: Json;
  taxonomy_version: string;
  classified_at: string;
};

type ExpectedRankingRow = {
  id: string;
  owner_id: string;
  ranking_date: string;
  category: string;
  repository_id: string;
  rank: number;
  score: number;
  score_breakdown: Json;
  algorithm_version: string;
  created_at: string;
};

type ExpectedIngestionRunRow = {
  id: string;
  owner_id: string;
  scheduled_for: string;
  status: string;
  started_at: string;
  finished_at: string | null;
  requests_count: number;
  candidates_count: number;
  unique_repositories_count: number;
  updated_repositories_count: number;
  ranked_repositories_count: number;
  rate_limit_remaining: number | null;
  rate_limit_reset_at: string | null;
  failure_code: string | null;
  failure_summary: string | null;
  created_at: string;
};

type ExpectedReplaceCategoriesArgs = {
  p_owner_id: string;
  p_repository_id: string;
  p_categories: Json;
};

type ExpectedPublishRankingsArgs = {
  p_owner_id: string;
  p_ranking_date: string;
  p_category: string;
  p_rankings: Json;
};

type ExpectedFinalizeManifestArgs = {
  p_owner_id: string;
  p_manifest_id: string;
  p_target_status: string;
  p_snapshot_payload: Json;
  p_manifest_payload: Json;
  p_finished_at: string;
  p_published_at?: string | null;
};

function verifyRpcCalls(
  client: SupabaseClient<Database>,
  categories: Json,
  rankings: Json,
) {
  client.rpc("replace_github_ai_repository_categories", {
    p_owner_id: "11111111-1111-4111-8111-111111111111",
    p_repository_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
    p_categories: categories,
  });
  client.rpc("publish_github_ai_rankings", {
    p_owner_id: "11111111-1111-4111-8111-111111111111",
    p_ranking_date: "2026-08-10",
    p_category: "ai-coding",
    p_rankings: rankings,
  });
  client.rpc("finalize_github_ai_analysis_manifest", {
    p_owner_id: "11111111-1111-4111-8111-111111111111",
    p_manifest_id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd1",
    p_target_status: "shadow_complete",
    p_snapshot_payload: rankings,
    p_manifest_payload: categories,
    p_finished_at: "2026-08-11T00:10:00.000Z",
  });
  client.rpc("fail_github_ai_analysis_manifest", {
    p_owner_id: "11111111-1111-4111-8111-111111111111",
    p_manifest_id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd1",
    p_failure_code: "GITHUB_AI_ANALYSIS_FAILED",
    p_failure_summary: "Analysis failed safely.",
    p_finished_at: "2026-08-11T00:10:00.000Z",
  });
  client.rpc("recover_github_ai_analysis_manifest", {
    p_owner_id: "11111111-1111-4111-8111-111111111111",
    p_manifest_id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd1",
    p_failure_summary: "Recovery required.",
    p_finished_at: "2026-08-11T00:10:00.000Z",
  });
  client.rpc("get_latest_published_github_ai_snapshot", {
    p_owner_id: "11111111-1111-4111-8111-111111111111",
    p_category: "ai-coding",
  });
}

describe("AI Intelligence Supabase database types", () => {
  it("exposes all five new tables with exact Row shapes", () => {
    expectTypeOf<Tables["github_ai_repositories"]["Row"]>().toEqualTypeOf<ExpectedRepositoryRow>();
    expectTypeOf<Tables["github_ai_repository_metrics"]["Row"]>().toEqualTypeOf<ExpectedMetricRow>();
    expectTypeOf<Tables["github_ai_repository_categories"]["Row"]>().toEqualTypeOf<ExpectedCategoryRow>();
    expectTypeOf<Tables["github_ai_rankings"]["Row"]>().toEqualTypeOf<ExpectedRankingRow>();
    expectTypeOf<Tables["github_ai_ingestion_runs"]["Row"]>().toEqualTypeOf<ExpectedIngestionRunRow>();

    expect([
      "github_ai_repositories",
      "github_ai_repository_metrics",
      "github_ai_repository_categories",
      "github_ai_rankings",
      "github_ai_ingestion_runs",
    ]).toHaveLength(5);
  });

  it("keeps required and default-backed Insert fields aligned with the migrations", () => {
    type RepositoryRequired =
      | "github_repository_id"
      | "owner_login"
      | "repository_name"
      | "full_name"
      | "html_url"
      | "github_created_at"
      | "github_updated_at";
    type MetricRequired = "repository_id" | "stars" | "forks" | "open_issues";
    type CategoryRequired = "repository_id" | "category" | "confidence" | "taxonomy_version";
    type RankingRequired =
      | "ranking_date"
      | "category"
      | "repository_id"
      | "rank"
      | "score"
      | "algorithm_version";
    type IngestionRunRequired = "scheduled_for" | "status" | "started_at";

    expectTypeOf<Tables["github_ai_repositories"]["Insert"]>().toEqualTypeOf<
      ExpectedInsert<ExpectedRepositoryRow, RepositoryRequired>
    >();
    expectTypeOf<Tables["github_ai_repository_metrics"]["Insert"]>().toEqualTypeOf<
      ExpectedInsert<ExpectedMetricRow, MetricRequired>
    >();
    expectTypeOf<Tables["github_ai_repository_categories"]["Insert"]>().toEqualTypeOf<
      ExpectedInsert<ExpectedCategoryRow, CategoryRequired>
    >();
    expectTypeOf<Tables["github_ai_rankings"]["Insert"]>().toEqualTypeOf<
      ExpectedInsert<ExpectedRankingRow, RankingRequired>
    >();
    expectTypeOf<Tables["github_ai_ingestion_runs"]["Insert"]>().toEqualTypeOf<
      ExpectedInsert<ExpectedIngestionRunRow, IngestionRunRequired>
    >();

    expectTypeOf<RequiredKeys<Tables["github_ai_repositories"]["Insert"]>>().toEqualTypeOf<RepositoryRequired>();
    expectTypeOf<RequiredKeys<Tables["github_ai_repository_metrics"]["Insert"]>>().toEqualTypeOf<MetricRequired>();
    expectTypeOf<RequiredKeys<Tables["github_ai_repository_categories"]["Insert"]>>().toEqualTypeOf<CategoryRequired>();
    expectTypeOf<RequiredKeys<Tables["github_ai_rankings"]["Insert"]>>().toEqualTypeOf<RankingRequired>();
    expectTypeOf<RequiredKeys<Tables["github_ai_ingestion_runs"]["Insert"]>>().toEqualTypeOf<IngestionRunRequired>();
  });

  it("keeps every Update field optional without changing field types", () => {
    expectTypeOf<Tables["github_ai_repositories"]["Update"]>().toEqualTypeOf<
      Partial<ExpectedRepositoryRow>
    >();
    expectTypeOf<Tables["github_ai_repository_metrics"]["Update"]>().toEqualTypeOf<
      Partial<ExpectedMetricRow>
    >();
    expectTypeOf<Tables["github_ai_repository_categories"]["Update"]>().toEqualTypeOf<
      Partial<ExpectedCategoryRow>
    >();
    expectTypeOf<Tables["github_ai_rankings"]["Update"]>().toEqualTypeOf<
      Partial<ExpectedRankingRow>
    >();
    expectTypeOf<Tables["github_ai_ingestion_runs"]["Update"]>().toEqualTypeOf<
      Partial<ExpectedIngestionRunRow>
    >();
  });

  it("maps JSON fields to Json without an unsafe escape hatch", () => {
    type MatchedSignals = Tables["github_ai_repository_categories"]["Row"]["matched_signals"];
    type ScoreBreakdown = Tables["github_ai_rankings"]["Row"]["score_breakdown"];

    expectTypeOf<MatchedSignals>().toEqualTypeOf<Json>();
    expectTypeOf<ScoreBreakdown>().toEqualTypeOf<Json>();
    expectTypeOf<IsAny<MatchedSignals>>().toEqualTypeOf<false>();
    expectTypeOf<IsAny<ScoreBreakdown>>().toEqualTypeOf<false>();
  });

  it("records the three composite repository foreign-key relationships", () => {
    type ExpectedMetricRelationship = [
      {
        foreignKeyName: "github_ai_repository_metrics_repository_owner_fk";
        columns: ["repository_id", "owner_id"];
        isOneToOne: false;
        referencedRelation: "github_ai_repositories";
        referencedColumns: ["id", "owner_id"];
      },
    ];
    type ExpectedCategoryRelationship = [
      {
        foreignKeyName: "github_ai_repository_categories_repository_owner_fk";
        columns: ["repository_id", "owner_id"];
        isOneToOne: false;
        referencedRelation: "github_ai_repositories";
        referencedColumns: ["id", "owner_id"];
      },
    ];
    type ExpectedRankingRelationship = [
      {
        foreignKeyName: "github_ai_rankings_repository_owner_fk";
        columns: ["repository_id", "owner_id"];
        isOneToOne: false;
        referencedRelation: "github_ai_repositories";
        referencedColumns: ["id", "owner_id"];
      },
    ];

    expectTypeOf<Tables["github_ai_repository_metrics"]["Relationships"]>().toEqualTypeOf<ExpectedMetricRelationship>();
    expectTypeOf<Tables["github_ai_repository_categories"]["Relationships"]>().toEqualTypeOf<ExpectedCategoryRelationship>();
    expectTypeOf<Tables["github_ai_rankings"]["Relationships"]>().toEqualTypeOf<ExpectedRankingRelationship>();
    expectTypeOf<Tables["github_ai_repositories"]["Relationships"]>().toEqualTypeOf<[]>();
    expectTypeOf<Tables["github_ai_ingestion_runs"]["Relationships"]>().toEqualTypeOf<[]>();
  });

  it("records database-enforced Owner-consistent source Run relationships", () => {
    type SnapshotRelationships =
      Tables["github_ai_ranking_snapshots"]["Relationships"];
    type ManifestRelationships =
      Tables["github_ai_analysis_manifests"]["Relationships"];

    type SnapshotOwnerRelationship = Extract<
      SnapshotRelationships[number],
      {
        foreignKeyName: "github_ai_ranking_snapshots_source_ingestion_run_owner_fk";
      }
    >;
    type ManifestOwnerRelationship = Extract<
      ManifestRelationships[number],
      {
        foreignKeyName: "github_ai_analysis_manifests_source_ingestion_run_owner_fk";
      }
    >;

    expectTypeOf<SnapshotOwnerRelationship["columns"]>().toEqualTypeOf<
      ["source_ingestion_run_id", "owner_id"]
    >();
    expectTypeOf<SnapshotOwnerRelationship["referencedColumns"]>().toEqualTypeOf<
      ["id", "owner_id"]
    >();
    expectTypeOf<ManifestOwnerRelationship["columns"]>().toEqualTypeOf<
      ["source_ingestion_run_id", "owner_id"]
    >();
    expectTypeOf<ManifestOwnerRelationship["referencedColumns"]>().toEqualTypeOf<
      ["id", "owner_id"]
    >();
  });

  it("preserves nullable, bigint, owner, date, and timestamp mappings", () => {
    expectTypeOf<ExpectedRepositoryRow["github_repository_id"]>().toEqualTypeOf<number>();
    expectTypeOf<ExpectedMetricRow["stars" | "forks" | "open_issues"]>().toEqualTypeOf<number>();
    expectTypeOf<ExpectedRepositoryRow[
      "description" | "language" | "license_spdx" | "github_pushed_at"
    ]>().toEqualTypeOf<string | null>();
    expectTypeOf<ExpectedIngestionRunRow[
      | "finished_at"
      | "rate_limit_reset_at"
      | "failure_code"
      | "failure_summary"
    ]>().toEqualTypeOf<string | null>();
    expectTypeOf<ExpectedIngestionRunRow["rate_limit_remaining"]>().toEqualTypeOf<
      number | null
    >();
    expectTypeOf<
      | ExpectedRepositoryRow["owner_id"]
      | ExpectedMetricRow["owner_id"]
      | ExpectedCategoryRow["owner_id"]
      | ExpectedRankingRow["owner_id"]
      | ExpectedIngestionRunRow["owner_id"]
    >().toEqualTypeOf<string>();
    expectTypeOf<ExpectedMetricRow["observation_date"]>().toEqualTypeOf<string>();
    expectTypeOf<ExpectedRankingRow["ranking_date"]>().toEqualTypeOf<string>();
    expectTypeOf<
      | ExpectedRepositoryRow["github_created_at" | "github_updated_at" | "created_at"]
      | ExpectedMetricRow["observed_at"]
      | ExpectedCategoryRow["classified_at"]
      | ExpectedIngestionRunRow["scheduled_for" | "started_at" | "created_at"]
    >().toEqualTypeOf<string>();
  });

  it("maps the atomic category replacement RPC from the migration", () => {
    type Function = Functions["replace_github_ai_repository_categories"];

    expectTypeOf<Function["Args"]>().toEqualTypeOf<ExpectedReplaceCategoriesArgs>();
    expectTypeOf<Function["Returns"]>().toEqualTypeOf<number>();
    expectTypeOf<Function["Args"]["p_owner_id"]>().toEqualTypeOf<string>();
    expectTypeOf<Function["Args"]["p_repository_id"]>().toEqualTypeOf<string>();
    expectTypeOf<Function["Args"]["p_categories"]>().toEqualTypeOf<Json>();
    expectTypeOf<IsAny<Function["Args"]["p_categories"]>>().toEqualTypeOf<false>();
  });

  it("maps the atomic ranking publication RPC from the migration", () => {
    type Function = Functions["publish_github_ai_rankings"];

    expectTypeOf<Function["Args"]>().toEqualTypeOf<ExpectedPublishRankingsArgs>();
    expectTypeOf<Function["Returns"]>().toEqualTypeOf<number>();
    expectTypeOf<Function["Args"]["p_owner_id"]>().toEqualTypeOf<string>();
    expectTypeOf<Function["Args"]["p_ranking_date"]>().toEqualTypeOf<string>();
    expectTypeOf<Function["Args"]["p_category"]>().toEqualTypeOf<string>();
    expectTypeOf<Function["Args"]["p_rankings"]>().toEqualTypeOf<Json>();
    expectTypeOf<IsAny<Function["Args"]["p_rankings"]>>().toEqualTypeOf<false>();
  });

  it("maps the H-4 Manifest lifecycle and Last Known Good RPCs", () => {
    type Finalize = Functions["finalize_github_ai_analysis_manifest"];
    type Fail = Functions["fail_github_ai_analysis_manifest"];
    type Recover = Functions["recover_github_ai_analysis_manifest"];
    type LastKnownGood =
      Functions["get_latest_published_github_ai_snapshot"];

    expectTypeOf<Finalize["Args"]>().toEqualTypeOf<ExpectedFinalizeManifestArgs>();
    expectTypeOf<Finalize["Returns"]>().toEqualTypeOf<Json>();
    expectTypeOf<Fail["Returns"]>().toEqualTypeOf<Json>();
    expectTypeOf<Recover["Returns"]>().toEqualTypeOf<Json>();
    expectTypeOf<LastKnownGood["Returns"]>().toEqualTypeOf<Json>();
    expectTypeOf<IsAny<Finalize["Args"]["p_snapshot_payload"]>>().toEqualTypeOf<false>();
    expectTypeOf<IsAny<Finalize["Args"]["p_manifest_payload"]>>().toEqualTypeOf<false>();
  });

  it("allows both RPC names and argument objects through the typed Supabase client", () => {
    expectTypeOf(verifyRpcCalls).toBeFunction();
  });
});
