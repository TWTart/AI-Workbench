-- AI Workbench: Task 2.2.2 Claim Control Plane
--
-- All Claim writes remain confined to fixed, Owner-scoped SECURITY DEFINER
-- RPCs. The Service Role retains SELECT-only table access; browser roles have
-- neither table access nor RPC execution. Scheduler Runtime is not included.

create or replace function public.acquire_github_ai_daily_pipeline_claim(
  p_owner_id uuid,
  p_scheduled_for timestamptz,
  p_triggered_at timestamptz,
  p_started_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  claim_record public.github_ai_daily_pipeline_claims%rowtype;
  disposition_value text;
begin
  if p_owner_id is null
    or p_scheduled_for is null
    or p_triggered_at is null
    or p_started_at is null
    or p_scheduled_for <>
      pg_catalog.date_trunc('day', p_scheduled_for at time zone 'UTC')
        at time zone 'UTC'
    or p_triggered_at < p_scheduled_for
    or p_started_at < p_triggered_at
  then
    raise exception 'GITHUB_AI_CLAIM_INVALID_INPUT' using errcode = '22023';
  end if;

  if not exists (
    select 1 from auth.users where id = p_owner_id
  ) then
    raise exception 'GITHUB_AI_CLAIM_OWNER_MISMATCH' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      p_owner_id::text || ':daily-claim:' || p_scheduled_for::text,
      0
    )
  );

  select *
  into claim_record
  from public.github_ai_daily_pipeline_claims
  where owner_id = p_owner_id
    and scheduled_for = p_scheduled_for
  for update;

  if found then
    disposition_value := case claim_record.status
      when 'running' then 'already_running'
      when 'recovery_required' then 'recovery_required'
      when 'failed' then 'already_failed'
      else 'already_completed'
    end;

    return pg_catalog.jsonb_build_object(
      'disposition', disposition_value,
      'claim', pg_catalog.to_jsonb(claim_record)
    );
  end if;

  insert into public.github_ai_daily_pipeline_claims (
    owner_id,
    scheduled_for,
    triggered_at,
    status,
    fencing_generation,
    attempt_count,
    started_at,
    recovery_required_at,
    finished_at,
    failure_code,
    failure_summary
  ) values (
    p_owner_id,
    p_scheduled_for,
    p_triggered_at,
    'running',
    1,
    1,
    p_started_at,
    null,
    null,
    null,
    null
  )
  returning * into claim_record;

  return pg_catalog.jsonb_build_object(
    'disposition', 'acquired',
    'claim', pg_catalog.to_jsonb(claim_record)
  );
end;
$$;

