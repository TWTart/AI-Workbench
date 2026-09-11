import { describe, it, expect } from 'vitest';
import { parseImport, emptyTemplate, toObservation, profileKey, type ObservationBatch, type Post, unknownMetrics } from './input';
import { matchCharacters, resolveEntities as resolveNormalizedEntities } from './entities';
import { ALGORITHM, analyze as analyzeNormalized } from './trend';
import { digestOf, importObservation, type Artifact, type CreatorRepository } from './service';
const analyze = (all: ObservationBatch[], source: ObservationBatch) => analyzeNormalized(all.map(toObservation), toObservation(source));
const resolveEntities = (all: ObservationBatch[]) => resolveNormalizedEntities(all.map(toObservation));
const DAY = 86400000, START = Date.parse('2026-08-01T00:00:00Z');
const contentId = (n: number) => `fixture-content-${n}`;
function post(n: number, day: number, author = String(n)): Post { return { sourceContentId: contentId(n), sourceUrl: `https://example.invalid/content/${n}`, tags: [], title: `测试IP 角色「测试角色」战斗演示 ${n}`, authorId: author, authorName: '测试作者', publishedAt: new Date(START + day * DAY + 3600000).toISOString(), publishedLabel: null, position: 1, metrics: { ...unknownMetrics(), views: { value: 100, raw: '100', precision: 'exact' } } }; }
function batch(d = 0, n = 6): ObservationBatch { return { ...emptyTemplate(), sourcePlatform: 'fixture-platform', runKey: `fixture-${d}`, observedAt: new Date(START + (d + 1) * DAY + 1000).toISOString(), profile: { keyword: '测试IP', sort: 'latest', limit: 100, purpose: 'discovery' }, coverage: { start: new Date(START + d * DAY).toISOString(), end: new Date(START + (d + 1) * DAY).toISOString(), status: 'complete', note: 'TEST FIXTURE — synthetic, never production' }, ips: ['测试IP'], characters: [{ name: '测试角色', ip: '测试IP', aliases: ['TestCharacter'], evidence: 'Test fixture only' }], posts: Array.from({ length: n }, (_, i) => ({ ...post(1000 * d + i + 1, d), position: i + 1 })) }; }
class Memory implements CreatorRepository {
    items: Artifact[] = [];
    async read() { return [...this.items]; }
    async append(_owner: string, a: Artifact, count: number) { if (this.items.length !== count)
        return false; this.items.push(a); return true; }
}
const now = new Date('2026-09-09T00:00:00Z');
const parse = (b: unknown) => parseImport(JSON.stringify(b), now);
describe('Observation input', () => {
    it('validates manual provenance and preserves unknowns', () => expect(parse(batch()).posts[0].metrics.comments.value).toBeNull());
    it('rejects credentials and arbitrary extra fields', () => expect(() => parse({ ...batch(), cookie: 'secret' })).toThrow());
    it('rejects unknown input versions', () => expect(() => parse({ ...batch(), schemaVersion: 'next' })).toThrow());
    it('rejects future observations', () => expect(() => parse({ ...batch(), observedAt: '2030-01-01T00:00:00Z' })).toThrow());
    it('rejects non-adjacent/day duration definitions', () => { const b = batch(); b.coverage.end = b.coverage.start; expect(() => parse(b)).toThrow(); });
    it('rejects negative metrics', () => { const b = batch(); b.posts[0].metrics.views.value = -1; expect(() => parse(b)).toThrow(); });
    it('requires unknown value to remain null', () => { const b = batch(); b.posts[0].metrics.views.precision = 'unknown'; expect(() => parse(b)).toThrow(); });
    it('preserves rounded numbers explicitly', () => { const b = batch(); b.posts[0].metrics.views = { value: 12000, raw: '1.2万', precision: 'rounded' }; expect(parse(b).posts[0].metrics.views.precision).toBe('rounded'); });
    it('collapses exact duplicated cards', () => { const b = batch(); b.posts.push(b.posts[0]); expect(parse(b).posts).toHaveLength(6); });
    it('rejects conflicting duplicate content ID', () => { const b = batch(); b.posts.push({ ...b.posts[0], title: '另一份内容' }); expect(() => parse(b)).toThrow(); });
    it('rejects duplicate positions', () => { const b = batch(); b.posts[1].position = 1; expect(() => parse(b)).toThrow(); });
    it('does not infer unknown publication dates', () => { const b = batch(); b.posts[0].publishedAt = null; b.posts[0].publishedLabel = '昨天'; expect(parse(b).posts[0].publishedAt).toBeNull(); });
    it('rejects outside-window dates', () => { const b = batch(); b.posts[0].publishedAt = b.coverage.end; expect(() => parse(b)).toThrow(); });
    it('failed samples cannot carry observations', () => { const b = batch(); b.coverage.status = 'failed'; expect(() => parse(b)).toThrow(); });
    it('enforces byte limits', () => expect(() => parseImport(' '.repeat(256001))).toThrow());
});
describe('Character identity and discovery', () => {
    it('matches English alias and IP-scoped names', () => { const cs = resolveEntities([batch()]).characters; expect(matchCharacters('TestCharacter', cs)).toHaveLength(1); expect(matchCharacters('MyTestCharacterExtra', cs)).toHaveLength(0); });
    it('does not merge same name in different IPs', () => { const b = batch(); b.characters.push({ ...b.characters[0], ip: '另一IP' }); const cs = resolveEntities([b]).characters; expect(matchCharacters('测试角色', cs)).toHaveLength(0); expect(matchCharacters('另一IP 测试角色', cs).map(c => c.ip)).toEqual(['另一IP']); });
    it('does not resolve conflicting alias in same IP', () => { const b = batch(); b.characters.push({ name: '其他角色', ip: '测试IP', aliases: ['测试角色'], evidence: 'Test' }); expect(matchCharacters('测试IP 测试角色', resolveEntities([b]).characters)).toHaveLength(0); });
    it('discovers unseeded candidate but does not promote a single run', () => { const b = batch(); b.characters = []; const r = resolveEntities([b]); expect(r.candidates).toHaveLength(1); expect(r.characters).toHaveLength(0); });
    it('promotes only repeated independent evidence', () => { const bs = [0, 1, 2].map(d => ({ ...batch(d), characters: [] })); expect(resolveEntities(bs).characters[0].origin).toBe('rule-promoted'); });
    it('does not count reimport as new evidence or promote author flooding', () => { const b = batch(); b.characters = []; b.posts = b.posts.map(p => ({ ...p, authorId: '1' })); expect(resolveEntities([b, b, b]).characters).toHaveLength(0); });
    it('rejects arbitrary names, author names and CP labels as candidates', () => { const b = batch(); b.characters = []; b.posts = b.posts.map(p => ({ ...p, title: '测试IP 张三 今天拍摄 CP 活动' })); expect(resolveEntities([b]).candidates).toHaveLength(0); });
    it('deduplicates copy titles across content identifiers for candidate evidence', () => { const b = batch(); b.characters = []; b.posts = b.posts.map(p => ({ ...p, title: '测试IP 角色「测试角色」' })); expect(resolveEntities([b]).candidates[0].count).toBe(1); });
});
describe('Trend windows and ranking', () => {
    it('accepts normalized observations with opaque platform identifiers', () => { const b = toObservation(batch()); b.inputSource = 'test-future-source'; b.posts = b.posts.map((p, n) => ({ ...p, contentId: `other:${n}`, sourceUrl: `https://example.invalid/${n}` })); const row = analyzeNormalized([b], b).windows[0].rows[0]; expect(row.metrics.posts).toBe(6); expect(row.evidence[0].url).toBe('https://example.invalid/0'); });
    it('missing dates reduce completeness rather than disappearing from confidence', () => { const b = batch(); b.posts[0].publishedAt = null; const row = analyze([b], b).windows[0].rows[0]; expect(row.metrics.missingDates).toBe(1); expect(row.metrics.completeness).toBeCloseTo(5 / 6); });
    it('unknown views are not measured zero views', () => { const b = batch(); b.posts = b.posts.map(p => ({ ...p, metrics: unknownMetrics() })); const row = analyze([b], b).windows[0].rows[0]; expect(row.metrics.medianViews).toBeNull(); expect(row.metrics.highPerformers).toBeNull(); expect(row.reasons[0]).toContain('播放量未知'); });
    it('even-sized view distributions use the mean of their middle values', () => { const b = batch(); b.posts.forEach((p, i) => { p.metrics.views.value = i * 10; }); expect(analyze([b], b).windows[0].rows[0].metrics.medianViews).toBe(25); });
    it('heat and velocity rank independently and rankings stop at ten', () => {
        const a = batch(0, 30), b = batch(1, 30);
        const characters = Array.from({ length: 12 }, (_, i) => ({ name: `Hero${String.fromCharCode(65 + i)}`, ip: '测试IP', aliases: [], evidence: 'Fixture' }));
        a.characters = characters; b.characters = characters;
        a.posts.forEach((p, i) => { p.title = `测试IP ${i < 20 ? 'HeroA' : 'HeroB'} 内容 ${i}`; p.metrics.views.value = i < 20 ? 100000 : 100; });
        b.posts.forEach((p, i) => { p.title = `测试IP ${i < 10 ? 'HeroA' : 'HeroB'} 内容 ${i + 30}`; p.metrics.views.value = i < 10 ? 100000 : 100; });
        const w = analyze([a, b], b).windows[0];
        expect(w.rankings.heat[0]).toContain('heroa'); expect(w.rankings.velocity[0]).toContain('herob');
        const many = batch(2, 12); many.characters = characters;
        many.posts.forEach((p, i) => { p.title = `测试IP ${characters[i].name} 内容`; });
        expect(analyze([many], many).windows[0].rankings.heat).toHaveLength(10);
    });
    it('keeps heat but suppresses unsupported growth', () => { const s = analyze([batch()], batch()); expect(s.windows[0].rows[0].heat).toBeGreaterThan(0); expect(s.windows[0].rows[0].velocity).toBeNull(); expect(s.windows[0].rankings.draw).toHaveLength(0); });
    it('computes broad creator growth independently from heat', () => { const a = batch(0, 6), b = batch(1, 12); const row = analyze([a, b], b).windows[0].rows[0]; expect(row.velocity).toBe(100); expect(row.authorGrowth).toBe(100); expect(row.stage).toBe('Rising'); expect(row.draw).not.toBeNull(); expect(row.potential).toBeGreaterThan(0); });
    it('requires 14 comparable days for adjacent 7 day growth', () => { const bs = Array.from({ length: 14 }, (_, i) => batch(i)); expect(analyze(bs, bs[13]).windows[2].historyReady).toBe(true); expect(analyze(bs.slice(1), bs[13]).windows[2].historyReady).toBe(false); });
    it('missing day/failed/partial sample cannot become zero growth', () => { const a = batch(), b = batch(1); a.coverage.status = 'partial'; const r = analyze([a, b], b).windows[0]; expect(r.historyReady).toBe(false); expect(r.rows[0].velocity).toBeNull(); });
    it('different budget or IP context is not a comparable profile', () => { const a = batch(), b = batch(1); b.profile.limit = 50; expect(analyze([a, b], b).windows[0].historyReady).toBe(false); b.profile.limit = 100; b.ips.push('其他'); expect(profileKey(a)).not.toBe(profileKey(b)); });
    it('unknown authors do not count as independent people', () => { const b = batch(); b.posts = b.posts.map(p => ({ ...p, authorId: null })); const w = analyze([b], b).windows[0]; expect(w.rows[0].metrics.authors).toBe(0); expect(w.rows[0].heat).toBeNull(); expect(w.rankings.heat).toEqual([]); });
    it('huge views alone cannot create broad growth', () => { const a = batch(), b = batch(1); b.posts[0].metrics.views.value = 99999999; const row = analyze([a, b], b).windows[0].rows[0]; expect(row.velocity).toBe(0); expect(row.stage).not.toBe('Rising'); expect(row.metrics.concentration).toBeGreaterThan(.99); });
    it('one author flooding is capped and cannot get velocity', () => { const a = batch(), b = batch(1, 30); b.posts = b.posts.map(p => ({ ...p, authorId: '1' })); const row = analyze([a, b], b).windows[0].rows[0]; expect(row.metrics.effectivePosts).toBe(3); expect(row.velocity).toBeNull(); });
    it('small baseline cannot produce dramatic growth percentages', () => { const a = batch(0, 1), b = batch(1, 30); expect(analyze([a, b], b).windows[0].rows[0].velocity).toBeNull(); });
    it('no character or no results does not create mock rankings', () => { const b = batch(0, 0); expect(analyze([b], b).windows[0].rows).toEqual([]); });
    it('does not time-bin unknown publication labels', () => { const b = batch(); b.posts[0].publishedAt = null; const w = analyze([b], b).windows[0]; expect(w.missingDatePosts).toBe(1); expect(w.rows[0].metrics.posts).toBe(5); });
    it('records immutable algorithm/config and evidence-linked brief', () => { const b = batch(), s = analyze([b], b); expect(s.algorithm).toEqual(ALGORITHM); expect(s.windows[0].rows[0].brief.themes[0].evidence).toContain(JSON.stringify([b.sourcePlatform, b.posts[0].sourceContentId])); expect(s.provenance).toBe('user-provided'); });
    it('as-of calculation cannot see future observations', () => { const a = batch(), b = batch(1); expect(analyze([a, b], a)).toEqual(analyze([a], a)); });
    it('declining activity enters cooling lifecycle', () => { const a = batch(0, 20), b = batch(1, 6); expect(analyze([a, b], b).windows[0].rows[0].stage).toBe('Cooling'); });
});
describe('Immutable import and concurrency', () => {
    it('same run is idempotent and preserves prior snapshot', async () => { const repo = new Memory(), b = batch(); const first = await importObservation(repo, 'owner', JSON.stringify(b), now); const second = await importObservation(repo, 'owner', JSON.stringify(b), now); expect(second.replayed).toBe(true); expect(repo.items).toHaveLength(1); expect(second.artifact.snapshot).toEqual(first.artifact.snapshot); });
    it('key ordering does not change digest', () => expect(digestOf({ a: 1, b: 2 })).toBe(digestOf({ b: 2, a: 1 })));
    it('changed data with same runKey conflicts', async () => { const r = new Memory(), b = batch(); await importObservation(r, 'o', JSON.stringify(b), now); b.posts[0].title = 'changed'; await expect(importObservation(r, 'o', JSON.stringify(b), now)).rejects.toThrow('不可覆盖'); });
    it('new runKey cannot inflate same completed day', async () => { const r = new Memory(), b = batch(); await importObservation(r, 'o', JSON.stringify(b), now); b.runKey = 'other'; await expect(importObservation(r, 'o', JSON.stringify(b), now)).rejects.toThrow('已有采样'); });
    it('concurrent identical input publishes once', async () => { const r = new Memory(), raw = JSON.stringify(batch()); const results = await Promise.all([importObservation(r, 'o', raw, now), importObservation(r, 'o', raw, now)]); expect(r.items).toHaveLength(1); expect(results.some(v => v.replayed)).toBe(true); });
    it('failed sample preserves history and supports an explicit recovery attempt', async () => { const r = new Memory(), b = batch(); b.posts = []; b.coverage.status = 'failed'; await importObservation(r, 'o', JSON.stringify(b), now); const recovered = batch(); recovered.runKey = 'recovery'; await importObservation(r, 'o', JSON.stringify(recovered), now); expect(r.items[0].snapshot).toBeNull(); expect(r.items[1].snapshot).not.toBeNull(); });
    it('same-time recovery uses import order rather than lexical runKey', async () => { const r = new Memory(); await importObservation(r, 'o', JSON.stringify(batch()), now); const failed = batch(1); failed.posts = []; failed.coverage.status = 'failed'; failed.runKey = 'z-failure'; await importObservation(r, 'o', JSON.stringify(failed), now); const recovered = batch(1); recovered.runKey = 'a-recovery'; const result = await importObservation(r, 'o', JSON.stringify(recovered), now); expect(result.artifact.snapshot?.windows[0].historyReady).toBe(true); });
    it('storage errors never publish partial state', async () => { const r: CreatorRepository = { read: async () => [], append: async () => { throw new Error('storage'); } }; await expect(importObservation(r, 'o', JSON.stringify(batch()), now)).rejects.toThrow('storage'); });
});


