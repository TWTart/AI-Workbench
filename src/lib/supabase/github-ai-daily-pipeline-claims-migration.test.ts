import { readFileSync } from "node:fs";

import { describe, expect, expectTypeOf, it } from "vitest";

import type { Database } from "@/lib/supabase/database.types";

const migration = readFileSync(
  new URL(
    "../../../supabase/migrations/202608130001_github_ai_daily_pipeline_claims.sql",
    import.meta.url,
  ),
  "utf8",
);

type ClaimTable =
  Database["public"]["Tables"]["github_ai_daily_pipeline_claims"];

type ExpectedClaimRow = {
  id: string;
  owner_id: string;
  scheduled_for: string;
  triggered_at: string;
  status: string;
  fencing_generation: number;
  attempt_count: number;
  started_at: string;
  recovery_required_at: string | null;
  finished_at: string | null;
  failure_code: string | null;
  failure_summary: string | null;
  created_at: string;
  updated_at: string;
};

type ExpectedClaimInsert = Pick<
  ExpectedClaimRow,
  "scheduled_for" | "triggered_at" | "started_at"
> &
  Partial<
    Omit<
      ExpectedClaimRow,
      "scheduled_for" | "triggered_at" | "started_at"
    >
  >;

describe("Task 2.2.2-P1 Scheduler Claim migration", () => {
  it("creates only the authorized Claim table without an RPC", () => {
    expect(migration).toMatch(
      /create table public\.github_ai_daily_pipeline_claims \(/,
    );
    expect(migration).not.toMatch(/create\s+(or\s+replace\s+)?function/i);
    expect(migration).not.toContain("github_ai_rankings");
    expect(migration).not.toContain("ai_discovery_snapshots");
    expect(migration).not.toContain("github_ai_ranking_snapshots");
    expect(migration).not.toContain("github_ai_analysis_manifests");
  });

  it("enforces Owner-scoped daily identity and an exact UTC slot", () => {
    expect(migration).toContain(
      "constraint github_ai_daily_pipeline_claims_owner_fkey",
    );
    expect(migration).toContain("references auth.users(id)");
    expect(migration).toContain(
      "constraint github_ai_daily_pipeline_claims_owner_scheduled_unique",
    );
    expect(migration).toContain("unique (owner_id, scheduled_for)");
    expect(migration).toContain(
      "constraint github_ai_daily_pipeline_claims_utc_slot_check",
    );
    expect(migration).toContain(
      "date_trunc('day', scheduled_for at time zone 'UTC') at time zone 'UTC'",
    );
  });

  it("freezes lifecycle, fencing, attempt, and timestamp invariants", () => {
    for (const status of [
      "running",
      "succeeded",
      "partial",
      "failed",
      "recovery_required",
    ]) {
      expect(migration).toContain(`'${status}'`);
    }

    expect(migration).toContain("check (fencing_generation >= 1)");
    expect(migration).toContain("check (attempt_count >= 1)");
    expect(migration).toContain(
      "constraint github_ai_daily_pipeline_claims_lifecycle_check",
    );
    expect(migration).toContain(
      "constraint github_ai_daily_pipeline_claims_failure_fields_check",
    );
    expect(migration).toContain(
      "constraint github_ai_daily_pipeline_claims_timestamp_order_check",
    );
  });

  it("adds the bounded operational indexes", () => {
    expect(migration).toContain(
      "github_ai_daily_pipeline_claims_owner_status_scheduled_idx",
    );
    expect(migration).toContain(
      "github_ai_daily_pipeline_claims_owner_active_idx",
    );
    expect(migration).toContain(
      "github_ai_daily_pipeline_claims_recovery_idx",
    );
  });

  it("keeps browser roles write-closed and grants Service Role readback only", () => {
    expect(migration).toContain(
      "alter table public.github_ai_daily_pipeline_claims enable row level security",
    );
    expect(migration).toContain(
      "from public, anon, authenticated, service_role",
    );
    expect(migration).toContain(
      "grant select on public.github_ai_daily_pipeline_claims to service_role",
    );
    expect(migration).not.toMatch(
      /grant\s+(insert|update|delete|all)[\s\S]*github_ai_daily_pipeline_claims/i,
    );
  });

  it("keeps Database Types synchronized with the Migration", () => {
    expectTypeOf<ClaimTable["Row"]>().toEqualTypeOf<ExpectedClaimRow>();
    expectTypeOf<ClaimTable["Insert"]>().toEqualTypeOf<ExpectedClaimInsert>();
    expectTypeOf<ClaimTable["Update"]>().toEqualTypeOf<
      Partial<ExpectedClaimRow>
    >();
    expectTypeOf<ClaimTable["Relationships"]>().toEqualTypeOf<[]>();
  });
});
