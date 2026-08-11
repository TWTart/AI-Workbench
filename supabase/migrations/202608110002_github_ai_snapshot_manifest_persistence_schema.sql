-- AI Workbench: immutable GitHub AI ranking snapshots and analysis manifests
--
-- Task 2.1.3-H-1 creates schema only. No write RPC or application write
-- permission is introduced by this migration.

create table public.github_ai_ranking_snapshots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  source_ingestion_run_id uuid not null,
  snapshot_version text not null,
  semantic_contract_version text not null,
  search_profile_registry_version text not null,
  classifier_version text not null,
  taxonomy_version text not null,
  algorithm_version text not null,
  ranking_version text not null,
  weight_version text not null,
  score_breakdown_version text not null,
  input_digest text not null,
  snapshot_digest text not null,
  analysis_at timestamptz not null,
  analysis_date date not null,
  coverage_status text not null,
  publication_status text not null,
  candidate_count integer not null,
  snapshot_payload jsonb not null,
  created_at timestamptz not null default now(),
  constraint github_ai_ranking_snapshots_id_owner_unique
    unique (id, owner_id),
  constraint github_ai_ranking_snapshots_owner_input_digest_unique
    unique (owner_id, input_digest),
  constraint github_ai_ranking_snapshots_owner_snapshot_digest_unique
    unique (owner_id, snapshot_digest),
  constraint github_ai_ranking_snapshots_source_ingestion_run_id_fkey
    foreign key (source_ingestion_run_id)
    references public.github_ai_ingestion_runs(id)
    on delete restrict,
  constraint github_ai_ranking_snapshots_versions_check
    check (
      char_length(trim(snapshot_version)) between 1 and 200
      and char_length(trim(semantic_contract_version)) between 1 and 200
      and char_length(trim(search_profile_registry_version)) between 1 and 200
      and char_length(trim(classifier_version)) between 1 and 200
      and char_length(trim(taxonomy_version)) between 1 and 200
      and char_length(trim(algorithm_version)) between 1 and 200
      and char_length(trim(ranking_version)) between 1 and 200
      and char_length(trim(weight_version)) between 1 and 200
      and char_length(trim(score_breakdown_version)) between 1 and 200
    ),
  constraint github_ai_ranking_snapshots_digests_check
    check (
      input_digest ~ '^[a-f0-9]{64}$'
      and snapshot_digest ~ '^[a-f0-9]{64}$'
    ),
  constraint github_ai_ranking_snapshots_analysis_date_check
    check (analysis_date = (analysis_at at time zone 'UTC')::date),
  constraint github_ai_ranking_snapshots_coverage_publication_check
    check (
      (coverage_status = 'partial' and publication_status = 'shadow_only')
      or
      (
        coverage_status = 'complete'
        and publication_status in ('eligible', 'blocked')
      )
    ),
  constraint github_ai_ranking_snapshots_candidate_count_check
    check (candidate_count >= 0),
  constraint github_ai_ranking_snapshots_payload_check
    check (jsonb_typeof(snapshot_payload) = 'object')
);

