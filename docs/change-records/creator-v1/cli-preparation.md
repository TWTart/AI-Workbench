# Supabase CLI connection preparation — 2026-09-10

Scope: CLI installation, user-completed official login, read-only environment inspection. No migration execution is authorized in this round.

- Node v26.5.1; npm 11.17.0; package-lock.json is the existing package-manager lockfile.
- Installed official npm supabase 2.117.0 as exact devDependency; MIT; repository https://github.com/supabase/cli. Bundled README confirms npm -D installation. Edge official docs access failed; official npm metadata and bundled documentation were inspected instead. No third-party wrapper or custom implementation.
- Verified CLI version 2.117.0. Existing lockfile package entries unchanged; eight packages added. No audit-fix or business dependency upgrades. Existing npm lifecycle warnings were not broadly approved.
- CLI requires its standard ~/.supabase directory; initial sandbox EPERM resolved by approved execution. No existing project config.toml or .temp/project-ref found.
- Official login started with --no-browser --agent no --output-format text. Awaiting user verification code in local terminal. Login NOT VERIFIED. Never record credentials or ephemeral login URLs here.
- Known local app project ref snmxfdcyepgcnlnjrbri remains unchanged. Prior dashboard identified separate ai-workbench-preview / xaqzeytphjbtzbrdvqbr. Project inventory, account identity and deployment environment mapping need authenticated read-only reconfirmation. No project linked in this round.
- Historical recovery update: subsequent dashboard observations showed Healthy and no health advisory; user SQL screenshots showed both Creator table and RPC absent. These supersede the earlier paused-state observation, but are not a current full schema inventory.

## Migration audit

Only supabase/migrations/202609090001_creator_observation_artifacts.sql: new creator_observation_artifacts table; composite primary key (owner_id,id), unique(owner_id,revision), unique(owner_id,run_key), hence three backing unique indexes. Foreign key to auth.users(id); no change to auth.users. JSON shape/size/identity and revision constraints. New append_creator_observation(uuid,integer,jsonb) function, SECURITY DEFINER with empty search_path and qualified table references, owner advisory lock and revision/capacity checks. No new trigger, enum or type. No DROP, TRUNCATE, rename, or existing-table ALTER; only enables RLS on the newly created table.

RLS/grants: anon/authenticated/PUBLIC have no table or RPC access; service_role gets SELECT/INSERT and RPC EXECUTE. No user RLS policies are created: access is deliberately server-only. The privileged RPC trusts the server-supplied owner; correctness requires the existing Owner API boundary and protected service-role secret. RLS alone does not enforce isolation for the privileged backend. Remote verification of effective privileges and existing defaults remains pending.

Preview readiness is conditional: verify current objects absent, auth.users and standard roles exist, inspect base schema and migration history before applying. This round executed no db push/reset/seed, migrations, link, schema diff against a shadow database, production writes, deployment, push, merge or tag.

Next: user completes official local login; authenticated read-only project/branch inventory; inspect explicit Preview schema. If database password is required, pause for secure local entry. No migration without a further user confirmation.

## Authenticated read-only inspection — 2026-09-10

CLI projects list succeeded with authenticated access. Organization bwkvnjzvqbaygbchubew has two accessible projects, both ACTIVE_HEALTHY, PostgreSQL 17.6.1.155, us-west-2:

- TWTart's Project / snmxfdcyepgcnlnjrbri: matches unchanged local app Supabase URL; treated as protected original/production target. Live Vercel environment mapping was not independently retrieved this round.
- ai-workbench-preview / xaqzeytphjbtzbrdvqbr: independent existing project, not a branch of the first. Both projects returned an empty additional branches list. Prior dashboard organization identity was TWTart's workbench; CLI success verifies credentials and project access, not an independently retrieved account email.

Preview inspection used official `supabase db query --linked --project-ref xaqzeytphjbtzbrdvqbr` with SELECT-only SQL. CLI printed “Initialising login role...” as its internal connection setup; no user Auth configuration or business data changes were requested. No SQL query against Production was executed.

Preview public schema has 16 base tables, all with RLS enabled: ai_discovery_snapshots, appointments, departments, doctor_statuses, doctors, github_ai_analysis_manifests, github_ai_daily_pipeline_claims, github_ai_ingestion_runs, github_ai_ingestion_source_artifacts, github_ai_ranking_snapshots, github_ai_rankings, github_ai_repositories, github_ai_repository_categories, github_ai_repository_metrics, hospitals, watchlist. The database is not structurally empty; existing row contents were not inspected. auth.users contains one user and has a primary key. Required anon/authenticated/service_role roles exist. Creator table and function both absent. No supabase_migrations.schema_migrations table exists.

Do not use blanket db push: missing CLI migration ledger with existing base tables risks replaying historical DDL. Future authorization should apply only the reviewed Creator migration within a transaction, then verify effective privileges and rollback behavior. Structural prerequisites pass, but effective RLS/RPC/write verification remains pending until the migration is separately authorized. No claim of exact equivalence between every Preview and Production schema definition.

No config.toml or .temp/project-ref exists; no default link created. Explicit target ref works without asking for a database password. CLI .temp cache is gitignored. Existing app configuration and dependencies remain unchanged except the authorized CLI addition.

Preparation is complete to the extent of authenticated Preview schema access and migration static review. Stop before migration. Next proposed command after separate approval: `npx --no-install supabase db query --linked --project-ref xaqzeytphjbtzbrdvqbr --file <reviewed-transaction-wrapped-Creator-migration.sql>`; the transaction wrapper must contain only the existing Creator migration, not the historical chain. No db reset, seed, production deployment, push, merge or tag.
