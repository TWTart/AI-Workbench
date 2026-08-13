-- AI Workbench: Task 2.2.2-P1 Scheduler daily execution claims
--
-- This forward-only migration adds the Owner-scoped claim ledger and its
-- fail-closed read boundary. Atomic claim, lifecycle, recovery RPCs, and
-- Scheduler Runtime remain unavailable until separately authorized.

create table public.github_ai_daily_pipeline_claims (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  scheduled_for timestamptz not null,
  triggered_at timestamptz not null,
  status text not null default 'running',
  fencing_generation bigint not null default 1,
  attempt_count integer not null default 1,
  started_at timestamptz not null,
  recovery_required_at timestamptz,
  finished_at timestamptz,
  failure_code text,
  failure_summary text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint github_ai_daily_pipeline_claims_owner_fkey
    foreign key (owner_id)
    references auth.users(id)
    on delete cascade,
  constraint github_ai_daily_pipeline_claims_id_owner_unique
    unique (id, owner_id),
  constraint github_ai_daily_pipeline_claims_owner_scheduled_unique
    unique (owner_id, scheduled_for),
  constraint github_ai_daily_pipeline_claims_utc_slot_check
    check (
      scheduled_for =
        date_trunc('day', scheduled_for at time zone 'UTC') at time zone 'UTC'
    ),
  constraint github_ai_daily_pipeline_claims_status_check
    check (
      status in (
        'running',
        'succeeded',
        'partial',
        'failed',
        'recovery_required'
      )
    ),
  constraint github_ai_daily_pipeline_claims_fencing_check
    check (fencing_generation >= 1),
  constraint github_ai_daily_pipeline_claims_attempt_count_check
    check (attempt_count >= 1),
  constraint github_ai_daily_pipeline_claims_timestamp_order_check
    check (
      triggered_at >= scheduled_for
      and started_at >= scheduled_for
      and (finished_at is null or finished_at >= started_at)
      and (
        recovery_required_at is null
        or recovery_required_at >= started_at
      )
      and updated_at >= created_at
    ),
  constraint github_ai_daily_pipeline_claims_failure_fields_check
    check (
      (
        failure_code is null
        and failure_summary is null
      )
      or
      (
        char_length(trim(failure_code)) between 1 and 100
        and char_length(trim(failure_summary)) between 1 and 500
      )
    ),
  constraint github_ai_daily_pipeline_claims_lifecycle_check
    check (
      (
        status = 'running'
        and finished_at is null
        and recovery_required_at is null
        and failure_code is null
        and failure_summary is null
      )
      or
      (
        status = 'succeeded'
        and finished_at is not null
        and recovery_required_at is null
        and failure_code is null
        and failure_summary is null
      )
      or
      (
        status = 'partial'
        and finished_at is not null
        and recovery_required_at is null
      )
      or
      (
        status = 'failed'
        and finished_at is not null
        and recovery_required_at is null
        and failure_code is not null
        and failure_summary is not null
      )
      or
      (
        status = 'recovery_required'
        and finished_at is null
        and recovery_required_at is not null
        and failure_code is not null
        and failure_summary is not null
      )
    )
);

create index github_ai_daily_pipeline_claims_owner_status_scheduled_idx
  on public.github_ai_daily_pipeline_claims (
    owner_id,
    status,
    scheduled_for desc
  );

create index github_ai_daily_pipeline_claims_owner_active_idx
  on public.github_ai_daily_pipeline_claims (owner_id, scheduled_for asc)
  where status in ('running', 'recovery_required');

create index github_ai_daily_pipeline_claims_recovery_idx
  on public.github_ai_daily_pipeline_claims (updated_at asc)
  where status = 'recovery_required';

alter table public.github_ai_daily_pipeline_claims enable row level security;

revoke all on public.github_ai_daily_pipeline_claims
  from public, anon, authenticated, service_role;

grant select on public.github_ai_daily_pipeline_claims to service_role;

comment on table public.github_ai_daily_pipeline_claims is
  'Owner-scoped daily Scheduler execution claims. Service Role readback is allowed; writes remain disabled until separately authorized atomic claim RPCs are introduced.';
