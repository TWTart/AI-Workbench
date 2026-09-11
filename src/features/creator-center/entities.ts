import { CreatorError, entityKey, normalize, type CharacterDefinition, compareText, type Observation as ObservationBatch, type NormalizedPost as Post } from './input';
export type Evidence = {
    contentId: string;
    title: string;
    url: string | null;
    authorId: string | null;
    observedAt: string;
};
export type Candidate = {
    id: string;
    name: string;
    ip: string;
    firstSeen: string;
    count: number;
    authors: number;
    days: number;
    confidence: number;
    evidence: Evidence[];
    promoted: boolean;
};
export type Character = CharacterDefinition & {
    id: string;
    origin: 'user-confirmed' | 'rule-promoted';
};
export const evidenceOf = (p: Post, b: ObservationBatch): Evidence => ({ contentId: p.contentId, title: p.title, url: p.sourceUrl, authorId: p.authorId, observedAt: b.observedAt });
const excluded = /^(角色|共鸣者|新角色|游戏|攻略|版本|剧情|皮肤|官方|作者|战斗演示|抽卡|PV|CP|实机|视频)$/i;
export function resolveEntities(batches: ObservationBatch[]) {
    const chars = new Map<string, Character>();
    for (const b of batches)
        for (const c of b.characters) {
            const id = entityKey(c.ip, c.name), old = chars.get(id);
            if (old && JSON.stringify(old.aliases.map(normalize).sort()) !== JSON.stringify(c.aliases.map(normalize).sort()))
                throw new CreatorError('ENTITY_CONFLICT', '已有角色别名不可由新批次静默替换；请保留原别名');
            chars.set(id, { ...c, id, origin: 'user-confirmed' });
        }
    const found = new Map<string, {
        name: string;
        ip: string;
        evidence: Map<string, Evidence>;
        days: Set<string>;
    }>();
    for (const b of batches) {
        if (b.coverage.status === 'failed' || b.profile.purpose !== 'discovery')
            continue;
        for (const p of b.posts) {
            // Explicit role cues only; never promote arbitrary human names or hashtags.
            const names = [...p.title.matchAll(/(?:共鸣者|角色|干员)\s*[「『【“"]([^」』】”"\n]{2,16})[」』】”"]/g)].map(m => m[1]);
            const ips = b.ips.filter(ip => normalize(p.title).includes(normalize(ip)));
            if (ips.length !== 1)
                continue;
            for (const name of names) {
                if (excluded.test(name) || /[×xX/＋+]/.test(name))
                    continue;
                const id = entityKey(ips[0], name);
                const entry = found.get(id) ?? { name, ip: ips[0], evidence: new Map<string, Evidence>(), days: new Set<string>() };
                if (!entry.evidence.has(p.contentId) && ![...entry.evidence.values()].some(e => normalize(e.title) === normalize(p.title))) {
                    entry.evidence.set(p.contentId, evidenceOf(p, b));
                    entry.days.add(b.coverage.start);
                }
                found.set(id, entry);
            }
        }
    }
    const candidates: Candidate[] = [...found.entries()].map(([id, f]) => {
        const evidence = [...f.evidence.values()].sort((a, b) => compareText(a.observedAt, b.observedAt) || compareText(a.contentId, b.contentId));
        const authors = new Set(evidence.map(e => e.authorId).filter(Boolean)).size;
        const promoted = evidence.length >= 5 && authors >= 3 && f.days.size >= 3;
        if (promoted && !chars.has(id))
            chars.set(id, { id, name: f.name, ip: f.ip, aliases: [], evidence: '明确角色称谓，至少 5 个独立内容 / 3 位作者 / 3 个采样日', origin: 'rule-promoted' });
        return { id, name: f.name, ip: f.ip, firstSeen: evidence[0].observedAt, count: evidence.length, authors, days: f.days.size, confidence: Math.min(.85, .15 * authors + .1 * f.days.size), evidence: evidence.slice(0, 10), promoted: chars.has(id) };
    }).sort((a, b) => b.count - a.count || compareText(a.id, b.id));
    const characters = [...chars.values()].sort((a, b) => compareText(a.id, b.id));
    return { characters, candidates };
}
function contains(title: string, alias: string) {
    const a = normalize(alias), t = normalize(title);
    if (/^[a-z0-9]+$/.test(a))
        return new RegExp(`(^|[^a-z0-9])${a}([^a-z0-9]|$)`, 'i').test(title.normalize('NFKC'));
    return a.length >= 2 && t.includes(a);
}
export function matchCharacters(title: string, characters: Character[]): Character[] {
    const hits = characters.filter(c => [c.name, ...c.aliases].some(a => contains(title, a)));
    const explicit = hits.filter(c => contains(title, c.ip));
    if (explicit.length)
        return explicit.filter(c => !explicit.some(other => other.id !== c.id && normalize(other.ip) === normalize(c.ip) && [c.name, ...c.aliases].some(a => contains(title, a) && [other.name, ...other.aliases].some(b => normalize(a) === normalize(b)))));
    return hits.filter(c => !hits.some(other => other.id !== c.id && [c.name, ...c.aliases].some(a => [other.name, ...other.aliases].some(b => normalize(a) === normalize(b)))));
}
