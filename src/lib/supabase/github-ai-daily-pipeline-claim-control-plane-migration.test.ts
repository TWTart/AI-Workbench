import { readFileSync } from "node:fs";

import { describe, expect, expectTypeOf, it } from "vitest";

import type { Database, Json } from "@/lib/supabase/database.types";

const migration = readFileSync(
  new URL(
    "../../../supabase/migrations/202608130002_github_ai_daily_pipeline_claim_control_plane.sql",
    import.meta.url,
  ),
  "utf8",
);

type Functions = Database["public"]["Functions"];

describe("Task 2.2.2 Claim Control Plane migration", () => {
  it("adds only the seven fixed Claim RPCs", () => {
    const functionNames = [
      "acquire_github_ai_daily_pipeline_claim",
      "heartbeat_github_ai_daily_pipeline_claim",
      "complete_github_ai_daily_pipeline_claim",
      "fail_github_ai_daily_pipeline_claim",
      "mark_github_ai_daily_pipeline_claim_recovery_required",
      "recover_github_ai_daily_pipeline_claim_to_failed",
      "reclaim_github_ai_daily_pipeline_claim",
    ];

    for (const name of functionNames) {
      expect(migration).toContain(`function public.${name}(`);
    }

    expect(migration.match(/create or replace function/g)).toHaveLength(7);
    expect(migration).not.toMatch(/alter table/i);
    expect(migration).not.toMatch(/create table/i);
    expect(migration).not.toContain("github_ai_rankings");
    expect(migration).not.toContain("ai_discovery_snapshots");
  });

  it("uses fixed SECURITY DEFINER and empty search paths", () => {
    expect(migration.match(/security definer/g)).toHaveLength(7);
    expect(migration.match(/set search_path = ''/g)).toHaveLength(7);
    expect(migration).not.toMatch(/jsonb_set|json patch|generic update/i);
  });

  it("keeps browser execution revoked and grants Service Role RPC execution only", () => {
    expect(migration.match(/from public, anon, authenticated, service_role/g)).toHaveLength(7);
    expect(migration.match(/to service_role;/g)).toHaveLength(7);
    expect(migration).not.toMatch(
      /grant\s+(insert|update|delete|all)[\s\S]*github_ai_daily_pipeline_claims/i,
    );
    expect(migration).not.toMatch(/to (anon|authenticated);/i);
  });

  it("enforces Owner, daily identity, fixed lifecycle, and fencing in the RPCs", () => {
    expect(migration).toContain("from auth.users where id = p_owner_id");
    expect(migration).toContain("owner_id = p_owner_id");
    expect(migration).toContain(
      "fencing_generation <> p_expected_fencing_generation",
    );
    expect(migration).toContain("fencing_generation = fencing_generation + 1");
    expect(migration).toContain("attempt_count = attempt_count + 1");
    expect(migration).toContain("if claim_record.attempt_count >= 3 then");
    expect(migration).toContain("GITHUB_AI_CLAIM_STALE_FENCE");
    expect(migration).toContain("GITHUB_AI_CLAIM_RECOVERY_REQUIRED");
  });

  it("synchronizes all fixed RPC signatures to Database Types", () => {
    type Acquire = Functions["acquire_github_ai_daily_pipeline_claim"];
    type Heartbeat = Functions["heartbeat_github_ai_daily_pipeline_claim"];
    type Complete = Functions["complete_github_ai_daily_pipeline_claim"];
    type Fail = Functions["fail_github_ai_daily_pipeline_claim"];
    type MarkRecovery =
      Functions["mark_github_ai_daily_pipeline_claim_recovery_required"];
    type Recover =
      Functions["recover_github_ai_daily_pipeline_claim_to_failed"];
    type Reclaim = Functions["reclaim_github_ai_daily_pipeline_claim"];

    expectTypeOf<Acquire["Args"]>().toEqualTypeOf<{
      p_owner_id: string;
      p_scheduled_for: string;
      p_triggered_at: string;
      p_started_at: string;
    }>();
    expectTypeOf<Heartbeat["Args"]["p_expected_fencing_generation"]>().toEqualTypeOf<number>();
    expectTypeOf<Complete["Args"]["p_outcome"]>().toEqualTypeOf<string>();
    expectTypeOf<Complete["Args"]["p_failure_code"]>().toEqualTypeOf<
      string | null | undefined
    >();
    expectTypeOf<Fail["Returns"]>().toEqualTypeOf<Json>();
    expectTypeOf<MarkRecovery["Returns"]>().toEqualTypeOf<Json>();
    expectTypeOf<Recover["Returns"]>().toEqualTypeOf<Json>();
    expectTypeOf<Reclaim["Returns"]>().toEqualTypeOf<Json>();
  });
});
