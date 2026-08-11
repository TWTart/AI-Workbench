-- AI Workbench: Task 2.1.3-H-4 Manifest lifecycle transactions
--
-- Snapshot artifacts remain immutable. Manifest lifecycle writes are confined
-- to fixed SECURITY DEFINER RPCs with an empty search_path and Service Role
-- execution only. Browser roles receive no write or execute capability.

alter table public.github_ai_ranking_snapshots
  add constraint github_ai_ranking_snapshots_payload_size_check
  check (pg_catalog.octet_length(snapshot_payload::text) <= 33554432);

alter table public.github_ai_analysis_manifests
  add constraint github_ai_analysis_manifests_payload_size_check
  check (
    manifest_payload is null
    or pg_catalog.octet_length(manifest_payload::text) <= 16384
  );

create or replace function public.finalize_github_ai_analysis_manifest(
  p_owner_id uuid,
  p_manifest_id uuid,
  p_target_status text,
  p_snapshot_payload jsonb,
  p_manifest_payload jsonb,
  p_finished_at timestamptz,
  p_published_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  manifest_record public.github_ai_analysis_manifests%rowtype;
  snapshot_record public.github_ai_ranking_snapshots%rowtype;
  candidate_count_value integer;
  snapshot_analysis_at timestamptz;
  snapshot_analysis_date date;
  snapshot_digest_value text;
  input_digest_value text;
  coverage_value text;
  publication_value text;
begin
  if p_owner_id is null
    or p_manifest_id is null
    or p_target_status not in ('shadow_complete', 'published')
    or p_snapshot_payload is null
    or pg_catalog.jsonb_typeof(p_snapshot_payload) <> 'object'
    or p_manifest_payload is null
    or pg_catalog.jsonb_typeof(p_manifest_payload) <> 'object'
    or p_finished_at is null
    or pg_catalog.octet_length(p_snapshot_payload::text) > 33554432
    or pg_catalog.octet_length(p_manifest_payload::text) > 16384
  then
    raise exception 'GITHUB_AI_INVALID_INPUT' using errcode = '22023';
  end if;

  select *
  into manifest_record
  from public.github_ai_analysis_manifests
  where id = p_manifest_id
    and owner_id = p_owner_id
  for update;

  if not found then
    if exists (
      select 1
      from public.github_ai_analysis_manifests
      where id = p_manifest_id
    ) then
      raise exception 'GITHUB_AI_OWNER_MISMATCH' using errcode = '42501';
    end if;

    raise exception 'GITHUB_AI_INVALID_INPUT' using errcode = '22023';
  end if;

  snapshot_digest_value := p_snapshot_payload->>'snapshotDigest';
  input_digest_value := p_snapshot_payload->>'inputDigest';
  coverage_value := p_snapshot_payload->>'coverageStatus';
  publication_value := p_snapshot_payload#>>'{publicationEligibility,status}';

  if snapshot_digest_value is null
    or snapshot_digest_value !~ '^[a-f0-9]{64}$'
    or input_digest_value is null
    or input_digest_value !~ '^[a-f0-9]{64}$'
    or (p_snapshot_payload->>'candidateCount') !~ '^[0-9]+$'
    or coverage_value not in ('complete', 'partial')
    or publication_value not in ('eligible', 'shadow_only', 'blocked')
  then
    raise exception 'GITHUB_AI_INVALID_INPUT' using errcode = '22023';
  end if;

  candidate_count_value := (p_snapshot_payload->>'candidateCount')::integer;
  snapshot_analysis_at := (p_snapshot_payload->>'analysisAt')::timestamptz;
  snapshot_analysis_date := (p_snapshot_payload->>'analysisDate')::date;

  if snapshot_analysis_date <> (snapshot_analysis_at at time zone 'UTC')::date
    or p_finished_at < manifest_record.started_at
    or (p_target_status = 'shadow_complete' and p_published_at is not null)
    or (
      p_target_status = 'published'
      and (
        p_published_at is null
        or p_published_at < manifest_record.started_at
        or p_published_at > p_finished_at
      )
    )
  then
    raise exception 'GITHUB_AI_INVALID_INPUT' using errcode = '22023';
  end if;

  if manifest_record.lifecycle_status = p_target_status then
    if manifest_record.snapshot_digest = snapshot_digest_value
      and manifest_record.input_digest = input_digest_value
      and manifest_record.manifest_payload = p_manifest_payload
      and manifest_record.coverage_status = coverage_value
      and manifest_record.publication_status = publication_value
      and manifest_record.snapshot_id is not null
      and manifest_record.finished_at is not null
      and (
        p_target_status = 'shadow_complete'
        or manifest_record.published_at is not null
      )
    then
      return pg_catalog.to_jsonb(manifest_record);
    end if;

    raise exception 'GITHUB_AI_SNAPSHOT_MANIFEST_MISMATCH'
      using errcode = '23514';
  end if;

  if manifest_record.lifecycle_status <> 'running' then
    raise exception 'GITHUB_AI_INVALID_TRANSITION' using errcode = '23514';
  end if;

  if (p_target_status = 'shadow_complete' and manifest_record.mode <> 'shadow')
    or (p_target_status = 'published' and manifest_record.mode <> 'publish')
    or (p_target_status = 'published' and coverage_value <> 'complete')
    or (p_target_status = 'published' and publication_value <> 'eligible')
    or (coverage_value = 'partial' and publication_value <> 'shadow_only')
    or (coverage_value = 'complete' and publication_value not in ('eligible', 'blocked'))
  then
    raise exception 'GITHUB_AI_INVALID_TRANSITION' using errcode = '23514';
  end if;

  if not exists (
    select 1
    from public.github_ai_ingestion_runs
    where id = manifest_record.source_ingestion_run_id
      and owner_id = p_owner_id
      and finished_at is not null
      and scheduled_for = manifest_record.analysis_at
      and (
        (coverage_value = 'complete' and status = 'succeeded')
        or (coverage_value = 'partial' and status = 'partial')
      )
  ) then
    raise exception 'GITHUB_AI_OWNER_MISMATCH' using errcode = '42501';
  end if;

  if manifest_record.analysis_at <> snapshot_analysis_at
    or manifest_record.analysis_date <> snapshot_analysis_date
    or manifest_record.manifest_version <> p_manifest_payload->>'manifestVersion'
    or manifest_record.semantic_contract_version <> p_manifest_payload->>'semanticContractVersion'
    or manifest_record.search_profile_registry_version <> p_manifest_payload->>'searchProfileRegistryVersion'
    or manifest_record.snapshot_version <> p_manifest_payload->>'snapshotVersion'
    or manifest_record.classifier_version <> p_manifest_payload->>'classifierVersion'
    or manifest_record.taxonomy_version <> p_manifest_payload->>'taxonomyVersion'
    or manifest_record.algorithm_version <> p_manifest_payload->>'algorithmVersion'
    or manifest_record.ranking_version <> p_manifest_payload->>'rankingVersion'
    or manifest_record.weight_version <> p_manifest_payload->>'weightVersion'
    or manifest_record.score_breakdown_version <> p_manifest_payload->>'scoreBreakdownVersion'
    or snapshot_digest_value <> p_manifest_payload->>'snapshotDigest'
    or input_digest_value <> p_manifest_payload->>'inputDigest'
    or snapshot_analysis_at <> (p_manifest_payload->>'analysisAt')::timestamptz
    or snapshot_analysis_date <> (p_manifest_payload->>'analysisDate')::date
    or coverage_value <> p_manifest_payload->>'coverageStatus'
    or publication_value <> p_manifest_payload->>'publicationStatus'
    or manifest_record.snapshot_version <> p_snapshot_payload->>'snapshotVersion'
    or manifest_record.semantic_contract_version <> p_snapshot_payload->>'semanticContractVersion'
    or manifest_record.search_profile_registry_version <> p_snapshot_payload->>'searchProfileRegistryVersion'
    or manifest_record.classifier_version <> p_snapshot_payload->>'classifierVersion'
    or manifest_record.taxonomy_version <> p_snapshot_payload->>'taxonomyVersion'
    or manifest_record.algorithm_version <> p_snapshot_payload->>'algorithmVersion'
    or manifest_record.ranking_version <> p_snapshot_payload->>'algorithmVersion'
    or manifest_record.weight_version <> p_snapshot_payload->>'weightVersion'
    or manifest_record.score_breakdown_version <> p_snapshot_payload->>'scoreBreakdownVersion'
  then
    raise exception 'GITHUB_AI_SNAPSHOT_MANIFEST_MISMATCH'
      using errcode = '23514';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      p_owner_id::text || ':snapshot:' || snapshot_digest_value,
      0
    )
  );

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      p_owner_id::text || ':input:' || input_digest_value,
      0
    )
  );

  if p_target_status = 'published' then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(
        p_owner_id::text || ':publication:' || snapshot_analysis_date::text,
        0
      )
    );

    if exists (
      select 1
      from public.github_ai_analysis_manifests
      where owner_id = p_owner_id
        and lifecycle_status = 'published'
        and analysis_date = snapshot_analysis_date
        and snapshot_digest <> snapshot_digest_value
    ) then
      raise exception 'GITHUB_AI_SAME_DAY_DIFFERENT_DIGEST'
        using errcode = '23505';
    end if;
  end if;

  select *
  into snapshot_record
  from public.github_ai_ranking_snapshots
  where owner_id = p_owner_id
    and snapshot_digest = snapshot_digest_value;

  if found then
    if snapshot_record.source_ingestion_run_id <> manifest_record.source_ingestion_run_id
      or snapshot_record.input_digest <> input_digest_value
      or snapshot_record.analysis_at <> snapshot_analysis_at
      or snapshot_record.analysis_date <> snapshot_analysis_date
      or snapshot_record.coverage_status <> coverage_value
      or snapshot_record.publication_status <> publication_value
      or snapshot_record.snapshot_payload <> p_snapshot_payload
    then
      raise exception 'GITHUB_AI_DIGEST_CONFLICT' using errcode = '23505';
    end if;
  else
    if exists (
      select 1
      from public.github_ai_ranking_snapshots
      where owner_id = p_owner_id
        and input_digest = input_digest_value
    ) then
      raise exception 'GITHUB_AI_DIGEST_CONFLICT' using errcode = '23505';
    end if;

    insert into public.github_ai_ranking_snapshots (
      owner_id,
      source_ingestion_run_id,
      snapshot_version,
      semantic_contract_version,
      search_profile_registry_version,
      classifier_version,
      taxonomy_version,
      algorithm_version,
      ranking_version,
      weight_version,
      score_breakdown_version,
      input_digest,
      snapshot_digest,
      analysis_at,
      analysis_date,
      coverage_status,
      publication_status,
      candidate_count,
      snapshot_payload
    ) values (
      p_owner_id,
      manifest_record.source_ingestion_run_id,
      p_snapshot_payload->>'snapshotVersion',
      p_snapshot_payload->>'semanticContractVersion',
      p_snapshot_payload->>'searchProfileRegistryVersion',
      p_snapshot_payload->>'classifierVersion',
      p_snapshot_payload->>'taxonomyVersion',
      p_snapshot_payload->>'algorithmVersion',
      p_snapshot_payload->>'algorithmVersion',
      p_snapshot_payload->>'weightVersion',
      p_snapshot_payload->>'scoreBreakdownVersion',
      input_digest_value,
      snapshot_digest_value,
      snapshot_analysis_at,
      snapshot_analysis_date,
      coverage_value,
      publication_value,
      candidate_count_value,
      p_snapshot_payload
    )
    returning * into snapshot_record;
  end if;

  update public.github_ai_analysis_manifests
  set snapshot_id = snapshot_record.id,
      lifecycle_status = p_target_status,
      input_digest = input_digest_value,
      snapshot_digest = snapshot_digest_value,
      coverage_status = coverage_value,
      publication_status = publication_value,
      manifest_payload = p_manifest_payload,
      finished_at = p_finished_at,
      published_at = p_published_at,
      failure_code = null,
      failure_summary = null
  where id = p_manifest_id
    and owner_id = p_owner_id
    and lifecycle_status = 'running'
  returning * into manifest_record;

  if not found then
    raise exception 'GITHUB_AI_TRANSACTION_FAILED' using errcode = '40001';
  end if;

  return pg_catalog.to_jsonb(manifest_record);
