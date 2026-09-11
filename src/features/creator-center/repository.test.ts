import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/admin', () => ({ createSupabaseAdminClient: vi.fn() }));
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { creatorRepository } from './repository';
import { emptyTemplate } from './input';
import type { Artifact } from './service';
const artifact: Artifact = { id: 'a'.repeat(64), digest: 'a'.repeat(64), batch: { ...emptyTemplate(), sourcePlatform: 'fixture-platform' }, snapshot: null };
const finish = vi.fn();
const rpc = vi.fn(() => ({ abortSignal: finish }));
const query = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(), abortSignal: finish };
const from = vi.fn(() => query);
beforeEach(() => { vi.clearAllMocks(); vi.mocked(createSupabaseAdminClient).mockReturnValue({ from, rpc } as never); });
describe('Creator runtime storage boundary', () => {
    it('reads only the owner artifacts without a platform-specific schema', async () => {
        finish.mockResolvedValue({ data: [{ artifact }], error: null });
        expect(await creatorRepository.read('owner')).toEqual([artifact]);
        expect(query.eq).toHaveBeenCalledWith('owner_id', 'owner');
    });
    it('fails closed on retired or unknown history without modifying it', async () => {
        finish.mockResolvedValue({ data: [{ artifact: { ...artifact, batch: { ...artifact.batch, schemaVersion: 'retired-version' } } }], error: null });
        await expect(creatorRepository.read('owner')).rejects.toMatchObject({ code: 'UNSUPPORTED_HISTORY' });
        expect(rpc).not.toHaveBeenCalled();
    });
    it('appends only through the existing RPC and propagates revision conflict', async () => {
        finish.mockResolvedValue({ data: false, error: null });
        expect(await creatorRepository.append('owner', artifact, 0)).toBe(false);
        expect(rpc).toHaveBeenCalledWith('append_creator_observation', { p_owner: 'owner', p_expected: 0, p_artifact: artifact });
        expect(from).not.toHaveBeenCalled();
    });
});