create table public.github_ai_analysis_manifests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  source_ingestion_run_id uuid not null,
  snapshot_id uuid,
  mode text not null,
  lifecycle_status text not null,
  manifest_version text not null,
  semantic_contract_version text not null,
  search_profile_registry_version text not null,
  snapshot_version text not null,
  classifier_version text not null,
  taxonomy_version text not null,
  algorithm_version text not null,
  ranking_version text not null,
  weight_version text not null,
  score_breakdown_version text not null,
  input_digest text,
  snapshot_digest text,
  analysis_at timestamptz not null,
  analysis_date date not null,
  coverage_status text,
  publication_status text,
  manifest_payload jsonb,
  started_at timestamptz not null,
  finished_at timestamptz,
  published_at timestamptz,
  failure_code text,
  failure_summary text,
  created_at timestamptz not null default now(),
  constraint github_ai_analysis_manifests_id_owner_unique
    unique (id, owner_id),
  constraint github_ai_analysis_manifests_identity_unique
    unique (
      owner_id,
      source_ingestion_run_id,
      semantic_contract_version,
      taxonomy_version,
      algorithm_version
    ),
  constraint github_ai_analysis_manifests_source_ingestion_run_id_fkey
    foreign key (source_ingestion_run_id)
    references public.github_ai_ingestion_runs(id)
    on delete restrict,
  constraint github_ai_analysis_manifests_snapshot_owner_fk
    foreign key (snapshot_id, owner_id)
    references public.github_ai_ranking_snapshots(id, owner_id)
    on delete restrict,
  constraint github_ai_analysis_manifests_mode_check
    check (mode in ('publish', 'shadow')),
  constraint github_ai_analysis_manifests_lifecycle_status_check
    check (
      lifecycle_status in ('running', 'shadow_complete', 'published', 'failed')
    ),
  constraint github_ai_analysis_manifests_versions_check
    check (
      char_length(trim(manifest_version)) between 1 and 200
      and char_length(trim(semantic_contract_version)) between 1 and 200
      and char_length(trim(search_profile_registry_version)) between 1 and 200
      and char_length(trim(snapshot_version)) between 1 and 200
      and char_length(trim(classifier_version)) between 1 and 200
      and char_length(trim(taxonomy_version)) between 1 and 200
      and char_length(trim(algorithm_version)) between 1 and 200
      and char_length(trim(ranking_version)) between 1 and 200
      and char_length(trim(weight_version)) between 1 and 200
      and char_length(trim(score_breakdown_version)) between 1 and 200
    ),
  constraint github_ai_analysis_manifests_digests_check
    check (
      (input_digest is null or input_digest ~ '^[a-f0-9]{64}$')
      and
      (snapshot_digest is null or snapshot_digest ~ '^[a-f0-9]{64}$')
    ),
  constraint github_ai_analysis_manifests_analysis_date_check
    check (analysis_date = (analysis_at at time zone 'UTC')::date),
  constraint github_ai_analysis_manifests_coverage_publication_check
    check (
      (coverage_status is null and publication_status is null)
      or
      (coverage_status = 'partial' and publication_status = 'shadow_only')
      or
      (
        coverage_status = 'complete'
        and publication_status in ('eligible', 'blocked')
      )
    ),
  constraint github_ai_analysis_manifests_payload_check
    check (
      manifest_payload is null
      or jsonb_typeof(manifest_payload) = 'object'
    ),
  constraint github_ai_analysis_manifests_artifact_fields_check
    check (
      (
        snapshot_id is null
        and input_digest is null
        and snapshot_digest is null
        and coverage_status is null
        and publication_status is null
        and manifest_payload is null
      )
      or
      (
        snapshot_id is not null
        and input_digest is not null
        and snapshot_digest is not null
        and coverage_status is not null
        and publication_status is not null
        and manifest_payload is not null
      )
    ),
  constraint github_ai_analysis_manifests_failure_fields_check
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
  constraint github_ai_analysis_manifests_timestamp_order_check
    check (
      (finished_at is null or finished_at >= started_at)
      and
      (
        published_at is null
        or
        (
          finished_at is not null
          and published_at >= started_at
          and published_at <= finished_at
        )
      )
    ),
  constraint github_ai_analysis_manifests_lifecycle_invariant_check
    check (
      (
        lifecycle_status = 'running'
        and snapshot_id is null
        and finished_at is null
        and published_at is null
        and failure_code is null
        and failure_summary is null
      )
      or
      (
        lifecycle_status = 'shadow_complete'
        and mode = 'shadow'
        and snapshot_id is not null
        and finished_at is not null
        and published_at is null
        and failure_code is null
        and failure_summary is null
      )
      or
      (
        lifecycle_status = 'published'
        and mode = 'publish'
        and snapshot_id is not null
        and coverage_status = 'complete'
        and publication_status = 'eligible'
        and finished_at is not null
        and published_at is not null
        and failure_code is null
        and failure_summary is null
      )
      or
      (
        lifecycle_status = 'failed'
        and finished_at is not null
        and published_at is null
        and failure_code is not null
        and failure_summary is not null
      )
    )
);

create index github_ai_ranking_snapshots_owner_analysis_idx
  on public.github_ai_ranking_snapshots (owner_id, analysis_at desc);

create index github_ai_ranking_snapshots_owner_source_run_idx
  on public.github_ai_ranking_snapshots (owner_id, source_ingestion_run_id);

create index github_ai_analysis_manifests_owner_status_analysis_idx
  on public.github_ai_analysis_manifests (
    owner_id,
    lifecycle_status,
    analysis_at desc
  );

create index github_ai_analysis_manifests_owner_source_run_idx
  on public.github_ai_analysis_manifests (owner_id, source_ingestion_run_id);

create index github_ai_analysis_manifests_owner_running_idx
  on public.github_ai_analysis_manifests (owner_id, started_at)
  where lifecycle_status = 'running';

create index github_ai_analysis_manifests_last_known_good_idx
  on public.github_ai_analysis_manifests (
    owner_id,
    analysis_at desc,
    published_at desc,
    id desc
  )
  where lifecycle_status = 'published';

create index github_ai_analysis_manifests_owner_publication_date_idx
  on public.github_ai_analysis_manifests (
    owner_id,
    analysis_date,
    snapshot_digest
  )
  where lifecycle_status = 'published';

alter table public.github_ai_ranking_snapshots enable row level security;
alter table public.github_ai_analysis_manifests enable row level security;

create policy "Owner reads own GitHub AI ranking snapshots"
  on public.github_ai_ranking_snapshots
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy "Owner reads own GitHub AI analysis manifests"
  on public.github_ai_analysis_manifests
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

revoke all on public.github_ai_ranking_snapshots from anon, authenticated;
revoke all on public.github_ai_analysis_manifests from anon, authenticated;

grant select on public.github_ai_ranking_snapshots to authenticated;
grant select on public.github_ai_analysis_manifests to authenticated;
grant select on public.github_ai_ranking_snapshots to service_role;
grant select on public.github_ai_analysis_manifests to service_role;

comment on table public.github_ai_ranking_snapshots is
  'Owner-scoped immutable GitHub AI ranking Snapshot artifacts. Writes remain disabled until a separately authorized persistence transaction is introduced.';

comment on table public.github_ai_analysis_manifests is
  'Owner-scoped GitHub AI analysis and publication lifecycle history. Writes remain disabled until separately authorized lifecycle RPCs are introduced.';
