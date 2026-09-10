BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
-- Creator v1: immutable manual input + analysis artifacts; no existing table changes.
create table public.creator_observation_artifacts (
  id text not null check (id ~ '^[a-f0-9]{64}$'),
  owner_id uuid not null references auth.users(id),
  revision integer not null check (revision > 0),
  run_key text not null,
  artifact jsonb not null check (jsonb_typeof(artifact) = 'object' and octet_length(artifact::text) <= 2000000),
  created_at timestamptz not null default now(),
  primary key (owner_id, id),
  unique (owner_id, revision),
  unique (owner_id, run_key),
  check (artifact ?& array['id', 'digest', 'batch', 'snapshot']
    and jsonb_typeof(artifact->'batch') = 'object'
    and artifact->>'id' is not null and artifact->>'digest' is not null
    and artifact->'batch'->>'runKey' is not null
    and artifact->>'id' = id and artifact->>'digest' = id and artifact->'batch'->>'runKey' = run_key)
);
alter table public.creator_observation_artifacts enable row level security;
revoke all on public.creator_observation_artifacts from public, anon, authenticated;
grant select, insert on public.creator_observation_artifacts to service_role;

create function public.append_creator_observation(p_owner uuid, p_expected integer, p_artifact jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare current_count integer;
begin
  if p_owner is null or p_expected is null or p_expected < 0 then raise exception 'CREATOR_INVALID_ARGUMENT'; end if;
  perform pg_advisory_xact_lock(hashtextextended('creator:' || p_owner::text, 0));
  select count(*) into current_count from public.creator_observation_artifacts where owner_id = p_owner;
  if current_count <> p_expected then return false; end if;
  if current_count >= 1000 then raise exception 'CREATOR_CAPACITY'; end if;
  insert into public.creator_observation_artifacts (id, owner_id, revision, run_key, artifact)
    values (p_artifact->>'id', p_owner, current_count + 1, p_artifact->'batch'->>'runKey', p_artifact);
  return true;
end $$;
revoke all on function public.append_creator_observation(uuid, integer, jsonb) from public, anon, authenticated;
grant execute on function public.append_creator_observation(uuid, integer, jsonb) to service_role;

COMMIT;
