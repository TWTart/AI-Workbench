"use client";

import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { AuthPanel } from "@/features/hospital-registration/components/auth-panel";
import { HospitalForm } from "@/features/hospital-registration/components/hospital-form";
import { createHospital, deleteHospital, getHospitalDependencyCounts, listHospitals, updateHospital, type HospitalInput } from "@/features/hospital-registration/data/hospitals";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { HospitalRow } from "@/lib/supabase/database.types";

const PAGE_SIZE = 6;

function formatDate(value: string) {
  return new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export function HospitalRegistrationManager() {
  const client = useMemo(() => createSupabaseBrowserClient(), []);
  const [session, setSession] = useState<Session | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [hospitals, setHospitals] = useState<HospitalRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("all");
  const [page, setPage] = useState(1);
  const [isHospitalFormOpen, setIsHospitalFormOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [editingHospital, setEditingHospital] = useState<HospitalRow | null>(null);
  const [deletingHospitalId, setDeletingHospitalId] = useState<string | null>(null);

  const loadHospitals = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      setHospitals(await listHospitals(client));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "医院列表加载失败");
    } finally {
      setIsLoading(false);
    }
  }, [client]);

  useEffect(() => {
    void client.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setIsAuthLoading(false);
    });
    const { data } = client.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setIsAuthLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, [client]);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    void listHospitals(client)
      .then((data) => {
        if (!cancelled) setHospitals(data);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "医院列表加载失败");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [client, session]);

  const cities = useMemo(
    () => Array.from(new Set(hospitals.map((hospital) => hospital.city).filter(Boolean))).sort((a, b) => a.localeCompare(b, "zh-CN")),
    [hospitals],
  );

  const filteredHospitals = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("zh-CN");
    return hospitals.filter((hospital) => {
      const matchesName = !query || hospital.name.toLocaleLowerCase("zh-CN").includes(query);
      const matchesCity = city === "all" || hospital.city === city;
      return matchesName && matchesCity;
    });
  }, [city, hospitals, search]);

  const pageCount = Math.max(1, Math.ceil(filteredHospitals.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const visibleHospitals = filteredHospitals.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (isAuthLoading) {
    return <div className="grid min-h-[70vh] place-items-center text-sm text-zinc-400">正在确认登录状态…</div>;
  }

  if (!session) return <AuthPanel client={client} />;

  async function handleCreateHospital(input: HospitalInput) {
    await createHospital(client, input);
    setIsHospitalFormOpen(false);
    setNotice("医院已添加");
    await loadHospitals();
  }

  async function handleUpdateHospital(input: HospitalInput) {
    if (!editingHospital) return;
    await updateHospital(client, editingHospital.id, input);
    setEditingHospital(null);
    setNotice("医院资料已更新");
    await loadHospitals();
  }

  async function handleDeleteHospital(hospital: HospitalRow) {
    setError("");
    setNotice("");
    setDeletingHospitalId(hospital.id);
    try {
      const dependencies = await getHospitalDependencyCounts(client, hospital.id);
      if (dependencies.departments > 0 || dependencies.doctors > 0) {
        setError(`无法直接删除“${hospital.name}”：当前关联 ${dependencies.departments} 个科室、${dependencies.doctors} 位专家。请先处理关联数据。`);
        return;
      }
      if (!window.confirm(`确定删除“${hospital.name}”吗？此操作无法撤销。`)) return;
      await deleteHospital(client, hospital.id);
      setNotice("医院已删除");
      await loadHospitals();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "删除医院失败");
    } finally {
      setDeletingHospitalId(null);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-10">
      <header className="flex flex-col gap-6 border-b border-white/10 pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-cyan-300">HOSPITAL REGISTRATION</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">医院与科室</h1>
          <p className="mt-3 text-sm leading-6 text-zinc-400">集中维护医院资料，并为后续专家与挂号信息建立清晰归属。</p>
        </div>
        <div className="flex flex-col items-start gap-3 sm:items-end">
          <div className="flex flex-wrap gap-3">
            <Link className="grid h-11 place-items-center rounded-xl border border-cyan-300/20 px-5 text-sm text-cyan-200 transition hover:bg-cyan-300/10" href="/hospital-registration/doctors">专家管理</Link>
            <button className="h-11 rounded-xl bg-cyan-300 px-5 text-sm font-medium text-zinc-950 transition hover:bg-cyan-200" onClick={() => setIsHospitalFormOpen(true)} type="button">＋ 新增医院</button>
          </div>
          <button className="text-left text-xs text-zinc-500 transition hover:text-white" onClick={() => void client.auth.signOut()} type="button">退出 {session.user.email ?? "当前账户"}</button>
        </div>
      </header>

      <section className="mt-8 rounded-2xl border border-white/10 bg-white/[0.04] p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-[1fr_220px_auto]">
          <input
            className="h-11 rounded-xl border border-white/10 bg-black/20 px-4 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-cyan-300/40"
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="搜索医院名称"
            aria-label="搜索医院名称"
          />
          <select className="h-11 rounded-xl border border-white/10 bg-zinc-900 px-4 text-sm text-zinc-200 outline-none focus:border-cyan-300/40" value={city} onChange={(event) => {
            setCity(event.target.value);
            setPage(1);
          }} aria-label="按城市筛选">
            <option value="all">全部城市</option>
            {cities.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <button className="h-11 rounded-xl border border-white/10 px-4 text-sm text-zinc-300 transition hover:bg-white/5" onClick={() => void loadHospitals()} type="button">刷新</button>
        </div>
      </section>

      {error ? <div className="mt-5 rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200" role="alert">{error}</div> : null}
      {notice ? <div className="mt-5 rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200" role="status">{notice}</div> : null}

      <section className="mt-6 grid gap-4 lg:grid-cols-2 xl:grid-cols-3" aria-busy={isLoading}>
        {isLoading ? <p className="text-sm text-zinc-400">正在加载医院…</p> : null}
        {!isLoading && visibleHospitals.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-dashed border-white/10 px-6 py-16 text-center">
            <p className="text-zinc-300">暂时没有匹配的医院</p>
            <p className="mt-2 text-sm text-zinc-500">后续可从这里新增第一家医院。</p>
          </div>
        ) : null}
        {visibleHospitals.map((hospital) => (
          <article className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.06] to-white/[0.025] p-5 shadow-xl shadow-black/10" key={hospital.id}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-cyan-300">{hospital.city || "城市未填写"}</p>
                <h2 className="mt-2 text-xl font-medium text-white">{hospital.name}</h2>
              </div>
              <span className="rounded-full bg-white/5 px-2.5 py-1 text-xs text-zinc-500">医院</span>
            </div>
            <dl className="mt-5 space-y-3 text-sm">
              <div><dt className="text-zinc-600">地址</dt><dd className="mt-1 text-zinc-300">{hospital.address || "未填写"}</dd></div>
              <div><dt className="text-zinc-600">备注</dt><dd className="mt-1 line-clamp-2 text-zinc-300">{hospital.notes || "暂无备注"}</dd></div>
            </dl>
            <div className="mt-5 flex flex-wrap gap-2 text-xs">
              {hospital.website_url ? <a className="rounded-lg bg-white/5 px-3 py-2 text-zinc-300 hover:bg-white/10" href={hospital.website_url} target="_blank" rel="noreferrer">医院官网 ↗</a> : null}
              {hospital.registration_url ? <a className="rounded-lg bg-cyan-300/10 px-3 py-2 text-cyan-200 hover:bg-cyan-300/15" href={hospital.registration_url} target="_blank" rel="noreferrer">官方挂号 ↗</a> : null}
            </div>
            <div className="mt-5 flex gap-2 border-t border-white/5 pt-4">
              <Link className="rounded-lg bg-cyan-300/10 px-3 py-2 text-xs text-cyan-200 transition hover:bg-cyan-300/15" href={`/hospital-registration/${hospital.id}`}>详情与科室</Link>
              <button className="rounded-lg border border-white/10 px-3 py-2 text-xs text-zinc-300 transition hover:bg-white/5" onClick={() => setEditingHospital(hospital)} type="button">编辑</button>
              <button className="rounded-lg border border-rose-300/15 px-3 py-2 text-xs text-rose-300 transition hover:bg-rose-300/10 disabled:opacity-50" disabled={deletingHospitalId === hospital.id} onClick={() => void handleDeleteHospital(hospital)} type="button">{deletingHospitalId === hospital.id ? "检查关联…" : "删除"}</button>
            </div>
            <p className="mt-4 text-xs text-zinc-600">创建于 {formatDate(hospital.created_at)}</p>
          </article>
        ))}
      </section>

      {filteredHospitals.length > PAGE_SIZE ? (
        <nav className="mt-7 flex items-center justify-center gap-3" aria-label="医院列表分页">
          <button className="rounded-lg border border-white/10 px-3 py-2 text-sm text-zinc-300 disabled:opacity-30" disabled={safePage === 1} onClick={() => setPage((value) => value - 1)} type="button">上一页</button>
          <span className="text-sm text-zinc-500">{safePage} / {pageCount}</span>
          <button className="rounded-lg border border-white/10 px-3 py-2 text-sm text-zinc-300 disabled:opacity-30" disabled={safePage === pageCount} onClick={() => setPage((value) => value + 1)} type="button">下一页</button>
        </nav>
      ) : null}
      {isHospitalFormOpen ? <HospitalForm onCancel={() => setIsHospitalFormOpen(false)} onSubmit={handleCreateHospital} /> : null}
      {editingHospital ? (
        <HospitalForm
          initialValues={{
            name: editingHospital.name,
            city: editingHospital.city,
            address: editingHospital.address,
            website_url: editingHospital.website_url,
            registration_url: editingHospital.registration_url,
            notes: editingHospital.notes,
          }}
          onCancel={() => setEditingHospital(null)}
          onSubmit={handleUpdateHospital}
          title="编辑医院"
        />
      ) : null}
    </div>
  );
}
