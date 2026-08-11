-- AI Workbench: Task 2.1.3-H Final Audit Remediation Round 1
--
-- Strengthen the Snapshot / Manifest source Run references so Owner
-- consistency is enforced by PostgreSQL and cannot be bypassed by the
-- Service Role. Existing Ingestion Run lifecycle and persistence behavior
-- remain unchanged.

alter table public.github_ai_ingestion_runs
  add constraint github_ai_ingestion_runs_id_owner_unique
  unique (id, owner_id);

alter table public.github_ai_ranking_snapshots
  add constraint github_ai_ranking_snapshots_source_ingestion_run_owner_fk
  foreign key (source_ingestion_run_id, owner_id)
  references public.github_ai_ingestion_runs(id, owner_id)
  on delete restrict;

alter table public.github_ai_analysis_manifests
  add constraint github_ai_analysis_manifests_source_ingestion_run_owner_fk
  foreign key (source_ingestion_run_id, owner_id)
  references public.github_ai_ingestion_runs(id, owner_id)
  on delete restrict;

comment on constraint github_ai_ingestion_runs_id_owner_unique
  on public.github_ai_ingestion_runs is
  'Candidate key for database-enforced Owner-consistent source Run references.';

comment on constraint github_ai_ranking_snapshots_source_ingestion_run_owner_fk
  on public.github_ai_ranking_snapshots is
  'Prevents a Snapshot from referencing an Ingestion Run owned by another Owner.';

comment on constraint github_ai_analysis_manifests_source_ingestion_run_owner_fk
  on public.github_ai_analysis_manifests is
  'Prevents a Manifest from referencing an Ingestion Run owned by another Owner.';
