# Creator least-privilege acceptance — 2026-09-10

PASS: approved correction applied only to ai-workbench-preview / xaqzeytphjbtzbrdvqbr. Original project snmxfdcyepgcnlnjrbri was not queried with SQL or modified. Project identity was rechecked using authenticated projects list immediately before work. CLI 2.117.0 used explicit --linked --project-ref; no default link, db push, global privilege edit, Auth setting change or business-code change.

## Design and actual preflight

Existing repository reads the table and appends exclusively through append_creator_observation. Reuse existing PostgreSQL GRANT/REVOKE and SECURITY DEFINER RPC; no new dependency or implementation abstraction. Table and function owned by postgres; table RLS enabled; service_role has BYPASSRLS. Actual service_role table grants before correction: SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN. anon/authenticated have none. RPC is SECURITY DEFINER, search_path empty, EXECUTE only postgres/service_role. Its existing settings require no changes.

Migration: supabase/migrations/202609100001_creator_runtime_least_privilege.sql. Exactly two statements: REVOKE ALL PRIVILEGES on the Creator table FROM service_role; GRANT SELECT back. It is a forward-only permission correction, not a destructive schema migration. Runtime appends still work through postgres-owned RPC. BYPASSRLS remains true but cannot bypass missing table grants. No need to change default privileges: creation-time defaults do not continuously regrant permissions on existing objects.

## Verified after correction

- service_role: table SELECT only. Direct INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN false. RPC EXECUTE true.
- anon/authenticated: table permissions all false, RPC EXECUTE false.
- postgres retains administrative ownership and privileges; intentionally outside application immutability boundary.
- RPC owner/security/search_path/ACL unchanged.
- Actual Preview role tests: anonymous and authenticated SELECT/INSERT/UPDATE/DELETE/RPC denied with insufficient_privilege. service_role direct INSERT/UPDATE/DELETE/TRUNCATE denied with insufficient_privilege; SELECT and RPC append succeed.
- Two Preview fixtures appended in one transaction, stale revision returns false, duplicate/invalid/missing-digest input rejected, original artifact unchanged after denied modifications and after the second append. Entire successful test transaction ends in ROLLBACK. Independent query confirms zero remaining Creator rows.
- Strengthened local tests reproduce broad creation-time default grants before applying the correction, assert effective grants despite BYPASSRLS, and only accept permission-denied SQLSTATE; a CHECK constraint failure cannot falsely pass the immutability test.
- Original 16-table public/auth schema catalog fingerprint before and after: c12bc02aea58242c87d6bb6c9d704459 over 1480 captured objects. No change to checked old relations, RLS/ACL, columns/defaults, constraints, indexes, functions/ACL, user triggers or policies. Global default privileges and existing modules were not modified.

## Regression and limits

Local PostgreSQL 7 PASS; Creator domain/API 60 PASS; full ordinary suite 784 PASS (the 7 opt-in PostgreSQL tests are skipped in that default run and were separately run). Typecheck, Lint, Build, git diff --check PASS. Tests cover existing AI Intelligence/Hospital/Finance/Auth/Cron behavior; no production runtime check or deployment performed.

Database-side first-real-batch prerequisites now PASS. This does not configure the app to use Preview: current local .env.local still points to the original project. Before importing via UI, verify an isolated Preview app configuration and Owner login targeting xaqzeytphjbtzbrdvqbr. This round did not access Preview secrets, change app env or import real Observations. No unconditional UI import readiness claim.

No rollback of the applied permission correction: transaction rollback was exercised only for fixtures; preserving least privilege is the intended state. No DROP, schema recreation or fixture DELETE was needed. No push/merge/tag/production deployment.

Evidence: preview-evidence/least-* SQL and normalized JSON results. Earlier failed acceptance records are retained as historical; this report supersedes their unresolved service_role blocker.

Local implementation commit: 5ceb3a6 (CLI dependency/cache ignore, two-statement corrective migration, PostgreSQL regression coverage). Branch feature/creator-center-v1. Documentation/evidence committed separately; no remote Git operations.
