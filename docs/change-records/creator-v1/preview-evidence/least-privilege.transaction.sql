BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
-- Runtime reads directly; all appends use the existing SECURITY DEFINER RPC.
-- Revoke inherited creation-time table grants, including privileges beyond DML.
-- Do not alter global defaults, the RPC, or any existing business table.
revoke all privileges on table public.creator_observation_artifacts from service_role;
grant select on table public.creator_observation_artifacts to service_role;

COMMIT;
