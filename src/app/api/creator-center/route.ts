import { NextResponse } from 'next/server';
import { authorizeOwnerApi } from '@/lib/auth/api';
import { creatorRepository } from '@/features/creator-center/repository';
import { importObservation } from '@/features/creator-center/service';
import { CreatorError, MAX_IMPORT_BYTES } from '@/features/creator-center/input';
export const dynamic = 'force-dynamic';
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
function failure(e: unknown) { return e instanceof CreatorError ? json({ code: e.code, error: e.message }, e.status) : json({ code: 'UNAVAILABLE', error: 'Creator 服务暂不可用' }, 503); }
export async function GET(request: Request) {
    const auth = await authorizeOwnerApi();
    if (!auth.ok)
        return auth.response;
    try {
        const artifacts = await creatorRepository.read(auth.owner.userId);
        const ordered = [...artifacts].sort((a, b) => b.batch.coverage.end.localeCompare(a.batch.coverage.end) || b.batch.observedAt.localeCompare(a.batch.observedAt));
        const id = new URL(request.url).searchParams.get('id');
        const selected = id ? ordered.find(a => a.id === id) : ordered.find(a => a.snapshot);
        if (id && !selected)
            return json({ error: '历史记录不存在' }, 404);
        return json({ snapshot: selected?.snapshot ?? null, history: ordered.map(a => ({ id: a.id, runKey: a.batch.runKey, observedAt: a.batch.observedAt, windowEnd: a.batch.coverage.end, profile: a.batch.profile, status: a.batch.coverage.status, posts: a.batch.posts.length })) });
    }
    catch (e) {
        return failure(e);
    }
}
export async function POST(request: Request) {
    const auth = await authorizeOwnerApi();
    if (!auth.ok)
        return auth.response;
    if (request.headers.get('origin') !== new URL(request.url).origin)
        return json({ error: '导入必须来自本站页面' }, 403);
    if (!request.headers.get('content-type')?.startsWith('application/json'))
        return json({ error: '仅支持 JSON Observation' }, 415);
    try {
        const reader = request.body?.getReader();
        if (!reader)
            return json({ error: '没有导入内容' }, 400);
        const chunks: Uint8Array[] = [];
        let bytes = 0;
        while (true) {
            const { done, value } = await reader.read();
            if (done)
                break;
            bytes += value.length;
            if (bytes > MAX_IMPORT_BYTES) {
                await reader.cancel();
                return json({ error: '单批最多 256 KB' }, 413);
            }
            chunks.push(value);
        }
        const raw = Buffer.concat(chunks).toString('utf8');
        const result = await importObservation(creatorRepository, auth.owner.userId, raw);
        return json({ id: result.artifact.id, replayed: result.replayed, status: result.artifact.batch.coverage.status });
    }
    catch (e) {
        return failure(e);
    }
}
