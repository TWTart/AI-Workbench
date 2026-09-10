import { afterAll, beforeAll, describe, it, expect } from 'vitest';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const enabled = process.env.CREATOR_PG_TEST === '1';
describe.skipIf(!enabled)('Creator PostgreSQL transactional persistence', () => {
    let dir: string, bin: string, started = false;
    const sql = (query: string) => execFileSync(join(bin, 'psql'), ['-h', dir, '-p', '55489', '-U', 'creator_test', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-Atc', query], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    const owner = '11111111-1111-4111-8111-111111111111';
    beforeAll(() => { bin = execFileSync('pg_config', ['--bindir'], { encoding: 'utf8' }).trim(); dir = mkdtempSync(join(tmpdir(), 'creator-pg-')); execFileSync(join(bin, 'initdb'), ['-D', join(dir, 'data'), '-U', 'creator_test', '--auth=trust', '--no-locale'], { stdio: 'pipe' }); execFileSync(join(bin, 'pg_ctl'), ['-D', join(dir, 'data'), '-l', join(dir, 'postgres.log'), '-o', `-k ${dir} -h '' -p 55489`, '-w', 'start'], { stdio: 'pipe' }); started = true; sql(`create role anon;create role authenticated;create role service_role bypassrls;alter default privileges in schema public grant all on tables to service_role;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values ('${owner}');`); sql(readFileSync('supabase/migrations/202609090001_creator_observation_artifacts.sql', 'utf8')); expect(sql("select has_table_privilege('service_role','public.creator_observation_artifacts','UPDATE');")).toBe('t'); sql(readFileSync('supabase/migrations/202609100001_creator_runtime_least_privilege.sql', 'utf8')); }, 30000);
    afterAll(() => { if (started)
        execFileSync(join(bin, 'pg_ctl'), ['-D', join(dir, 'data'), '-m', 'fast', '-w', 'stop'], { stdio: 'pipe' }); });
    const denied = (role: string, statement: string) => {
        // Only SQLSTATE 42501 is success: a CHECK failure is not a permission denial.
        expect(() => sql(`set role ${role};do $test$ begin ${statement}; raise exception 'EXPECTED_PERMISSION_DENIAL'; exception when insufficient_privilege then null; end $test$;`)).not.toThrow();
    };
    it('removes default table grants despite BYPASSRLS and keeps RPC execute', () => {
        expect(sql("select rolbypassrls from pg_roles where rolname='service_role';")).toBe('t');
        for (const privilege of ['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'])
            expect(sql(`select has_table_privilege('service_role','public.creator_observation_artifacts','${privilege}');`)).toBe('f');
        expect(sql("select has_table_privilege('service_role','public.creator_observation_artifacts','SELECT'),has_function_privilege('service_role','public.append_creator_observation(uuid,integer,jsonb)','EXECUTE');")).toBe('t|t');
    });
    it('denies all direct browser access with permission errors', () => {
        for (const role of ['anon', 'authenticated']) {
            denied(role, 'perform 1 from public.creator_observation_artifacts');
            denied(role, "insert into public.creator_observation_artifacts default values");
            denied(role, 'update public.creator_observation_artifacts set artifact=artifact');
            denied(role, 'delete from public.creator_observation_artifacts');
            denied(role, `perform public.append_creator_observation('${owner}',0,'{}')`);
        }
    });
    it('denies browser roles both writes and privileged RPC', () => { expect(() => sql('set role anon;select * from public.creator_observation_artifacts;')).toThrow(); expect(() => sql(`set role authenticated;select public.append_creator_observation('${owner}',0,'{}');`)).toThrow(); });
    it('atomically inserts and rejects a stale revision', () => { const id = 'a'.repeat(64), payload = JSON.stringify({ id, digest: id, batch: { runKey: 'test' }, snapshot: null }); expect(sql(`set role service_role;select public.append_creator_observation('${owner}',0,'${payload}');`)).toBe('SET\nt'); expect(sql(`set role service_role;select public.append_creator_observation('${owner}',0,'${payload}');`)).toBe('SET\nf'); expect(sql('select count(*) from public.creator_observation_artifacts;')).toBe('1'); });
    it('rolls back invalid insertion and denies update/delete', () => { expect(() => sql(`set role service_role;select public.append_creator_observation('${owner}',1,'{}');`)).toThrow(); expect(sql('select count(*) from public.creator_observation_artifacts;')).toBe('1'); expect(() => sql('set role service_role;delete from public.creator_observation_artifacts;')).toThrow(); expect(() => sql("set role service_role;update public.creator_observation_artifacts set run_key='changed';")).toThrow(); });
    it('rejects missing digest rather than allowing SQL unknown checks', () => { const payload = JSON.stringify({ id: 'b'.repeat(64), batch: { runKey: 'invalid' }, snapshot: null }); expect(() => sql(`set role service_role;select public.append_creator_observation('${owner}',1,'${payload}');`)).toThrow(); expect(() => sql(`set role service_role;select public.append_creator_observation('${owner}',null,'${payload}');`)).toThrow(); expect(sql('select count(*) from public.creator_observation_artifacts;')).toBe('1'); });    it('preserves existing history while allowing another append only via RPC', () => {
        const before = sql('select artifact::text from public.creator_observation_artifacts order by revision;');
        denied('service_role', 'update public.creator_observation_artifacts set artifact=artifact');
        denied('service_role', 'delete from public.creator_observation_artifacts');
        denied('service_role', 'truncate public.creator_observation_artifacts');
        denied('service_role', 'insert into public.creator_observation_artifacts default values');
        expect(sql('select artifact::text from public.creator_observation_artifacts order by revision;')).toBe(before);
        const id = 'c'.repeat(64), payload = JSON.stringify({ id, digest: id, batch: { runKey: 'second-append' }, snapshot: null });
        expect(sql(`set role service_role;select public.append_creator_observation('${owner}',1,'${payload}');`)).toBe('SET\nt');
        expect(sql('select count(*) from public.creator_observation_artifacts;')).toBe('2');
        expect(sql('select artifact::text from public.creator_observation_artifacts where revision=1;')).toBe(before);
    });

});
