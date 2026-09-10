# Creator Preview migration acceptance — 2026-09-10

Status: migration applied; acceptance BLOCKED by service_role excess privileges. No Production SQL, deployment, push, merge, tag or business-code modification.

Target independently rechecked through authenticated CLI projects list: ai-workbench-preview / xaqzeytphjbtzbrdvqbr / ACTIVE_HEALTHY, distinct from protected snmxfdcyepgcnlnjrbri. CLI 2.117.0 used explicit --linked --project-ref override, with no default project-ref file. CLI emitted its internal Initialising login role message; no Auth configuration changes were requested.

Executed [transaction file](preview-evidence/creator-migration.transaction.sql), wrapping exactly supabase/migrations/202609090001_creator_observation_artifacts.sql with BEGIN/COMMIT and local lock/statement timeouts. Source SHA256 1d764c107bd013f1656bc2ec30877b0b885b06e88d38e9e74f8738fe52f2d55f; executed SHA256 8a8c6ad197afaa29da829b5ee4bd8899b5653c839178e1926bf6c7c781a8af0e. CLI exit 0, followed by direct object verification. No blanket db push or migration ledger repair.

## Database results

- creator_observation_artifacts exists, RLS enabled.
- Three unique indexes exist: primary(owner_id,id), unique(owner_id,revision), unique(owner_id,run_key).
- append_creator_observation(uuid,integer,jsonb) exists.
- anon/authenticated effective SELECT/INSERT/UPDATE/DELETE/EXECUTE privileges all false. Actual SELECT, INSERT and RPC attempts in the test transaction correctly raised insufficient_privilege.
- service_role SELECT, INSERT and RPC succeeded inside the explicitly marked PREVIEW_TEST_ONLY_20260910 transaction. Stale revision returned false; duplicate and invalid/missing-digest payloads rejected; subsequent UPDATE permission test failed.
- Blocking finding: service_role inherited broad table privileges from the environment. Effective ACL includes UPDATE/DELETE/TRUNCATE/REFERENCES/TRIGGER/MAINTAIN in addition to SELECT/INSERT. The audited migration revoked PUBLIC/anon/authenticated but never revoked preexisting service_role default grants. Therefore GRANT SELECT,INSERT did not narrow effective permissions. Local isolated tests lacked these Supabase defaults, explaining the discrepancy.
- Actual UPDATE reached a CHECK constraint instead of being rejected for insufficient privilege. Entire test transaction aborted; independent query verified zero Creator rows afterward. No fixture was committed and no existing Auth user was created or changed.
- Existing 16 public base tables and public/auth schema fingerprint remain identical across 1480 captured catalog objects: c12bc02aea58242c87d6bb6c9d704459. Evidence covers relations/ACL/RLS, columns, defaults, constraints, indexes, functions/ACL, user triggers and policies. This is schema comparison, not a comparison of all existing business data or external Auth settings.

## Validation

Creator domain/API: 60 PASS. Full suite: 784 PASS, 4 opt-in tests skipped in default run. Separately enabled isolated PostgreSQL suite: 4 PASS. Typecheck and ESLint PASS. Build initially blocked by Google Fonts network access; approved network retry completed successfully. git diff --check PASS.

## Rollback and next gate

Failed Preview test transaction rollback is verified by zero residual rows. The applied additive DDL has been retained; no DROP or schema rollback was executed. Operational rollback remains disable/revert Creator application access while retaining its empty table; destructive DDL rollback has not been exercised and is not claimed verified.

Do not import the first real batch yet. Proposed follow-up, requiring separate approval because only the already audited migration was authorized: revoke ALL table privileges from service_role on this new Creator table, then grant only SELECT,INSERT; do not alter global default privileges or any old table. Record it as a forward-only corrective migration and add a test reproducing Supabase default grants before rerunning remote permission checks. No correction has been executed in this round.

App HTTP-to-Preview end-to-end is not yet verified; local app env still targets the original project. Database role/RPC tests do not replace real Preview app Owner-session acceptance.

Git at handoff: feature/creator-center-v1; HEAD c7c7da7e2bd7957619ea7c57c932f7544f0a764d. Workspace has authorized CLI dependency/lockfile/.gitignore changes and governance/evidence updates, uncommitted. No business implementation changes.
