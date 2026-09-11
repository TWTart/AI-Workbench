import { normalize, profileKey, compareText, type Observation as ObservationBatch, type NormalizedPost as Post } from './input';
import { evidenceOf, matchCharacters, resolveEntities, type Character, type Evidence } from './entities';
export const ALGORITHM = { version: 'trend-v2', entityVersion: 'character-rules-v1', minPosts: 5, minAuthors: 3, authorCap: 3, viewCap: 100000, sampleCoverageCeiling: .7 } as const;
export type Metrics = {
    posts: number;
    authors: number;
    effectivePosts: number;
    medianViews: number | null;
    highPerformers: number | null;
    completeness: number;
    concentration: number;
    missingDates: number;
};
export type TrendRow = {
    character: Character;
    metrics: Metrics;
    heat: number | null;
    velocity: number | null;
    authorGrowth: number | null;
    potential: number | null;
    confidence: number;
    draw: number | null;
    stage: string;
    reasons: string[];
    evidence: Evidence[];
    brief: ReturnType<typeof briefFor>;
};
const day = 86400000;
const round = (x: number) => Math.round(x * 10) / 10;
const clamp = (x: number) => Math.max(0, Math.min(100, x));
function measure(posts: Post[]): Metrics {
    const counts = new Map<string, number>();
    for (const p of posts)
        if (p.authorId)
            counts.set(p.authorId, (counts.get(p.authorId) ?? 0) + 1);
    const views = posts.flatMap(p => p.metrics.views.value === null ? [] : [p.metrics.views.value]).sort((a, b) => a - b);
    const sum = views.reduce((a, b) => a + b, 0);
    const authorConcentration = posts.length ? Math.max(0, ...counts.values()) / posts.length : 0;
    const viewConcentration = sum ? Math.max(...views) / sum : 0;
    return { posts: posts.length, authors: counts.size, effectivePosts: [...counts.values()].reduce((sum, n) => sum + Math.min(n, ALGORITHM.authorCap), 0), medianViews: views.length ? (views[Math.floor((views.length - 1) / 2)] + views[Math.floor(views.length / 2)]) / 2 : null, highPerformers: views.length ? views.filter(v => v >= 10000).length : null, completeness: posts.length ? posts.filter(p => p.authorId && p.metrics.views.value !== null).length / posts.length : 0, concentration: Math.max(authorConcentration, viewConcentration), missingDates: posts.filter(p => !p.publishedAt).length };
}
function briefFor(c: Character, evidence: Evidence[]) {
    const themes = [['新皮肤', /皮肤|新衣|服装/], ['剧情／PV', /剧情|PV|预告|动画/], ['战斗／动作', /战斗|动作|技能|实机/], ['双人互动', /双人|互动|CP|同框/]] as const;
    const distribution = themes.map(([name, re]) => ({ name, count: evidence.filter(e => re.test(e.title)).length, evidence: evidence.filter(e => re.test(e.title)).map(e => e.contentId) })).filter(t => t.count > 0);
    const lead = [...distribution].sort((a, b) => b.count - a.count)[0]?.name;
    return { summary: lead ? `样本标题中出现${lead}相关内容；尚未验证内容画面或官方原因。` : '标题证据不足，暂不能确认上涨原因。', themes: distribution, denominator: evidence.length,
        composition: lead === '战斗／动作' ? '创作建议：对角线动作构图，突出角色轮廓与运动方向。' : '创作建议：半身主角构图，保留能识别角色的服饰与轮廓。',
        scene: '创作建议：使用 IP 相关场景；先核对官方设定，避免把爆料当作事实。',
        title: `标题方向：${c.name}｜${lead ?? '角色印象'}创作练习`,
        copy: '文案方向：解释选用的角色元素与构图取舍，并注明参考来源。',
        platformAngles: ['内容形式：从草图到完成的创作过程', '图文平台：构图与角色细节拆解（仅策划）'],
        checklist: ['核对角色与服饰设定', '打开证据链接检查语境', '选定一个主题并完成构图草图'],
        limitation: '关键词可重叠；分母为此窗口可识别角色的内容标题。构图、动作与场景是建议，不是从画面测得的事实。' };
}
export function analyze(all: ObservationBatch[], source: ObservationBatch) {
    const key = profileKey(source), end = Date.parse(source.coverage.end), asOf = Date.parse(source.observedAt);
    const known = all.filter(b => Date.parse(b.observedAt) <= asOf);
    const { characters, candidates } = resolveEntities(known);
    const comparable = known.filter(b => profileKey(b) === key && Date.parse(b.coverage.end) <= end);
    // One sample per day/profile: re-imports cannot increase counts. Latest report wins, including partial/failure.
    const byDay = new Map<string, ObservationBatch>();
    for (const b of [...comparable].sort((a, b) => compareText(a.observedAt, b.observedAt)))
        byDay.set(b.coverage.start, b);
    const windows = ([1, 3, 7] as const).map(days => {
        const current: ObservationBatch[] = [], previous: ObservationBatch[] = [];
        for (let i = 0; i < days * 2; i++) {
            const b = byDay.get(new Date(end - (i + 1) * day).toISOString());
            if (b)
                (i < days ? current : previous).push(b);
        }
        const complete = (bs: ObservationBatch[]) => bs.length === days && bs.every(b => b.coverage.status === 'complete');
        const collect = (bs: ObservationBatch[]) => {
            const posts = new Map<string, {
                post: Post;
                batch: ObservationBatch;
            }>();
            for (const b of [...bs].sort((a, b) => compareText(a.observedAt, b.observedAt)))
                if (b.coverage.status !== 'failed')
                    for (const p of b.posts)
                        if (p.publishedAt)
                            posts.set(p.contentId, { post: p, batch: b });
            const titles = new Set<string>();
            return [...posts.values()].filter(v => { const key = normalize(v.post.title); if (titles.has(key))
                return false; titles.add(key); return true; });
        };
        const now = collect(current), before = collect(previous);
        const historyReady = complete(current) && complete(previous);
        const rows: TrendRow[] = characters.map(c => {
            const belongs = (p: Post) => matchCharacters(p.title, characters).some(hit => hit.id === c.id);
            const hits = now.filter(v => belongs(v.post)), old = before.filter(v => belongs(v.post));
            const metrics = measure(hits.map(v => v.post)), base = measure(old.map(v => v.post));
            const undated = new Set(current.filter(b => b.coverage.status !== 'failed').flatMap(b => b.posts.filter(p => !p.publishedAt && belongs(p)).map(p => p.contentId))).size;
            metrics.missingDates = undated;
            metrics.completeness *= metrics.posts / Math.max(1, metrics.posts + undated);
            const enough = metrics.posts >= ALGORITHM.minPosts && metrics.authors >= ALGORITHM.minAuthors;
            const baselineEnough = base.posts >= ALGORITHM.minPosts && base.authors >= ALGORITHM.minAuthors;
            const velocity = historyReady && enough && baselineEnough ? round((metrics.effectivePosts - base.effectivePosts) / base.effectivePosts * 100) : null;
            const authorGrowth = velocity !== null ? round((metrics.authors - base.authors) / base.authors * 100) : null;
            const breadth = Math.min(1, metrics.authors / 10), size = Math.min(1, metrics.posts / 20);
            const continuity = (current.filter(b => b.coverage.status === 'complete').length + previous.filter(b => b.coverage.status === 'complete').length) / (days * 2);
            const confidence = round(100 * ALGORITHM.sampleCoverageCeiling * (.25 * size + .25 * breadth + .25 * metrics.completeness + .25 * continuity) * (1 - .5 * metrics.concentration));
            // Missing views contribute no invented zero: renormalize the available volume/breadth components.
            const volumeHeat = 35 * Math.log1p(metrics.effectivePosts) / Math.log(31) + 35 * Math.log1p(metrics.authors) / Math.log(21);
            const heat = metrics.authors === 0 ? null : round(clamp(metrics.medianViews === null ? volumeHeat / .7 : volumeHeat + 30 * Math.log1p(Math.min(metrics.medianViews, ALGORITHM.viewCap)) / Math.log1p(ALGORITHM.viewCap)));
            const broad = velocity !== null && velocity > 20 && (authorGrowth ?? 0) > 20 && metrics.concentration < .65;
            const potential = velocity !== null && heat !== null ? round(clamp(Math.max(0, velocity) * .2 + Math.max(0, authorGrowth ?? 0) * .2) * (1 - heat / 150) * confidence / 100) : null;
            const crowded = heat !== null && heat >= 65 && velocity !== null && velocity < 10 && metrics.authors >= 15;
            const draw = velocity !== null && heat !== null ? round(clamp((.35 * heat + .35 * Math.min(100, Math.max(0, velocity)) + .3 * (potential ?? 0)) * (confidence / 100) * (broad ? 1 : 0.7) - (crowded ? 10 : 0))) : null;
            const stage = !historyReady ? 'Warming up' : velocity === null ? 'Insufficient evidence' : velocity < -20 ? 'Cooling' : crowded ? 'Saturated' : broad ? 'Rising' : heat !== null && heat >= 65 ? 'Hot' : 'Emerging';
            const evidence = hits.map(v => evidenceOf(v.post, v.batch));
            const reasons = [metrics.medianViews === null ? '播放量未知：热度仅使用内容与作者分量重新归一；不可与完整指标热度直接等同。' : '热度使用作者限额内容、作者数与截尾播放量中位数。', `${days} 日固定样本：${metrics.posts} 个内容、${metrics.authors} 位已知作者；每作者最多计 ${ALGORITHM.authorCap} 个内容贡献。`, historyReady ? '相邻等长窗口的采样记录齐备（非全站覆盖）。' : '历史不连续或采样未完成，增长指标不发布。', velocity === null ? '增长证据不足；不生成最值得画分数。' : `有效内容增长 ${velocity}%，独立作者增长 ${authorGrowth}%。`, metrics.concentration >= .65 ? '单作者／单内容贡献集中，可信度与推荐下调。' : broad ? '内容与作者同时增加，支持样本内广泛升温。' : '尚无广泛作者增长证据。'];
            return { character: c, metrics, heat, velocity, authorGrowth, potential, confidence, draw, stage, reasons, evidence: evidence.slice(0, 20), brief: briefFor(c, evidence) };
        }).filter(r => r.metrics.posts > 0);
        const ranked = (field: 'heat' | 'velocity' | 'potential' | 'draw') => rows.filter(r => r[field] !== null).sort((a, b) => (b[field] ?? 0) - (a[field] ?? 0) || compareText(a.character.id, b.character.id)).slice(0, 10).map(r => r.character.id);
        return { days, historyReady, missingDatePosts: current.reduce((n, b) => n + b.posts.filter(p => !p.publishedAt).length, 0), rows, rankings: { heat: ranked('heat'), velocity: ranked('velocity'), potential: ranked('potential'), draw: ranked('draw') } };
    });
    return { algorithm: ALGORITHM, sourceRun: source.runKey, profile: source.profile, profileKey: key, observedAt: source.observedAt, windowEnd: source.coverage.end, provenance: source.provenance, sourcePlatform: source.sourcePlatform, inputSource: source.inputSource, entityCatalog: characters, scope: `${source.sourcePlatform} 固定搜索样本内趋势；不是全站或全网排名`, candidates, windows };
}
export type Snapshot = ReturnType<typeof analyze>;
export const searchRows = (rows: TrendRow[], query: string) => rows.filter(r => normalize(r.character.name + r.character.ip + r.character.aliases.join(' ')).includes(normalize(query)));
