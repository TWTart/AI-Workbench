import { z } from 'zod';
export const MAX_IMPORT_BYTES = 256000;
const text = z.string().trim().min(1).max(160);
const instant = z.string().datetime({ offset: true }).transform(v => new Date(v).toISOString());
const metric = z.object({ value: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).nullable(), raw: z.string().max(40).nullable(), precision: z.enum(['exact', 'rounded', 'unknown']) }).strict().refine(v => (v.value === null) === (v.precision === 'unknown'), '未知指标必须为 null');
export const unknownMetrics = () => ({ views: { value: null, raw: null, precision: 'unknown' as const }, likes: { value: null, raw: null, precision: 'unknown' as const }, favorites: { value: null, raw: null, precision: 'unknown' as const }, comments: { value: null, raw: null, precision: 'unknown' as const }, shares: { value: null, raw: null, precision: 'unknown' as const } });
const sourceUrl = z.string().url().max(2000).refine(value => { try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password && !u.search && !u.hash; } catch { return false; } }, '来源链接仅接受无凭据、查询参数和片段的 HTTPS 地址').nullable();
export const characterSchema = z.object({ name: text, ip: text, aliases: z.array(text).max(30), evidence: z.string().trim().min(1).max(500) }).strict();
export const batchSchema = z.object({
    schemaVersion: z.literal('creator-observation-v2'),
    inputSource: z.literal('manual-observation'),
    sourcePlatform: z.string().regex(/^[a-z][a-z0-9-]{0,39}$/),
    provenance: z.literal('user-provided'),
    runKey: text,
    observedAt: instant,
    profile: z.object({ keyword: text, sort: text, limit: z.number().int().min(1).max(200), purpose: z.enum(['discovery', 'tracking']) }).strict(),
    coverage: z.object({ start: instant, end: instant, status: z.enum(['complete', 'partial', 'failed']), note: z.string().max(500) }).strict(),
    ips: z.array(text).min(1).max(30),
    characters: z.array(characterSchema).max(100),
    posts: z.array(z.object({
        sourceContentId: text, sourceUrl,
        title: z.string().trim().min(1).max(500),
        authorId: text.nullable(), authorName: z.string().max(100).nullable(),
        publishedAt: instant.nullable(), publishedLabel: z.string().max(100).nullable(),
        position: z.number().int().min(1).max(200),
        metrics: z.object({ views: metric, likes: metric, favorites: metric, comments: metric, shares: metric }).strict(),
        tags: z.array(text).max(50),
    }).strict()).max(200),
}).strict();
export type ObservationBatch = z.infer<typeof batchSchema>;
export type CharacterDefinition = z.infer<typeof characterSchema>;
export type Post = ObservationBatch['posts'][number];
export class CreatorError extends Error {
    constructor(public code: string, message: string, public status = 400) { super(message); }
}
export function parseImport(raw: string, now = new Date()): ObservationBatch {
    if (new TextEncoder().encode(raw).length > MAX_IMPORT_BYTES)
        throw new CreatorError('TOO_LARGE', '单批最多 256 KB', 413);
    let json: unknown;
    try {
        json = JSON.parse(raw);
    }
    catch {
        throw new CreatorError('INVALID_JSON', '请输入有效 JSON');
    }
    const result = batchSchema.safeParse(json);
    if (!result.success)
        throw new CreatorError('INVALID_INPUT', result.error.issues.slice(0, 4).map(i => `${i.path.join('.')}: ${i.message}`).join('；'));
    const b = result.data;
    const start = Date.parse(b.coverage.start), end = Date.parse(b.coverage.end), observed = Date.parse(b.observedAt);
    if (end - start !== 86400000 || end > observed || observed > now.getTime())
        throw new CreatorError('INVALID_TIME', '每批覆盖一个完整 24 小时；采样须在窗口结束后，且不能来自未来');
    if (b.posts.length > b.profile.limit || (b.coverage.status === 'failed' && b.posts.length))
        throw new CreatorError('INVALID_COVERAGE', '结果超过采样规模，或失败任务包含结果');
    const byId = new Map<string, Post>();
    const positions = new Set<number>();
    for (const p of b.posts) {
        if (p.position > b.profile.limit)
            throw new CreatorError('INVALID_POSITION', '位置超出采样规模');
        if (p.publishedAt && (Date.parse(p.publishedAt) < start || Date.parse(p.publishedAt) >= end))
            throw new CreatorError('OUTSIDE_WINDOW', '发布时间不在本批声明的窗口中；不确定时使用 null 并保留原始标签');
        const old = byId.get(p.sourceContentId);
        if (old && JSON.stringify(old) !== JSON.stringify(p))
            throw new CreatorError('CONFLICTING_POST', '同一内容 ID 的重复记录存在冲突');
        if (!old && positions.has(p.position))
            throw new CreatorError('CONFLICTING_POSITION', '不同内容不能占据同一结果位置');
        byId.set(p.sourceContentId, p);
        positions.add(p.position);
    }
    b.posts = [...byId.values()].sort((a, c) => a.position - c.position);
    return b;
}
export const normalize = (s: string) => s.normalize('NFKC').toLocaleLowerCase('en').replace(/[\s#＃·・_-]/g, '');
export const entityKey = (ip: string, name: string) => `${normalize(ip)}::${normalize(name)}`;
export const profileKey = (b: Pick<ObservationBatch, 'profile' | 'ips' | 'sourcePlatform'> & { inputSource: string }) => JSON.stringify([b.sourcePlatform, b.inputSource, normalize(b.profile.keyword), b.profile.sort, b.profile.limit, b.profile.purpose, [...b.ips].map(normalize).sort()]);
export function emptyTemplate(): ObservationBatch {
    const end = new Date();
    end.setUTCHours(0, 0, 0, 0);
    return { schemaVersion: 'creator-observation-v2', inputSource: 'manual-observation', sourcePlatform: '', provenance: 'user-provided', runKey: '请填写唯一采样编号', observedAt: new Date().toISOString(), profile: { keyword: '鸣潮', sort: 'latest', limit: 30, purpose: 'discovery' }, coverage: { start: new Date(+end - 86400000).toISOString(), end: end.toISOString(), status: 'complete', note: '人工固定搜索样本；complete 仅表示约定采样完成，不代表全站完整' }, ips: ['鸣潮'], characters: [], posts: [] };
}

// Import adapter boundary: downstream entities/trends only see stable content IDs and source URLs.
export type NormalizedPost = Post & { contentId: string };
export type Observation = Omit<ObservationBatch, 'posts' | 'inputSource' | 'schemaVersion'> & { inputSource: string; posts: NormalizedPost[] };
export function toObservation(batch: ObservationBatch): Observation {
    return { ...batch, posts: batch.posts.map(post => ({ ...post, contentId: JSON.stringify([batch.sourcePlatform, post.sourceContentId]), authorId: post.authorId === null ? null : JSON.stringify([batch.sourcePlatform, post.authorId]) })) };
}
export const compareText = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
