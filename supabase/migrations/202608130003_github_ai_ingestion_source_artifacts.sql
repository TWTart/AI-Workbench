-- AI Workbench: Task 2.2.3 immutable GitHub source artifacts
--
-- This forward-only migration adds the Owner-scoped durable handoff for the
-- trusted GitHub Source Adapter envelope. It does not alter any frozen table,
-- RPC, ingestion lifecycle, Snapshot, Manifest, or publication contract.

create table public.github_ai_ingestion_source_artifacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  execution_claim_id uuid not null,
  artifact_version text not null,
  source_identifier text not null,
  source_version text not null,
  registry_version text not null,
  collected_at timestamptz not null,
  coverage_status text not null,
  candidate_count integer not null,
  payload_digest text not null,
  acquisition_metadata jsonb not null,
  artifact_payload jsonb not null,
  created_at timestamptz not null default now(),
  constraint github_ai_ingestion_source_artifacts_owner_fkey
    foreign key (owner_id)
    references auth.users(id)
    on delete cascade,
  constraint github_ai_ingestion_source_artifacts_execution_claim_owner_fk
    foreign key (execution_claim_id, owner_id)
    references public.github_ai_daily_pipeline_claims(id, owner_id)
    on delete restrict,
  constraint github_ai_ingestion_source_artifacts_id_owner_unique
    unique (id, owner_id),
  constraint github_ai_ingestion_source_artifacts_owner_execution_unique
    unique (owner_id, execution_claim_id),
  constraint github_ai_ingestion_source_artifacts_owner_digest_unique
    unique (owner_id, payload_digest),
  constraint github_ai_ingestion_source_artifacts_versions_check
    check (
      char_length(trim(artifact_version)) between 1 and 200
      and char_length(trim(source_version)) between 1 and 200
      and char_length(trim(registry_version)) between 1 and 200
    ),
  constraint github_ai_ingestion_source_artifacts_source_check
    check (source_identifier = 'github-api'),
  constraint github_ai_ingestion_source_artifacts_coverage_check
    check (coverage_status in ('complete', 'partial')),
  constraint github_ai_ingestion_source_artifacts_candidate_count_check
    check (candidate_count >= 0),
  constraint github_ai_ingestion_source_artifacts_digest_check
    check (payload_digest ~ '^[a-f0-9]{64}$'),
  constraint github_ai_ingestion_source_artifacts_metadata_check
    check (jsonb_typeof(acquisition_metadata) = 'object'),
  constraint github_ai_ingestion_source_artifacts_payload_check
    check (
      jsonb_typeof(artifact_payload) = 'object'
      and pg_column_size(artifact_payload) <= 16777216
    ),
  constraint github_ai_ingestion_source_artifacts_payload_consistency_check
    check (
      artifact_payload ->> 'artifactVersion' = artifact_version
      and artifact_payload ->> 'sourceIdentifier' = source_identifier
      and artifact_payload ->> 'sourceVersion' = source_version
      and artifact_payload ->> 'registryVersion' = registry_version
      and (artifact_payload ->> 'collectedAt')::timestamptz = collected_at
      and artifact_payload ->> 'executionContextReference' =
        execution_claim_id::text
      and artifact_payload -> 'acquisitionMetadata' = acquisition_metadata
      and acquisition_metadata ->> 'coverageStatus' = coverage_status
      and jsonb_typeof(artifact_payload -> 'candidates') = 'array'
      and jsonb_array_length(artifact_payload -> 'candidates') =
        candidate_count
    )
);

create index github_ai_ingestion_source_artifacts_owner_collected_idx
  on public.github_ai_ingestion_source_artifacts (
    owner_id,
    collected_at desc,
    id desc
  );

create index github_ai_ingestion_source_artifacts_owner_source_version_idx
  on public.github_ai_ingestion_source_artifacts (
    owner_id,
    source_identifier,
    source_version,
    collected_at desc
  );

alter table public.github_ai_ingestion_source_artifacts
  enable row level security;

revoke all on public.github_ai_ingestion_source_artifacts
  from public, anon, authenticated, service_role;

grant select, insert on public.github_ai_ingestion_source_artifacts
  to service_role;

comment on table public.github_ai_ingestion_source_artifacts is
  'Owner-scoped immutable evidence from the trusted GitHub Source Adapter. Service Role may insert and read; update and delete remain unavailable.';
