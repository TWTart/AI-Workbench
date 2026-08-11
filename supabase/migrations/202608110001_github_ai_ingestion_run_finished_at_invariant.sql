-- AI Workbench: enforce ingestion run status and completion timestamp integrity

alter table public.github_ai_ingestion_runs
  add constraint github_ai_ingestion_runs_status_finished_at_check
  check (
    (status = 'running' and finished_at is null)
    or
    (
      status in ('succeeded', 'partial', 'failed')
      and finished_at is not null
    )
  );
