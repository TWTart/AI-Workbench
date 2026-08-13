import { readFileSync } from "node:fs";

import { describe, expect, expectTypeOf, it } from "vitest";

import type { Database, Json } from "@/lib/supabase/database.types";

const migration = readFileSync(
  new URL(
    "../../../supabase/migrations/202608130003_github_ai_ingestion_source_artifacts.sql",
    import.meta.url,
  ),
  "utf8",
);

type ArtifactTable =
  Database["public"]["Tables"]["github_ai_ingestion_source_artifacts"];

type ExpectedArtifactRow = {
  id: string;
  owner_id: string;
  execution_claim_id: string;
  artifact_version: string;
  source_identifier: string;
  source_version: string;
  registry_version: string;
  collected_at: string;
  coverage_status: string;
  candidate_count: number;
  payload_digest: string;
  acquisition_metadata: Json;
  artifact_payload: Json;
  created_at: string;
};

type RequiredArtifactFields =
  | "execution_claim_id"
  | "artifact_version"
  | "source_identifier"
  | "source_version"
  | "registry_version"
  | "collected_at"
  | "coverage_status"
  | "candidate_count"
  | "payload_digest"
  | "acquisition_metadata"
  | "artifact_payload";

type ExpectedArtifactInsert = Pick<
  ExpectedArtifactRow,
  RequiredArtifactFields
> &
  Partial<Omit<ExpectedArtifactRow, RequiredArtifactFields>>;

describe("Task 2.2.3 Source Artifact migration", () => {
  it("adds only the authorized immutable Source Artifact table", () => {
    expect(migration).toContain(
      "create table public.github_ai_ingestion_source_artifacts (",
    );
    expect(migration).not.toMatch(/create\s+(or\s+replace\s+)?function/i);
    expect(migration).not.toMatch(/alter table public\.github_ai_(?!ingestion_source_artifacts)/i);
    expect(migration).not.toContain("github_ai_rankings");
    expect(migration).not.toContain("ai_discovery_snapshots");
    expect(migration).not.toContain("github_ai_ranking_snapshots");
    expect(migration).not.toContain("github_ai_analysis_manifests");
  });

  it("enforces Owner-consistent execution identity and immutable idempotency", () => {
    expect(migration).toContain(
      "constraint github_ai_ingestion_source_artifacts_execution_claim_owner_fk",
    );
    expect(migration).toContain(
      "foreign key (execution_claim_id, owner_id)",
    );
    expect(migration).toContain(
      "references public.github_ai_daily_pipeline_claims(id, owner_id)",
    );
    expect(migration).toContain("unique (owner_id, execution_claim_id)");
    expect(migration).toContain("unique (owner_id, payload_digest)");
    expect(migration).toContain("on delete restrict");
  });

  it("bounds source, versions, digest, coverage, payload shape, and capacity", () => {
    expect(migration).toContain("source_identifier = 'github-api'");
    expect(migration).toContain("coverage_status in ('complete', 'partial')");
    expect(migration).toContain("payload_digest ~ '^[a-f0-9]{64}$'");
    expect(migration).toContain(
      "jsonb_typeof(acquisition_metadata) = 'object'",
    );
    expect(migration).toContain("jsonb_typeof(artifact_payload) = 'object'");
    expect(migration).toContain(
      "pg_column_size(artifact_payload) <= 16777216",
    );
    expect(migration).toContain(
      "constraint github_ai_ingestion_source_artifacts_payload_consistency_check",
    );
    expect(migration).toContain(
      "artifact_payload ->> 'executionContextReference'",
    );
    expect(migration).toContain(
      "artifact_payload -> 'acquisitionMetadata' = acquisition_metadata",
    );
    expect(migration).toContain(
      "jsonb_array_length(artifact_payload -> 'candidates')",
    );
  });

  it("keeps browser roles closed and grants Service Role immutable create/read only", () => {
    expect(migration).toContain(
      "alter table public.github_ai_ingestion_source_artifacts",
    );
    expect(migration).toContain("enable row level security");
    expect(migration).toContain(
      "from public, anon, authenticated, service_role",
    );
    expect(migration).toContain(
      "grant select, insert on public.github_ai_ingestion_source_artifacts",
    );
    expect(migration).not.toMatch(
      /grant\s+(update|delete|all)[\s\S]*github_ai_ingestion_source_artifacts/i,
    );
    expect(migration).not.toMatch(/create policy/i);
  });

  it("synchronizes the new Schema and relationship to Database Types", () => {
    expectTypeOf<ArtifactTable["Row"]>().toEqualTypeOf<ExpectedArtifactRow>();
    expectTypeOf<ArtifactTable["Insert"]>().toEqualTypeOf<
      ExpectedArtifactInsert
    >();
    expectTypeOf<ArtifactTable["Update"]>().toEqualTypeOf<
      Partial<ExpectedArtifactRow>
    >();
    expectTypeOf<ArtifactTable["Relationships"]>().toEqualTypeOf<
      [
        {
          foreignKeyName: "github_ai_ingestion_source_artifacts_execution_claim_owner_fk";
          columns: ["execution_claim_id", "owner_id"];
          isOneToOne: true;
          referencedRelation: "github_ai_daily_pipeline_claims";
          referencedColumns: ["id", "owner_id"];
        },
      ]
    >();
  });
});
