-- AI Workbench: AI Intelligence Center repository and daily metrics foundation

create table if not exists public.github_ai_repositories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  github_repository_id bigint not null check (github_repository_id > 0),
  owner_login text not null check (char_length(trim(owner_login)) > 0),
  repository_name text not null check (char_length(trim(repository_name)) > 0),
  full_name text not null check (char_length(trim(full_name)) > 0),
  html_url text not null check (
    html_url ~ '^https://github[.]com/[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9._-]+/?$'
  ),
  description text,
  language text,
  github_topics text[] not null default '{}',
  license_spdx text,
  is_archived boolean not null default false,
  is_fork boolean not null default false,
  github_created_at timestamptz not null,
  github_updated_at timestamptz not null,
  github_pushed_at timestamptz,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  unique (owner_id, github_repository_id),
  unique (owner_id, full_name)
);

create table if not exists public.github_ai_repository_metrics (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  repository_id uuid not null,
  observation_date date not null default current_date,
  stars bigint not null check (stars >= 0),
  forks bigint not null check (forks >= 0),
  open_issues bigint not null check (open_issues >= 0),
  observed_at timestamptz not null default now(),
  constraint github_ai_repository_metrics_repository_owner_fk
    foreign key (repository_id, owner_id)
    references public.github_ai_repositories(id, owner_id)
    on delete cascade,
  unique (owner_id, repository_id, observation_date)
);

create index if not exists github_ai_repositories_owner_updated_idx
  on public.github_ai_repositories (owner_id, github_updated_at desc);

create index if not exists github_ai_repositories_owner_seen_idx
  on public.github_ai_repositories (owner_id, last_seen_at desc);

create index if not exists github_ai_repository_metrics_repository_date_idx
  on public.github_ai_repository_metrics (repository_id, observation_date desc);

drop trigger if exists github_ai_repositories_set_updated_at
  on public.github_ai_repositories;
create trigger github_ai_repositories_set_updated_at
before update on public.github_ai_repositories
for each row execute function public.set_updated_at();

alter table public.github_ai_repositories enable row level security;
alter table public.github_ai_repository_metrics enable row level security;

drop policy if exists "Owner reads own GitHub AI repositories"
  on public.github_ai_repositories;
create policy "Owner reads own GitHub AI repositories"
  on public.github_ai_repositories
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

drop policy if exists "Owner reads own GitHub AI repository metrics"
  on public.github_ai_repository_metrics;
create policy "Owner reads own GitHub AI repository metrics"
  on public.github_ai_repository_metrics
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

revoke all on public.github_ai_repositories from anon, authenticated;
revoke all on public.github_ai_repository_metrics from anon, authenticated;
grant select on public.github_ai_repositories to authenticated;
grant select on public.github_ai_repository_metrics to authenticated;
grant select, insert, update, delete on public.github_ai_repositories to service_role;
grant select, insert, update, delete on public.github_ai_repository_metrics to service_role;

comment on table public.github_ai_repositories is
  'Owner-scoped normalized GitHub repository records populated by server-side ingestion.';

comment on table public.github_ai_repository_metrics is
  'Owner-scoped daily GitHub repository metrics populated by server-side ingestion.';
