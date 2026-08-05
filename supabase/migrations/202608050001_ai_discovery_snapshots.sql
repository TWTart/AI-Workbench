-- AI Workbench: AI Discovery Center daily GitHub repository snapshots

create table if not exists public.ai_discovery_snapshots (
  id uuid primary key default gen_random_uuid(),
  snapshot_date date not null,
  repository_id bigint not null check (repository_id > 0),
  name text not null check (char_length(trim(name)) > 0),
  url text not null check (url ~ '^https://github\.com/'),
  stars bigint not null check (stars >= 0),
  forks bigint not null check (forks >= 0),
  language text,
  description text,
  pushed_at timestamptz not null,
  score numeric(8, 4) not null check (score >= 0 and score <= 100),
  rank integer not null check (rank > 0),
  created_at timestamptz not null default now(),
  unique (snapshot_date, repository_id),
  unique (snapshot_date, rank)
);

create index if not exists ai_discovery_snapshots_date_rank_idx
  on public.ai_discovery_snapshots (snapshot_date desc, rank asc);

create index if not exists ai_discovery_snapshots_repository_date_idx
  on public.ai_discovery_snapshots (repository_id, snapshot_date desc);

alter table public.ai_discovery_snapshots enable row level security;

drop policy if exists "AI discovery snapshots are read only" on public.ai_discovery_snapshots;
create policy "AI discovery snapshots are read only" on public.ai_discovery_snapshots
  for select
  to anon, authenticated
  using (true);

revoke all on public.ai_discovery_snapshots from anon, authenticated;
grant select on public.ai_discovery_snapshots to anon, authenticated;

comment on table public.ai_discovery_snapshots is
  'Daily AI repository candidate snapshots populated only by the server-side discovery job.';
