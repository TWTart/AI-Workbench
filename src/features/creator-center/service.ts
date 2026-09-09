import { createHash } from 'node:crypto';
import { CreatorError, parseImport, profileKey, toObservation, type ObservationBatch } from './input';
import { analyze, type Snapshot } from './trend';
export type Artifact = {
    id: string;
    digest: string;
    batch: ObservationBatch;
    snapshot: Snapshot | null;
};
export interface CreatorRepository {
    read(owner: string): Promise<Artifact[]>;
    append(owner: string, artifact: Artifact, expectedCount: number): Promise<boolean>;
}
export const canonical = (v: unknown): string => v === null || typeof v !== 'object' ? JSON.stringify(v) : Array.isArray(v) ? `[${v.map(canonical).join(',')}]` : `{${Object.entries(v).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([k, val]) => `${JSON.stringify(k)}:${canonical(val)}`).join(',')}}`;
export const digestOf = (v: unknown) => createHash('sha256').update(canonical(v)).digest('hex');
export async function importObservation(repo: CreatorRepository, owner: string, raw: string, now = new Date()) {
    const batch = parseImport(raw, now), digest = digestOf(batch);
    for (let attempt = 0; attempt < 3; attempt++) {
        const artifacts = await repo.read(owner);
        const same = artifacts.find(a => a.batch.runKey === batch.runKey || a.digest === digest);
        if (same) {
            if (same.digest !== digest)
                throw new CreatorError('RUN_CONFLICT', '采样编号已存在，内容不同；不可覆盖历史', 409);
            return { artifact: same, replayed: true };
        }
        // A profile/window is an immutable observation; changing only runKey cannot inflate evidence.
        const slot = artifacts.find(a => profileKey(a.batch) === profileKey(batch) && a.batch.coverage.start === batch.coverage.start && a.batch.coverage.status === 'complete');
        if (slot)
            throw new CreatorError('SAMPLE_EXISTS', '该搜索规则与日期已有采样记录；不可通过新编号重复计数', 409);
        const snapshot = batch.coverage.status === 'failed' ? null : analyze([...artifacts.map(a => toObservation(a.batch)), toObservation(batch)], toObservation(batch));
        const artifact = { id: digest, digest, batch, snapshot };
        if (await repo.append(owner, artifact, artifacts.length))
            return { artifact, replayed: false };
    }
    throw new CreatorError('CONCURRENT_IMPORT', '另一个导入正在写入，请稍后重试', 409);
}
