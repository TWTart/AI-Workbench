import 'server-only';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import type { Json } from '@/lib/supabase/database.types';
import { CreatorError } from './input';
import type { Artifact, CreatorRepository } from './service';
export const creatorRepository: CreatorRepository = {
    async read(owner) {
        const db = createSupabaseAdminClient();
        const { data, error } = await db.from('creator_observation_artifacts').select('artifact').eq('owner_id', owner).order('revision', { ascending: true }).limit(1000).abortSignal(AbortSignal.timeout(15000));
        if (error)
            throw new CreatorError('STORAGE_UNAVAILABLE', 'Creator 存储未配置或暂不可用，请检查专属迁移与服务端配置', 503);
        const artifacts = (data ?? []).map(row => row.artifact as unknown as Artifact);
        if (artifacts.some(a => a?.batch?.schemaVersion !== 'creator-observation-v2'))
            throw new CreatorError('UNSUPPORTED_HISTORY', '存储含不受支持的历史输入版本；已停止读取与追加，原始历史未修改', 409);
        return artifacts;
    },
    async append(owner, artifact, expectedCount) {
        if (expectedCount >= 1000)
            throw new CreatorError('CAPACITY', '已达到 1000 批历史容量，请先归档并扩展存储；不会自动删除历史', 409);
        const { data, error } = await createSupabaseAdminClient().rpc('append_creator_observation', { p_owner: owner, p_expected: expectedCount, p_artifact: artifact as unknown as Json }).abortSignal(AbortSignal.timeout(15000));
        if (error)
            throw new CreatorError('WRITE_FAILED', '保存失败，本次结果未发布。可使用相同采样编号安全重试', 503);
        return data === true;
    },
};
