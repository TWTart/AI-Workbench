'use client';
import { useEffect, useState } from 'react';
import { emptyTemplate, parseImport, unknownMetrics, type ObservationBatch } from './input';
import { searchRows, type Snapshot } from './trend';
type History = {
    id: string;
    runKey: string;
    observedAt: string;
    windowEnd: string;
    profile: ObservationBatch['profile'];
    status: string;
    posts: number;
};
const fmt = (v: number | null, suffix = '') => v === null ? '证据不足' : `${v}${suffix}`;
const metric = (raw: string) => { const m = raw.trim().match(/^(\d+(?:\.\d+)?)(万|亿)?$/); return m ? { value: Math.round(Number(m[1]) * (m[2] === '亿' ? 1e8 : m[2] === '万' ? 1e4 : 1)), raw, precision: m[2] ? 'rounded' as const : 'exact' as const } : { value: null, raw: raw || null, precision: 'unknown' as const }; };
export function CreatorCenter() {
    const [snapshot, setSnapshot] = useState<Snapshot | null>(null), [history, setHistory] = useState<History[]>([]), [loading, setLoading] = useState(true), [error, setError] = useState(''), [notice, setNotice] = useState('');
    const [days, setDays] = useState(1), [selected, setSelected] = useState(''), [query, setQuery] = useState('');
    const [batch, setBatchState] = useState<ObservationBatch>(() => emptyTemplate()), [raw, setRaw] = useState(''), [preview, setPreview] = useState<ObservationBatch | null>(null), [busy, setBusy] = useState(false);
    const [sourceContentId, setSourceContentId] = useState(''), [title, setTitle] = useState(''), [authorId, setAuthorId] = useState(''), [authorName, setAuthorName] = useState(''), [publishedAt, setPublishedAt] = useState(''), [publishedLabel, setPublishedLabel] = useState(''), [views, setViews] = useState(''), [sourceUrl, setSourceUrl] = useState('');
    const [characterName, setCharacterName] = useState(''), [ip, setIp] = useState('鸣潮'), [aliases, setAliases] = useState(''), [evidence, setEvidence] = useState('');
    const [historyId, setHistoryId] = useState(''), [reload, setReload] = useState(0);
    function setBatch(value: ObservationBatch) { setBatchState(value); setPreview(null); }
    function load(id?: string) { setLoading(true); setError(''); setHistoryId(id ?? ''); setReload(n => n + 1); }
    useEffect(() => {
        const controller = new AbortController();
        fetch(`/api/creator-center${historyId ? `?id=${encodeURIComponent(historyId)}` : ''}`, { cache: 'no-store', signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]) })
            .then(async (response) => { const data = await response.json(); if (!response.ok)
            throw new Error(data.error); return data; })
            .then(data => { if (!controller.signal.aborted) {
            setSnapshot(data.snapshot);
            setHistory(data.history);
            setSelected('');
            setLoading(false);
        } })
            .catch(e => { if (!controller.signal.aborted) {
            setError(e instanceof Error && e.name === 'TimeoutError' ? '读取超时，请稍后重试。' : e instanceof Error ? e.message : '读取失败');
            setLoading(false);
        } });
        return () => controller.abort();
    }, [historyId, reload]);
    const window = snapshot?.windows.find(w => w.days === days), rows = window?.rows ?? [], detail = rows.find(r => r.character.id === selected);
    function prepare(value: string) { setError(''); setPreview(null); try {
        setPreview(parseImport(value));
        setRaw(value);
    }
    catch (e) {
        setError(e instanceof Error ? e.message : '无法识别输入');
    } }
    async function save() { if (!preview)
        return; setBusy(true); setError(''); try {
        const r = await fetch('/api/creator-center', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(preview), signal: AbortSignal.timeout(60000) });
        const d = await r.json();
        if (!r.ok)
            throw new Error(d.error);
        setNotice(d.replayed ? '已存在同一批记录，没有重复写入。' : '已保存人工采样及分析历史。');
        setPreview(null);
        await load();
    }
    catch (e) {
        setError(e instanceof Error && e.name === 'TimeoutError' ? '保存响应超时，结果尚未确认。请保留本批编号重试，系统会去重。' : e instanceof Error ? e.message : '保存失败');
    }
    finally {
        setBusy(false);
    } }
    function addPost() { setBatch({ ...batch, posts: [...batch.posts, { sourceContentId, sourceUrl: sourceUrl || null, title, authorId: authorId || null, authorName: authorName || null, publishedAt: publishedAt ? new Date(publishedAt).toISOString() : null, publishedLabel: publishedLabel || null, position: batch.posts.length + 1, metrics: { ...unknownMetrics(), views: metric(views) }, tags: [] }] }); setSourceContentId(''); setSourceUrl(''); setTitle(''); setAuthorId(''); setAuthorName(''); setPublishedAt(''); setPublishedLabel(''); setViews(''); setPreview(null); }
    const control = 'rounded border border-line bg-panel px-3 py-2 text-sm text-ink';
    return <main className="page-ground min-h-screen px-6 py-10 text-ink"><div className="mx-auto max-w-[1480px] space-y-8">
    <header><p className="text-xs tracking-[.24em] text-accent">CREATOR CENTER</p><h1 className="mt-4 text-4xl font-semibold">二次元趋势雷达</h1><p className="mt-3 text-muted">发现值得画的角色，把证据转化成一张创作计划。</p><p className="mt-2 text-sm text-muted">仅分析获准导入的固定搜索样本；不代表全站或全网热度。数据源连接尚未启用。</p></header>
    {error && <div role="alert" className="rounded border border-line bg-panel p-4">{error} <button className="underline" onClick={() => void load()}>重新读取</button></div>}
    {notice && <p role="status">{notice}</p>}
    <section className="flex flex-wrap gap-3" aria-label="排行榜筛选">{[1, 3, 7].map(n => <button key={n} aria-pressed={days === n} className={control} onClick={() => { setDays(n); setSelected(''); }}>{n === 1 ? '24 小时' : `${n} 日`}</button>)}
      <label>历史采样 <select className={control} value={historyId} onChange={e => void load(e.target.value || undefined)}><option value="">最新可用结果</option>{history.map(h => <option value={h.id} key={h.id}>{h.windowEnd.slice(0, 10)} · {h.profile.keyword} · {h.profile.sort} · {h.runKey} · {h.status}</option>)}</select></label>
      <input className={control} aria-label="搜索角色或 IP" placeholder="搜索角色或 IP" value={query} onChange={e => setQuery(e.target.value)}/>
    </section>
    {loading ? <p role="status">正在读取历史样本…</p> : !snapshot ? <section className="rounded border border-line bg-panel p-8"><h2 className="text-xl">暂无分析数据</h2><p className="mt-2 text-muted">导入真实人工采样后生成结果。失败采样不会生成榜单。</p></section> : <>
      <p className="text-sm text-muted">平台：{snapshot.sourcePlatform} · 搜索：{snapshot.profile.keyword} · 截止 {snapshot.windowEnd} · 人工提供，未经平台核验 · {snapshot.algorithm.version}</p>
      {!window?.historyReady && <p className="rounded border border-line p-4">历史样本不足：{days} 日增长需要前后两个完整的 {days} 日可比采样窗口。缺失数据不会按零计算。</p>}
      {!!window?.missingDatePosts && <p>{window.missingDatePosts} 条内容缺少确定发布时间，未计入窗口指标。</p>}
      <div className="grid gap-5 xl:grid-cols-2">{([['heat', '当前最火'], ['velocity', '上升最快'], ['potential', '潜力角色'], ['draw', '最值得画']] as const).map(([field, label]) => {
                const ranked = (window?.rankings[field] ?? []).flatMap(id => rows.filter(r => r.character.id === id));
                return <section className="overflow-hidden rounded border border-line bg-panel" key={field}><h2 className="border-b border-line p-5 text-xl">{label} <span className="text-sm text-muted">Top 10</span></h2>{!ranked.length ? <p className="p-5 text-muted">{(field === 'velocity' || field === 'potential' || field === 'draw') && !window?.historyReady ? '历史样本不足，榜单暂不生成。' : '暂无足够证据，榜单暂不生成。'}</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th className="p-3">角色 / IP</th><th>指标</th><th>样本</th><th>可信度</th></tr></thead><tbody>{searchRows(ranked, query).map(r => <tr className="border-t border-line" key={r.character.id}><td className="p-3"><button className="text-left underline decoration-accent" onClick={() => setSelected(r.character.id)}>{r.character.name}</button><p className="text-xs text-muted">{r.character.ip}</p></td><td>{fmt(r[field], field === 'velocity' ? '%' : '')}</td><td>{r.metrics.posts} 内容 / {r.metrics.authors} 位已知作者</td><td>{r.confidence}/100</td></tr>)}</tbody></table></div>}</section>;
            })}</div>
      <section className="rounded border border-line bg-panel p-5"><h2 className="text-xl">新角色候选</h2><p className="my-2 text-sm text-muted">明确角色称谓 + IP；至少 5 个内容、3 位作者、3 个采样日才自动升级。首次出现不会进入正式榜。</p>{!snapshot.candidates.length ? <p>尚未发现有明确语境的候选。</p> : snapshot.candidates.map(c => <details className="border-t border-line py-3" key={c.id}><summary>{c.name} · {c.ip} · {c.promoted ? '已确认／达到升级门槛' : '待更多证据'} · {c.count} 个内容 / {c.authors} 位作者 / {c.days} 日</summary><p>首次观察 {c.firstSeen}</p>{c.evidence.map(e => <p key={e.contentId}><a href={e.url ?? undefined} target="_blank" rel="noreferrer" className="underline">{e.title}</a></p>)}</details>)}</section>
    </>}
    {detail && <aside className="rounded border-2 border-accent bg-panel p-6" aria-label="角色详情"><div className="flex justify-between"><h2 className="text-2xl">{detail.character.name} · {detail.character.ip}</h2><button onClick={() => setSelected('')}>关闭详情</button></div><p className="my-2 text-muted">别名：{detail.character.aliases.join('、') || '未提供'} · {detail.character.origin}</p><p>热度 {fmt(detail.heat)} · 增长 {fmt(detail.velocity, '%')} · 潜力 {fmt(detail.potential)} · 可信度 {detail.confidence} · {detail.stage}</p>
      <h3 className="mt-5 text-lg">Planning · 今天值得优先画吗？</h3><p>{detail.draw === null ? '证据不足，先观察；可以做构图练习，但不声称这是趋势优选。' : `绘画推荐 ${detail.draw} / 100。${detail.stage === 'Rising' ? '建议在未来 24–72 小时内优先尝试。' : '建议继续观察拥挤度与后续采样，不保证创作收益。'}`}</p><ul className="mt-3 list-disc pl-5">{detail.reasons.map(r => <li key={r}>{r}</li>)}</ul>
      <h3 className="mt-5 text-lg">Creation Assist · 创作 Brief</h3><p>{detail.brief.summary}</p><p>{detail.brief.composition}</p><p>{detail.brief.scene}</p><p>{detail.brief.title}</p><p>{detail.brief.copy}</p>{detail.brief.themes.map(t => <p key={t.name}>{t.name}：{t.count}/{detail.brief.denominator} 个标题含相关词</p>)}<p className="text-sm text-muted">{detail.brief.limitation}</p><ul className="list-disc pl-5">{detail.brief.checklist.map(t => <li key={t}>{t}</li>)}</ul><p>{detail.brief.platformAngles.join('；')}</p>
      <h3 className="mt-5">数据依据</h3>{detail.evidence.map(e => <p key={e.contentId}><a className="underline" href={e.url ?? undefined} target="_blank" rel="noreferrer">{e.title}</a></p>)}<p className="mt-3 text-sm text-muted">历史趋势：使用上方历史采样选择器查看当时保存的结果，旧结果不会随新规则被改写。</p>
    </aside>}
    <section className="rounded border border-line bg-panel p-6"><h2 className="text-2xl">提供人工采样</h2><p className="mt-2 text-muted">使用你通过获准方式取得的搜索结果。每批填写一个已结束的 24 小时发布窗口，固定关键词、排序与采样数量；不要只挑表现好的内容。</p>
      <details className="my-5" open><summary>人工录入</summary><div className="my-3 grid gap-3 md:grid-cols-3">
        <label>采样编号<input className={`${control} w-full`} value={batch.runKey} onChange={e => setBatch({ ...batch, runKey: e.target.value })}/></label>
        <label>来源平台标识<input className={`${control} w-full`} placeholder="填写真实来源的平台标识" value={batch.sourcePlatform} onChange={e => setBatch({ ...batch, sourcePlatform: e.target.value })}/></label>
        <label>关键词<input className={`${control} w-full`} value={batch.profile.keyword} onChange={e => setBatch({ ...batch, profile: { ...batch.profile, keyword: e.target.value } })}/></label>
        <label>实际排序<input className={`${control} w-full`} value={batch.profile.sort} onChange={e => setBatch({ ...batch, profile: { ...batch.profile, sort: e.target.value } })}/></label>
        <label>约定采样条数<input type="number" min="1" max="200" className={`${control} w-full`} value={batch.profile.limit} onChange={e => setBatch({ ...batch, profile: { ...batch.profile, limit: Number(e.target.value) } })}/></label>
        <label>发布窗口开始（含时区）<input className={`${control} w-full`} value={batch.coverage.start} onChange={e => setBatch({ ...batch, coverage: { ...batch.coverage, start: e.target.value } })}/></label>
        <label>发布窗口结束（含时区）<input className={`${control} w-full`} value={batch.coverage.end} onChange={e => setBatch({ ...batch, coverage: { ...batch.coverage, end: e.target.value } })}/></label>
        <label>实际采样时间（含时区）<input className={`${control} w-full`} value={batch.observedAt} onChange={e => setBatch({ ...batch, observedAt: e.target.value })}/></label>
        <label>采样状态<select className={`${control} w-full`} value={batch.coverage.status} onChange={e => setBatch({ ...batch, coverage: { ...batch.coverage, status: e.target.value as ObservationBatch['coverage']['status'] } })}><option value="complete">约定采样已完成（非全站完整）</option><option value="partial">部分结果／未完成</option><option value="failed">采样失败</option></select></label>
        <label>用途<select className={`${control} w-full`} value={batch.profile.purpose} onChange={e => setBatch({ ...batch, profile: { ...batch.profile, purpose: e.target.value as ObservationBatch['profile']['purpose'] } })}><option value="discovery">宽泛 IP / 二次元发现</option><option value="tracking">已知角色追踪</option></select></label>
        <label>可能的 IP（逗号分隔）<input className={`${control} w-full`} value={batch.ips.join(',')} onChange={e => setBatch({ ...batch, ips: e.target.value.split(/[,，]/).map(s => s.trim()) })}/></label>
        <label>采样说明<input className={`${control} w-full`} value={batch.coverage.note} onChange={e => setBatch({ ...batch, coverage: { ...batch.coverage, note: e.target.value } })}/></label>
      </div>
      <h3>添加内容</h3><div className="my-3 grid gap-3 md:grid-cols-3">{([['来源内容 ID', sourceContentId, setSourceContentId], ['标题', title, setTitle], ['作者 ID（未知留空）', authorId, setAuthorId], ['作者名称', authorName, setAuthorName], ['发布日期原文', publishedLabel, setPublishedLabel], ['播放量（可填 1.2万）', views, setViews], ['公开来源链接（未知留空）', sourceUrl, setSourceUrl]] as const).map(([label, value, setter]) => <label key={label}>{label}<input className={`${control} w-full`} value={value} onChange={e => setter(e.target.value)}/></label>)}<label>确定的发布时间（未知留空）<input className={`${control} w-full`} type="datetime-local" value={publishedAt} onChange={e => setPublishedAt(e.target.value)}/></label></div><button className={control} disabled={!sourceContentId || !title} onClick={addPost}>加入本批</button><p className="my-2">本批 {batch.posts.length} 条（显示顺序即采样位置）</p>{batch.posts.map((p, i) => <p key={`${p.sourceContentId}-${i}`}>{p.position}. {p.title} <button className="underline" onClick={() => setBatch({ ...batch, posts: batch.posts.filter((_, n) => n !== i).map((v, n) => ({ ...v, position: n + 1 })) })}>移除</button></p>)}
      <details className="my-4"><summary>确认角色与别名（可选，需先核对证据）</summary><div className="grid gap-3 md:grid-cols-2">{([['角色名', characterName, setCharacterName], ['所属 IP', ip, setIp], ['别名（逗号分隔）', aliases, setAliases], ['确认依据或参考链接', evidence, setEvidence]] as const).map(([label, value, setter]) => <label key={label}>{label}<input className={`${control} w-full`} value={value} onChange={e => setter(e.target.value)}/></label>)}</div><button className={control} disabled={!characterName || !ip || !evidence} onClick={() => { setBatch({ ...batch, characters: [...batch.characters, { name: characterName, ip, aliases: aliases.split(/[,，]/).filter(Boolean), evidence }] }); setCharacterName(''); }}>加入角色确认</button><p>{batch.characters.map(c => `${c.ip} / ${c.name}`).join('；')}</p></details>
      <button className={control} onClick={() => prepare(JSON.stringify(batch))}>检查本批并预览</button></details>
      <details><summary>导入结构化 JSON 文件或文本</summary><p className="my-2 text-sm text-muted">文件选择请从 Downloads 中选取。仅解析数据，不执行网页、脚本或访问来源链接。</p><input aria-label="选择 Observation JSON" type="file" accept=".json,application/json" onChange={async (e) => { const f = e.target.files?.[0]; if (f) {
        if (f.size > 256000) {
            setError('单批最多 256 KB');
            return;
        }
        prepare(await f.text());
    } }}/><textarea className={`${control} my-3 min-h-48 w-full font-mono`} aria-label="Observation JSON 文本" value={raw} onChange={e => { setRaw(e.target.value); setPreview(null); }}/><button className={control} onClick={() => prepare(raw)}>检查文件内容</button><button className={`${control} ml-3`} onClick={() => { setRaw(JSON.stringify(emptyTemplate(), null, 2)); setPreview(null); }}>填入空白模板</button></details>
      {preview && <div className="mt-5 border-t border-line pt-5"><h3 className="text-lg">导入预览</h3><p>{preview.runKey} · {preview.profile.keyword} · {preview.posts.length} 条 · {preview.characters.length} 项人工角色确认</p><p>{preview.coverage.start} 至 {preview.coverage.end} · {preview.coverage.status}</p><p className="text-sm text-muted">将按本次预览保存不可变记录。编号相同且内容一致时不重复写入。</p><button className={`${control} mt-3`} disabled={busy} onClick={() => void save()}>{busy ? '正在保存…' : '确认保存这批人工样本'}</button></div>}
    </section>
  </div></main>;
}
