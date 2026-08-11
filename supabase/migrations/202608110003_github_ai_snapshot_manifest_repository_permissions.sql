-- AI Workbench: minimum Task 2.1.3-H-3 repository permissions
--
-- Base repositories may create immutable Snapshot artifacts and running
-- Manifests. Update, delete, lifecycle transition, and publication remain
-- unavailable until separately authorized.

grant insert on public.github_ai_ranking_snapshots to service_role;
grant insert on public.github_ai_analysis_manifests to service_role;

comment on table public.github_ai_ranking_snapshots is
  'Owner-scoped immutable GitHub AI ranking Snapshot artifacts. Service Role may insert and read; update and delete remain unavailable.';

comment on table public.github_ai_analysis_manifests is
  'Owner-scoped GitHub AI analysis lifecycle history. Service Role may insert running Manifests and read; lifecycle update and delete remain unavailable.';