create or replace function public.heartbeat_github_ai_daily_pipeline_claim(
  p_owner_id uuid,
  p_claim_id uuid,
  p_expected_fencing_generation bigint,
  p_observed_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  claim_record public.github_ai_daily_pipeline_claims%rowtype;
begin
  if p_owner_id is null
    or p_claim_id is null
    or p_expected_fencing_generation is null
    or p_expected_fencing_generation < 1
    or p_observed_at is null
  then
    raise exception 'GITHUB_AI_CLAIM_INVALID_INPUT' using errcode = '22023';
  end if;

  select *
  into claim_record
  from public.github_ai_daily_pipeline_claims
  where id = p_claim_id
    and owner_id = p_owner_id
  for update;

  if not found then
    if exists (
      select 1
      from public.github_ai_daily_pipeline_claims
      where id = p_claim_id
    ) then
      raise exception 'GITHUB_AI_CLAIM_OWNER_MISMATCH' using errcode = '42501';
    end if;

    raise exception 'GITHUB_AI_CLAIM_NOT_FOUND' using errcode = '22023';
  end if;

  if claim_record.fencing_generation <> p_expected_fencing_generation then
    raise exception 'GITHUB_AI_CLAIM_STALE_FENCE' using errcode = '40001';
  end if;

  if claim_record.status <> 'running' then
    raise exception 'GITHUB_AI_CLAIM_INVALID_TRANSITION' using errcode = '23514';
  end if;

  if p_observed_at < claim_record.updated_at then
    raise exception 'GITHUB_AI_CLAIM_INVALID_INPUT' using errcode = '22023';
  end if;

  if p_observed_at = claim_record.updated_at then
    return pg_catalog.to_jsonb(claim_record);
  end if;

  update public.github_ai_daily_pipeline_claims
  set updated_at = p_observed_at
  where id = p_claim_id
    and owner_id = p_owner_id
    and status = 'running'
    and fencing_generation = p_expected_fencing_generation
  returning * into claim_record;

  if not found then
    raise exception 'GITHUB_AI_CLAIM_TRANSACTION_FAILED' using errcode = '40001';
  end if;

  return pg_catalog.to_jsonb(claim_record);
end;
$$;

create or replace function public.complete_github_ai_daily_pipeline_claim(
  p_owner_id uuid,
  p_claim_id uuid,
  p_expected_fencing_generation bigint,
  p_outcome text,
  p_finished_at timestamptz,
  p_failure_code text default null,
  p_failure_summary text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  claim_record public.github_ai_daily_pipeline_claims%rowtype;
  failure_code_value text;
  failure_summary_value text;
begin
  failure_code_value := case
    when p_failure_code is null then null
    else pg_catalog.btrim(p_failure_code)
  end;
  failure_summary_value := case
    when p_failure_summary is null then null
    else pg_catalog.btrim(p_failure_summary)
  end;

  if p_owner_id is null
    or p_claim_id is null
    or p_expected_fencing_generation is null
    or p_expected_fencing_generation < 1
    or p_outcome not in ('succeeded', 'partial')
    or p_finished_at is null
    or ((p_failure_code is null) <> (p_failure_summary is null))
    or (
      failure_code_value is not null
      and pg_catalog.char_length(failure_code_value) not between 1 and 100
    )
    or (
      failure_summary_value is not null
      and pg_catalog.char_length(failure_summary_value) not between 1 and 500
    )
    or (
      p_outcome = 'succeeded'
      and (failure_code_value is not null or failure_summary_value is not null)
    )
  then
    raise exception 'GITHUB_AI_CLAIM_INVALID_INPUT' using errcode = '22023';
  end if;

  select *
  into claim_record
  from public.github_ai_daily_pipeline_claims
  where id = p_claim_id
    and owner_id = p_owner_id
  for update;

  if not found then
    if exists (
      select 1 from public.github_ai_daily_pipeline_claims where id = p_claim_id
    ) then
      raise exception 'GITHUB_AI_CLAIM_OWNER_MISMATCH' using errcode = '42501';
    end if;

    raise exception 'GITHUB_AI_CLAIM_NOT_FOUND' using errcode = '22023';
  end if;

  if claim_record.fencing_generation <> p_expected_fencing_generation then
    raise exception 'GITHUB_AI_CLAIM_STALE_FENCE' using errcode = '40001';
  end if;

  if claim_record.status = p_outcome then
    if claim_record.finished_at = p_finished_at
      and claim_record.failure_code is not distinct from failure_code_value
      and claim_record.failure_summary is not distinct from failure_summary_value
    then
      return pg_catalog.to_jsonb(claim_record);
    end if;

    raise exception 'GITHUB_AI_CLAIM_INVALID_TRANSITION' using errcode = '23514';
  end if;

  if claim_record.status <> 'running'
    or p_finished_at < claim_record.started_at
    or p_finished_at < claim_record.updated_at
    or p_finished_at < claim_record.created_at
  then
    raise exception 'GITHUB_AI_CLAIM_INVALID_TRANSITION' using errcode = '23514';
  end if;

  update public.github_ai_daily_pipeline_claims
  set status = p_outcome,
      finished_at = p_finished_at,
      recovery_required_at = null,
      failure_code = failure_code_value,
      failure_summary = failure_summary_value,
      updated_at = p_finished_at
  where id = p_claim_id
    and owner_id = p_owner_id
    and status = 'running'
    and fencing_generation = p_expected_fencing_generation
  returning * into claim_record;

  if not found then
    raise exception 'GITHUB_AI_CLAIM_TRANSACTION_FAILED' using errcode = '40001';
  end if;

  return pg_catalog.to_jsonb(claim_record);
end;
$$;

create or replace function public.fail_github_ai_daily_pipeline_claim(
  p_owner_id uuid,
  p_claim_id uuid,
  p_expected_fencing_generation bigint,
  p_finished_at timestamptz,
  p_failure_code text,
  p_failure_summary text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  claim_record public.github_ai_daily_pipeline_claims%rowtype;
  failure_code_value text := pg_catalog.btrim(p_failure_code);
  failure_summary_value text := pg_catalog.btrim(p_failure_summary);
begin
  if p_owner_id is null
    or p_claim_id is null
    or p_expected_fencing_generation is null
    or p_expected_fencing_generation < 1
    or p_finished_at is null
    or p_failure_code is null
    or pg_catalog.char_length(failure_code_value) not between 1 and 100
    or p_failure_summary is null
    or pg_catalog.char_length(failure_summary_value) not between 1 and 500
  then
    raise exception 'GITHUB_AI_CLAIM_INVALID_INPUT' using errcode = '22023';
  end if;

  select *
  into claim_record
  from public.github_ai_daily_pipeline_claims
  where id = p_claim_id
    and owner_id = p_owner_id
  for update;

  if not found then
    if exists (
      select 1 from public.github_ai_daily_pipeline_claims where id = p_claim_id
    ) then
      raise exception 'GITHUB_AI_CLAIM_OWNER_MISMATCH' using errcode = '42501';
    end if;

    raise exception 'GITHUB_AI_CLAIM_NOT_FOUND' using errcode = '22023';
  end if;

  if claim_record.fencing_generation <> p_expected_fencing_generation then
    raise exception 'GITHUB_AI_CLAIM_STALE_FENCE' using errcode = '40001';
  end if;

  if claim_record.status = 'failed' then
    if claim_record.finished_at = p_finished_at
      and claim_record.failure_code = failure_code_value
      and claim_record.failure_summary = failure_summary_value
    then
      return pg_catalog.to_jsonb(claim_record);
    end if;

    raise exception 'GITHUB_AI_CLAIM_INVALID_TRANSITION' using errcode = '23514';
  end if;

  if claim_record.status <> 'running'
    or p_finished_at < claim_record.started_at
    or p_finished_at < claim_record.updated_at
    or p_finished_at < claim_record.created_at
  then
    raise exception 'GITHUB_AI_CLAIM_INVALID_TRANSITION' using errcode = '23514';
  end if;

  update public.github_ai_daily_pipeline_claims
  set status = 'failed',
      recovery_required_at = null,
      finished_at = p_finished_at,
      failure_code = failure_code_value,
      failure_summary = failure_summary_value,
      updated_at = p_finished_at
  where id = p_claim_id
    and owner_id = p_owner_id
    and status = 'running'
    and fencing_generation = p_expected_fencing_generation
  returning * into claim_record;

  if not found then
    raise exception 'GITHUB_AI_CLAIM_TRANSACTION_FAILED' using errcode = '40001';
  end if;

  return pg_catalog.to_jsonb(claim_record);
end;
$$;

create or replace function public.mark_github_ai_daily_pipeline_claim_recovery_required(
  p_owner_id uuid,
  p_claim_id uuid,
  p_expected_fencing_generation bigint,
  p_recovery_required_at timestamptz,
  p_failure_code text,
  p_failure_summary text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  claim_record public.github_ai_daily_pipeline_claims%rowtype;
  failure_code_value text := pg_catalog.btrim(p_failure_code);
  failure_summary_value text := pg_catalog.btrim(p_failure_summary);
begin
  if p_owner_id is null
    or p_claim_id is null
    or p_expected_fencing_generation is null
    or p_expected_fencing_generation < 1
    or p_recovery_required_at is null
    or p_failure_code is null
    or pg_catalog.char_length(failure_code_value) not between 1 and 100
    or p_failure_summary is null
    or pg_catalog.char_length(failure_summary_value) not between 1 and 500
  then
    raise exception 'GITHUB_AI_CLAIM_INVALID_INPUT' using errcode = '22023';
  end if;

  select *
  into claim_record
  from public.github_ai_daily_pipeline_claims
  where id = p_claim_id
    and owner_id = p_owner_id
  for update;

  if not found then
    if exists (
      select 1 from public.github_ai_daily_pipeline_claims where id = p_claim_id
    ) then
      raise exception 'GITHUB_AI_CLAIM_OWNER_MISMATCH' using errcode = '42501';
    end if;

    raise exception 'GITHUB_AI_CLAIM_NOT_FOUND' using errcode = '22023';
  end if;

  if claim_record.fencing_generation <> p_expected_fencing_generation then
    raise exception 'GITHUB_AI_CLAIM_STALE_FENCE' using errcode = '40001';
  end if;

  if claim_record.status = 'recovery_required' then
    if claim_record.recovery_required_at = p_recovery_required_at
      and claim_record.failure_code = failure_code_value
      and claim_record.failure_summary = failure_summary_value
    then
      return pg_catalog.to_jsonb(claim_record);
    end if;

    raise exception 'GITHUB_AI_CLAIM_INVALID_TRANSITION' using errcode = '23514';
  end if;

  if claim_record.status <> 'running'
    or p_recovery_required_at < claim_record.started_at
    or p_recovery_required_at < claim_record.updated_at
    or p_recovery_required_at < claim_record.created_at
  then
    raise exception 'GITHUB_AI_CLAIM_INVALID_TRANSITION' using errcode = '23514';
  end if;

  update public.github_ai_daily_pipeline_claims
  set status = 'recovery_required',
      recovery_required_at = p_recovery_required_at,
      finished_at = null,
      failure_code = failure_code_value,
      failure_summary = failure_summary_value,
      updated_at = p_recovery_required_at
  where id = p_claim_id
    and owner_id = p_owner_id
    and status = 'running'
    and fencing_generation = p_expected_fencing_generation
  returning * into claim_record;

  if not found then
    raise exception 'GITHUB_AI_CLAIM_TRANSACTION_FAILED' using errcode = '40001';
  end if;

  return pg_catalog.to_jsonb(claim_record);
end;
$$;

create or replace function public.recover_github_ai_daily_pipeline_claim_to_failed(
  p_owner_id uuid,
  p_claim_id uuid,
  p_expected_fencing_generation bigint,
  p_finished_at timestamptz,
  p_failure_summary text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  claim_record public.github_ai_daily_pipeline_claims%rowtype;
  failure_summary_value text := pg_catalog.btrim(p_failure_summary);
begin
  if p_owner_id is null
    or p_claim_id is null
    or p_expected_fencing_generation is null
    or p_expected_fencing_generation < 1
    or p_finished_at is null
    or p_failure_summary is null
    or pg_catalog.char_length(failure_summary_value) not between 1 and 500
  then
    raise exception 'GITHUB_AI_CLAIM_INVALID_INPUT' using errcode = '22023';
  end if;

  select *
  into claim_record
  from public.github_ai_daily_pipeline_claims
  where id = p_claim_id
    and owner_id = p_owner_id
  for update;

  if not found then
    if exists (
      select 1 from public.github_ai_daily_pipeline_claims where id = p_claim_id
    ) then
      raise exception 'GITHUB_AI_CLAIM_OWNER_MISMATCH' using errcode = '42501';
    end if;

    raise exception 'GITHUB_AI_CLAIM_NOT_FOUND' using errcode = '22023';
  end if;

  if claim_record.fencing_generation <> p_expected_fencing_generation then
    raise exception 'GITHUB_AI_CLAIM_STALE_FENCE' using errcode = '40001';
  end if;

  if claim_record.status in ('succeeded', 'partial', 'failed') then
    return pg_catalog.to_jsonb(claim_record);
  end if;

  if claim_record.status not in ('running', 'recovery_required')
    or p_finished_at < claim_record.started_at
    or p_finished_at < claim_record.updated_at
    or p_finished_at < claim_record.created_at
  then
    raise exception 'GITHUB_AI_CLAIM_RECOVERY_REQUIRED' using errcode = '23514';
  end if;

  update public.github_ai_daily_pipeline_claims
  set status = 'failed',
      recovery_required_at = null,
      finished_at = p_finished_at,
      failure_code = 'GITHUB_AI_CLAIM_FINALIZATION_RECOVERY',
      failure_summary = failure_summary_value,
      updated_at = p_finished_at
  where id = p_claim_id
    and owner_id = p_owner_id
    and status in ('running', 'recovery_required')
    and fencing_generation = p_expected_fencing_generation
  returning * into claim_record;

  if not found then
    raise exception 'GITHUB_AI_CLAIM_RECOVERY_REQUIRED' using errcode = '40001';
  end if;

  return pg_catalog.to_jsonb(claim_record);
end;
$$;

create or replace function public.reclaim_github_ai_daily_pipeline_claim(
  p_owner_id uuid,
  p_claim_id uuid,
  p_expected_fencing_generation bigint,
  p_triggered_at timestamptz,
  p_started_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  claim_record public.github_ai_daily_pipeline_claims%rowtype;
begin
  if p_owner_id is null
    or p_claim_id is null
    or p_expected_fencing_generation is null
    or p_expected_fencing_generation < 1
    or p_triggered_at is null
    or p_started_at is null
    or p_started_at < p_triggered_at
  then
    raise exception 'GITHUB_AI_CLAIM_INVALID_INPUT' using errcode = '22023';
  end if;

  select *
  into claim_record
  from public.github_ai_daily_pipeline_claims
  where id = p_claim_id
    and owner_id = p_owner_id
  for update;

  if not found then
    if exists (
      select 1 from public.github_ai_daily_pipeline_claims where id = p_claim_id
    ) then
      raise exception 'GITHUB_AI_CLAIM_OWNER_MISMATCH' using errcode = '42501';
    end if;

    raise exception 'GITHUB_AI_CLAIM_NOT_FOUND' using errcode = '22023';
  end if;

  if claim_record.status = 'running'
    and claim_record.fencing_generation = p_expected_fencing_generation + 1
    and claim_record.triggered_at = p_triggered_at
    and claim_record.started_at = p_started_at
    and claim_record.recovery_required_at is null
    and claim_record.failure_code is null
    and claim_record.failure_summary is null
  then
    return pg_catalog.to_jsonb(claim_record);
  end if;

  if claim_record.fencing_generation <> p_expected_fencing_generation then
    raise exception 'GITHUB_AI_CLAIM_STALE_FENCE' using errcode = '40001';
  end if;

  if claim_record.status <> 'recovery_required' then
    raise exception 'GITHUB_AI_CLAIM_INVALID_TRANSITION' using errcode = '23514';
  end if;

  if claim_record.attempt_count >= 3 then
    raise exception 'GITHUB_AI_CLAIM_ATTEMPT_LIMIT_REACHED' using errcode = '54000';
  end if;

  if p_triggered_at < claim_record.scheduled_for
    or p_started_at < claim_record.updated_at
    or p_started_at < claim_record.created_at
  then
    raise exception 'GITHUB_AI_CLAIM_INVALID_INPUT' using errcode = '22023';
  end if;

  update public.github_ai_daily_pipeline_claims
  set status = 'running',
      fencing_generation = fencing_generation + 1,
      attempt_count = attempt_count + 1,
      triggered_at = p_triggered_at,
      started_at = p_started_at,
      recovery_required_at = null,
      finished_at = null,
      failure_code = null,
      failure_summary = null,
      updated_at = p_started_at
  where id = p_claim_id
    and owner_id = p_owner_id
    and status = 'recovery_required'
    and fencing_generation = p_expected_fencing_generation
  returning * into claim_record;

  if not found then
    raise exception 'GITHUB_AI_CLAIM_TRANSACTION_FAILED' using errcode = '40001';
  end if;

  return pg_catalog.to_jsonb(claim_record);
end;
$$;

revoke all privileges on function public.acquire_github_ai_daily_pipeline_claim(
  uuid, timestamptz, timestamptz, timestamptz
) from public, anon, authenticated, service_role;

revoke all privileges on function public.heartbeat_github_ai_daily_pipeline_claim(
  uuid, uuid, bigint, timestamptz
) from public, anon, authenticated, service_role;

revoke all privileges on function public.complete_github_ai_daily_pipeline_claim(
  uuid, uuid, bigint, text, timestamptz, text, text
) from public, anon, authenticated, service_role;

revoke all privileges on function public.fail_github_ai_daily_pipeline_claim(
  uuid, uuid, bigint, timestamptz, text, text
) from public, anon, authenticated, service_role;

revoke all privileges on function public.mark_github_ai_daily_pipeline_claim_recovery_required(
  uuid, uuid, bigint, timestamptz, text, text
) from public, anon, authenticated, service_role;

revoke all privileges on function public.recover_github_ai_daily_pipeline_claim_to_failed(
  uuid, uuid, bigint, timestamptz, text
) from public, anon, authenticated, service_role;

revoke all privileges on function public.reclaim_github_ai_daily_pipeline_claim(
  uuid, uuid, bigint, timestamptz, timestamptz
) from public, anon, authenticated, service_role;

grant execute on function public.acquire_github_ai_daily_pipeline_claim(
  uuid, timestamptz, timestamptz, timestamptz
) to service_role;

grant execute on function public.heartbeat_github_ai_daily_pipeline_claim(
  uuid, uuid, bigint, timestamptz
) to service_role;

grant execute on function public.complete_github_ai_daily_pipeline_claim(
  uuid, uuid, bigint, text, timestamptz, text, text
) to service_role;

grant execute on function public.fail_github_ai_daily_pipeline_claim(
  uuid, uuid, bigint, timestamptz, text, text
) to service_role;

grant execute on function public.mark_github_ai_daily_pipeline_claim_recovery_required(
  uuid, uuid, bigint, timestamptz, text, text
) to service_role;

grant execute on function public.recover_github_ai_daily_pipeline_claim_to_failed(
  uuid, uuid, bigint, timestamptz, text
) to service_role;

grant execute on function public.reclaim_github_ai_daily_pipeline_claim(
  uuid, uuid, bigint, timestamptz, timestamptz
) to service_role;

comment on function public.acquire_github_ai_daily_pipeline_claim(
  uuid, timestamptz, timestamptz, timestamptz
) is 'Atomically creates or reads the sole Owner-scoped daily execution Claim and returns a stable acquisition disposition.';

comment on function public.heartbeat_github_ai_daily_pipeline_claim(
  uuid, uuid, bigint, timestamptz
) is 'Updates only the authoritative heartbeat timestamp for one running Claim when its Owner and fencing generation match.';

comment on function public.complete_github_ai_daily_pipeline_claim(
  uuid, uuid, bigint, text, timestamptz, text, text
) is 'Idempotently finalizes one fenced running Claim as succeeded or partial.';

comment on function public.fail_github_ai_daily_pipeline_claim(
  uuid, uuid, bigint, timestamptz, text, text
) is 'Idempotently finalizes one fenced running Claim as failed with bounded safe failure metadata.';

comment on function public.mark_github_ai_daily_pipeline_claim_recovery_required(
  uuid, uuid, bigint, timestamptz, text, text
) is 'Marks one fenced running Claim as requiring explicit recovery without claiming a terminal result.';

comment on function public.recover_github_ai_daily_pipeline_claim_to_failed(
  uuid, uuid, bigint, timestamptz, text
) is 'Idempotently recovers one unresolved fenced Claim to failed while preserving existing legal terminal history.';

comment on function public.reclaim_github_ai_daily_pipeline_claim(
  uuid, uuid, bigint, timestamptz, timestamptz
) is 'Explicitly reclaims a recovery-required Claim with a monotonically increased fence and bounded attempt count.';
