-- AI Workbench: atomic category replacement and ranking publication RPCs

create or replace function public.replace_github_ai_repository_categories(
  p_owner_id uuid,
  p_repository_id uuid,
  p_categories jsonb
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  inserted_count integer;
  primary_count bigint;
begin
  if p_categories is null or pg_catalog.jsonb_typeof(p_categories) <> 'array' then
    raise exception 'p_categories must be a JSON array'
      using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.github_ai_repositories
    where id = p_repository_id
      and owner_id = p_owner_id
  ) then
    raise exception 'repository does not belong to owner'
      using errcode = '23503';
  end if;

  select pg_catalog.count(*)
  into primary_count
  from pg_catalog.jsonb_to_recordset(p_categories) as category_input(
    is_primary boolean
  )
  where coalesce(category_input.is_primary, false);

  if pg_catalog.jsonb_array_length(p_categories) > 0 and primary_count <> 1 then
    raise exception 'a non-empty category set must contain exactly one primary category'
      using errcode = '23514';
  end if;

  delete from public.github_ai_repository_categories
  where owner_id = p_owner_id
    and repository_id = p_repository_id;

  insert into public.github_ai_repository_categories (
    owner_id,
    repository_id,
    category,
    is_primary,
    confidence,
    matched_signals,
    taxonomy_version,
    classified_at
  )
  select
    p_owner_id,
    p_repository_id,
    category_input.category,
    coalesce(category_input.is_primary, false),
    category_input.confidence,
    coalesce(category_input.matched_signals, '[]'::jsonb),
    category_input.taxonomy_version,
    coalesce(category_input.classified_at, pg_catalog.now())
  from pg_catalog.jsonb_to_recordset(p_categories) as category_input(
    category text,
    is_primary boolean,
    confidence numeric,
    matched_signals jsonb,
    taxonomy_version text,
    classified_at timestamptz
  );

  get diagnostics inserted_count = row_count;
  return inserted_count;
end;
$$;

create or replace function public.publish_github_ai_rankings(
  p_owner_id uuid,
  p_ranking_date date,
  p_category text,
  p_rankings jsonb
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  inserted_count integer;
begin
  if p_rankings is null or pg_catalog.jsonb_typeof(p_rankings) <> 'array' then
    raise exception 'p_rankings must be a JSON array'
      using errcode = '22023';
  end if;

  if p_category is null or p_category not in (
    'ai-art',
    'video-generation',
    'ai-coding',
    'agent',
    'automation',
    'skill-discovery'
  ) then
    raise exception 'p_category must be a supported category'
      using errcode = '23514';
  end if;

  delete from public.github_ai_rankings
  where owner_id = p_owner_id
    and ranking_date = p_ranking_date
    and category = p_category;

  insert into public.github_ai_rankings (
    owner_id,
    ranking_date,
    category,
    repository_id,
    rank,
    score,
    score_breakdown,
    algorithm_version,
    created_at
  )
  select
    p_owner_id,
    p_ranking_date,
    p_category,
    ranking_input.repository_id,
    ranking_input.rank,
    ranking_input.score,
    coalesce(ranking_input.score_breakdown, '{}'::jsonb),
    ranking_input.algorithm_version,
    coalesce(ranking_input.created_at, pg_catalog.now())
  from pg_catalog.jsonb_to_recordset(p_rankings) as ranking_input(
    repository_id uuid,
    rank integer,
    score numeric,
    score_breakdown jsonb,
    algorithm_version text,
    created_at timestamptz
  );

  get diagnostics inserted_count = row_count;
  return inserted_count;
end;
$$;

revoke all privileges on function public.replace_github_ai_repository_categories(
  uuid,
  uuid,
  jsonb
) from public, anon, authenticated;

revoke all privileges on function public.publish_github_ai_rankings(
  uuid,
  date,
  text,
  jsonb
) from public, anon, authenticated;

grant execute on function public.replace_github_ai_repository_categories(
  uuid,
  uuid,
  jsonb
) to service_role;

grant execute on function public.publish_github_ai_rankings(
  uuid,
  date,
  text,
  jsonb
) to service_role;

comment on function public.replace_github_ai_repository_categories(uuid, uuid, jsonb) is
  'Atomically replaces one owner-scoped repository category set for server-only ingestion.';

comment on function public.publish_github_ai_rankings(uuid, date, text, jsonb) is
  'Atomically publishes one owner-scoped daily category ranking for server-only ingestion.';