describe('Platform-neutral boundary', () => {
    it('accepts opaque author IDs and preserves missing links and independent metrics', () => {
        const b = batch(); b.posts[0].authorId = 'author-hex-id'; b.posts[0].sourceUrl = null;
        b.posts[0].metrics = { ...unknownMetrics(), likes: { value: 450, raw: '450', precision: 'exact' } };
        const p = parse(b).posts[0]; expect(p.authorId).toBe('author-hex-id'); expect(p.sourceUrl).toBeNull();
        expect(p.metrics.views.value).toBeNull(); expect(p.metrics.likes.value).toBe(450);
    });
    it('does not turn likes into views or heat', () => {
        const b = batch(); b.posts = b.posts.map(p => ({ ...p, metrics: unknownMetrics() }));
        const before = analyze([b], b); b.posts.forEach(p => { p.metrics.likes = { value: 999999, raw: '999999', precision: 'exact' }; });
        expect(analyze([b], b).windows[0].rows[0].heat).toBe(before.windows[0].rows[0].heat);
        expect(analyze([b], b).windows[0].rows[0].metrics.medianViews).toBeNull();
    });
    it('namespaces equal content and author IDs across platforms', () => {
        const a = batch(), b = { ...a, sourcePlatform: 'another-platform' };
        expect(toObservation(a).posts[0].contentId).not.toBe(toObservation(b).posts[0].contentId);
        expect(toObservation(a).posts[0].authorId).not.toBe(toObservation(b).posts[0].authorId);
        expect(profileKey(a)).not.toBe(profileKey(b));
    });
    it('does not combine platforms or different actual sorts into growth history', () => {
        const a = batch(), b = batch(1); b.sourcePlatform = 'another-platform';
        expect(analyze([a, b], b).windows[0].historyReady).toBe(false);
        b.sourcePlatform = a.sourcePlatform; b.profile.sort = 'relevance';
        expect(analyze([a, b], b).windows[0].historyReady).toBe(false);
    });
    it('rejects retired input versions and incomplete blank templates', () => {
        expect(() => parse({ ...batch(), schemaVersion: 'creator-observation-v1' })).toThrow();
        expect(() => parse(emptyTemplate())).toThrow();
    });
    it.each(['not a URL', 'javascript:alert(1)', 'http://example.invalid/post', 'https://user:password@example.invalid/p', 'https://example.invalid/p?token=secret', 'https://example.invalid/p#secret'])(
        'rejects unsafe or credential-bearing source URL %s', url => { const b = batch(); b.posts[0].sourceUrl = url; expect(() => parse(b)).toThrow(); }
    );
    it('preserves tags, metrics and nullable evidence through append and replay', async () => {
        const b = batch(); b.posts[0].tags = ['角色', '新皮肤']; b.posts[0].sourceUrl = null;
        const repo = new Memory(); const first = await importObservation(repo, 'owner', JSON.stringify(b), now);
        const replay = await importObservation(repo, 'owner', JSON.stringify(b), now);
        expect(replay.replayed).toBe(true); expect(first.artifact.batch.posts[0].tags).toEqual(['角色', '新皮肤']);
        expect(first.artifact.snapshot?.windows[0].rows[0].evidence[0].url).toBeNull();
    });
});