end;
$$;

create or replace function public.fail_github_ai_analysis_manifest(
  p_owner_id uuid,
  p_manifest_id uuid,
  p_failure_code text,
  p_failure_summary text,
  p_finished_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  manifest_record public.github_ai_analysis_manifests%rowtype;
begin
  if p_owner_id is null
    or p_manifest_id is null
    or p_failure_code is null
    or pg_catalog.char_length(pg_catalog.btrim(p_failure_code)) not between 1 and 100
    or p_failure_summary is null
    or pg_catalog.char_length(pg_catalog.btrim(p_failure_summary)) not between 1 and 500
    or p_finished_at is null
  then
    raise exception 'GITHUB_AI_INVALID_INPUT' using errcode = '22023';
  end if;

  select *
  into manifest_record
  from public.github_ai_analysis_manifests
  where id = p_manifest_id
    and owner_id = p_owner_id
  for update;

  if not found then
    if exists (
      select 1 from public.github_ai_analysis_manifests where id = p_manifest_id
    ) then
      raise exception 'GITHUB_AI_OWNER_MISMATCH' using errcode = '42501';
    end if;

    raise exception 'GITHUB_AI_INVALID_INPUT' using errcode = '22023';
  end if;

  if manifest_record.lifecycle_status = 'failed' then
    return pg_catalog.to_jsonb(manifest_record);
  end if;

  if manifest_record.lifecycle_status <> 'running'
    or p_finished_at < manifest_record.started_at
  then
    raise exception 'GITHUB_AI_INVALID_TRANSITION' using errcode = '23514';
  end if;

  update public.github_ai_analysis_manifests
  set lifecycle_status = 'failed',
      finished_at = p_finished_at,
      published_at = null,
      failure_code = pg_catalog.btrim(p_failure_code),
      failure_summary = pg_catalog.btrim(p_failure_summary)
  where id = p_manifest_id
    and owner_id = p_owner_id
    and lifecycle_status = 'running'
  returning * into manifest_record;

  if not found then
    raise exception 'GITHUB_AI_TRANSACTION_FAILED' using errcode = '40001';
  end if;

  return pg_catalog.to_jsonb(manifest_record);
end;
$$;

create or replace function public.recover_github_ai_analysis_manifest(
  p_owner_id uuid,
  p_manifest_id uuid,
  p_failure_summary text,
  p_finished_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  manifest_record public.github_ai_analysis_manifests%rowtype;
begin
  if p_owner_id is null
    or p_manifest_id is null
    or p_failure_summary is null
    or pg_catalog.char_length(pg_catalog.btrim(p_failure_summary)) not between 1 and 500
    or p_finished_at is null
  then
    raise exception 'GITHUB_AI_INVALID_INPUT' using errcode = '22023';
  end if;

  select *
  into manifest_record
  from public.github_ai_analysis_manifests
  where id = p_manifest_id
    and owner_id = p_owner_id
  for update;

  if not found then
    if exists (
      select 1 from public.github_ai_analysis_manifests where id = p_manifest_id
    ) then
      raise exception 'GITHUB_AI_OWNER_MISMATCH' using errcode = '42501';
    end if;

    raise exception 'GITHUB_AI_INVALID_INPUT' using errcode = '22023';
  end if;

  if manifest_record.lifecycle_status in ('shadow_complete', 'published', 'failed') then
    return pg_catalog.to_jsonb(manifest_record);
  end if;

  if manifest_record.lifecycle_status <> 'running'
    or p_finished_at < manifest_record.started_at
    or manifest_record.snapshot_id is not null
    or manifest_record.manifest_payload is not null
    or manifest_record.snapshot_digest is not null
    or manifest_record.input_digest is not null
  then
    raise exception 'GITHUB_AI_RECOVERY_REQUIRED' using errcode = '23514';
  end if;

  update public.github_ai_analysis_manifests
  set lifecycle_status = 'failed',
      finished_at = p_finished_at,
      published_at = null,
      failure_code = 'GITHUB_AI_MANIFEST_FINALIZATION_RECOVERY',
      failure_summary = pg_catalog.btrim(p_failure_summary)
  where id = p_manifest_id
    and owner_id = p_owner_id
    and lifecycle_status = 'running'
  returning * into manifest_record;

  if not found then
    raise exception 'GITHUB_AI_RECOVERY_REQUIRED' using errcode = '40001';
  end if;

  return pg_catalog.to_jsonb(manifest_record);
end;
$$;

create or replace function public.get_latest_published_github_ai_snapshot(
  p_owner_id uuid,
  p_category text default null
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'manifest', pg_catalog.to_jsonb(manifest_record),
    'snapshot', pg_catalog.to_jsonb(snapshot_record)
  )
  from public.github_ai_analysis_manifests as manifest_record
  join public.github_ai_ranking_snapshots as snapshot_record
    on snapshot_record.id = manifest_record.snapshot_id
   and snapshot_record.owner_id = manifest_record.owner_id
  where manifest_record.owner_id = p_owner_id
    and manifest_record.lifecycle_status = 'published'
    and manifest_record.coverage_status = 'complete'
    and manifest_record.publication_status = 'eligible'
    and manifest_record.finished_at is not null
    and manifest_record.published_at is not null
    and snapshot_record.snapshot_digest = manifest_record.snapshot_digest
    and snapshot_record.input_digest = manifest_record.input_digest
    and snapshot_record.analysis_at = manifest_record.analysis_at
    and snapshot_record.analysis_date = manifest_record.analysis_date
    and snapshot_record.coverage_status = manifest_record.coverage_status
    and snapshot_record.publication_status = manifest_record.publication_status
    and snapshot_record.snapshot_version = manifest_record.snapshot_version
    and snapshot_record.semantic_contract_version = manifest_record.semantic_contract_version
    and snapshot_record.search_profile_registry_version = manifest_record.search_profile_registry_version
    and snapshot_record.classifier_version = manifest_record.classifier_version
    and snapshot_record.taxonomy_version = manifest_record.taxonomy_version
    and snapshot_record.algorithm_version = manifest_record.algorithm_version
    and snapshot_record.ranking_version = manifest_record.ranking_version
    and snapshot_record.weight_version = manifest_record.weight_version
    and snapshot_record.score_breakdown_version = manifest_record.score_breakdown_version
    and (
      p_category is null
      or exists (
        select 1
        from pg_catalog.jsonb_array_elements(
          snapshot_record.snapshot_payload->'categories'
        ) as category_record
        where category_record->>'category' = p_category
          and pg_catalog.jsonb_array_length(
            category_record->'repositories'
          ) > 0
      )
    )
  order by manifest_record.analysis_at desc,
           manifest_record.published_at desc,
           manifest_record.id desc
  limit 1;
$$;

revoke all privileges on function public.finalize_github_ai_analysis_manifest(
  uuid, uuid, text, jsonb, jsonb, timestamptz, timestamptz
) from public, anon, authenticated;

revoke all privileges on function public.fail_github_ai_analysis_manifest(
  uuid, uuid, text, text, timestamptz
) from public, anon, authenticated;

revoke all privileges on function public.recover_github_ai_analysis_manifest(
  uuid, uuid, text, timestamptz
) from public, anon, authenticated;

revoke all privileges on function public.get_latest_published_github_ai_snapshot(
  uuid, text
) from public, anon, authenticated;

grant execute on function public.finalize_github_ai_analysis_manifest(
  uuid, uuid, text, jsonb, jsonb, timestamptz, timestamptz
) to service_role;

grant execute on function public.fail_github_ai_analysis_manifest(
  uuid, uuid, text, text, timestamptz
) to service_role;

grant execute on function public.recover_github_ai_analysis_manifest(
  uuid, uuid, text, timestamptz
) to service_role;

grant execute on function public.get_latest_published_github_ai_snapshot(
  uuid, text
) to service_role;

comment on function public.finalize_github_ai_analysis_manifest(
  uuid, uuid, text, jsonb, jsonb, timestamptz, timestamptz
) is 'Atomically inserts or verifies an immutable Snapshot and finalizes one owner-scoped running Manifest as shadow_complete or published.';

comment on function public.fail_github_ai_analysis_manifest(
  uuid, uuid, text, text, timestamptz
) is 'Finalizes one owner-scoped running Analysis Manifest as failed without attaching an Artifact.';

comment on function public.recover_github_ai_analysis_manifest(
  uuid, uuid, text, timestamptz
) is 'Idempotently recovers an unresolved owner-scoped running Analysis Manifest to failed and preserves legal terminal history.';

comment on function public.get_latest_published_github_ai_snapshot(
  uuid, text
) is 'Returns the deterministic owner-scoped latest valid Published Manifest and immutable Snapshot, optionally filtered by Category.';
