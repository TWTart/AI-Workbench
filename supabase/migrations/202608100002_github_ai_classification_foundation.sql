-- AI Workbench: AI Intelligence Center classification, ranking, and ingestion foundation

create table if not exists public.github_ai_repository_categories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  repository_id uuid not null,
  category text not null check (
    category in (
      'ai-art',
      'video-generation',
      'ai-coding',
      'agent',
      'automation',
      'skill-discovery'
    )
  ),
  is_primary boolean not null default false,
  confidence numeric(5, 4) not null check (confidence >= 0 and confidence <= 1),
  matched_signals jsonb not null default '[]'::jsonb check (
    jsonb_typeof(matched_signals) = 'array'
  ),
  taxonomy_version text not null check (char_length(trim(taxonomy_version)) > 0),
  classified_at timestamptz not null default now(),
  constraint github_ai_repository_categories_repository_owner_fk
    foreign key (repository_id, owner_id)
    references public.github_ai_repositories(id, owner_id)
    on delete cascade,
  unique (owner_id, repository_id, category)
);

create table if not exists public.github_ai_rankings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ranking_date date not null,
  category text not null check (
    category in (
      'ai-art',
      'video-generation',
      'ai-coding',
      'agent',
      'automation',
      'skill-discovery'
    )
  ),
  repository_id uuid not null,
  rank integer not null check (rank > 0),
  score numeric(8, 4) not null check (score >= 0 and score <= 100),
  score_breakdown jsonb not null default '{}'::jsonb check (
    jsonb_typeof(score_breakdown) = 'object'
  ),
  algorithm_version text not null check (char_length(trim(algorithm_version)) > 0),
  created_at timestamptz not null default now(),
  constraint github_ai_rankings_repository_owner_fk
    foreign key (repository_id, owner_id)
    references public.github_ai_repositories(id, owner_id)
    on delete restrict,
  unique (owner_id, ranking_date, category, rank),
  unique (owner_id, ranking_date, category, repository_id)
);

create table if not exists public.github_ai_ingestion_runs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  scheduled_for timestamptz not null,
  status text not null check (
    status in ('running', 'succeeded', 'partial', 'failed')
  ),
  started_at timestamptz not null,
  finished_at timestamptz,
  requests_count integer not null default 0 check (requests_count >= 0),
  candidates_count integer not null default 0 check (candidates_count >= 0),
  unique_repositories_count integer not null default 0 check (unique_repositories_count >= 0),
  updated_repositories_count integer not null default 0 check (updated_repositories_count >= 0),
  ranked_repositories_count integer not null default 0 check (ranked_repositories_count >= 0),
  rate_limit_remaining integer check (rate_limit_remaining >= 0),
  rate_limit_reset_at timestamptz,
  failure_code text,
  failure_summary text,
  created_at timestamptz not null default now(),
  unique (owner_id, scheduled_for)
);

create unique index if not exists github_ai_repository_categories_one_primary_idx
  on public.github_ai_repository_categories (owner_id, repository_id)
  where is_primary;

create index if not exists github_ai_repository_categories_owner_category_idx
  on public.github_ai_repository_categories (owner_id, category, is_primary);

create index if not exists github_ai_rankings_repository_date_idx
  on public.github_ai_rankings (repository_id, ranking_date desc);

create index if not exists github_ai_ingestion_runs_owner_status_idx
  on public.github_ai_ingestion_runs (owner_id, status, scheduled_for desc);

create index if not exists github_ai_ingestion_runs_started_idx
  on public.github_ai_ingestion_runs (started_at desc);

create index if not exists github_ai_ingestion_runs_finished_idx
  on public.github_ai_ingestion_runs (finished_at desc)
  where finished_at is not null;

alter table public.github_ai_repository_categories enable row level security;
alter table public.github_ai_rankings enable row level security;
alter table public.github_ai_ingestion_runs enable row level security;

drop policy if exists "Owner reads own GitHub AI repository categories"
  on public.github_ai_repository_categories;
create policy "Owner reads own GitHub AI repository categories"
  on public.github_ai_repository_categories
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

drop policy if exists "Owner reads own GitHub AI rankings"
  on public.github_ai_rankings;
create policy "Owner reads own GitHub AI rankings"
  on public.github_ai_rankings
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

drop policy if exists "Owner reads own GitHub AI ingestion runs"
  on public.github_ai_ingestion_runs;
create policy "Owner reads own GitHub AI ingestion runs"
  on public.github_ai_ingestion_runs
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

revoke all on public.github_ai_repository_categories from anon, authenticated;
revoke all on public.github_ai_rankings from anon, authenticated;
revoke all on public.github_ai_ingestion_runs from anon, authenticated;

grant select on public.github_ai_repository_categories to authenticated;
grant select on public.github_ai_rankings to authenticated;
grant select on public.github_ai_ingestion_runs to authenticated;

grant select, insert, update, delete on public.github_ai_repository_categories to service_role;
grant select, insert, update, delete on public.github_ai_rankings to service_role;
grant select, insert, update, delete on public.github_ai_ingestion_runs to service_role;

comment on table public.github_ai_repository_categories is
  'Owner-scoped deterministic multi-category results for GitHub AI repositories.';

comment on table public.github_ai_rankings is
  'Owner-scoped daily category rankings with versioned score explanations.';

comment on table public.github_ai_ingestion_runs is
  'Owner-scoped health and rate-limit records for GitHub ingestion runs.';
