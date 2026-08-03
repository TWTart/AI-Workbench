"use client";

import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { AuthPanel } from "@/features/hospital-registration/components/auth-panel";
import { DoctorForm } from "@/features/hospital-registration/components/doctor-form";
import { createDoctor, deleteDoctor, getDoctorAppointmentCount, listDoctorDirectory, setDoctorStatus, setDoctorWatched, updateDoctor, type DoctorDirectory, type DoctorDirectoryItem, type DoctorInput } from "@/features/hospital-registration/data/doctors";
import { doctorStatusClasses, doctorStatusLabels, doctorStatusOptions } from "@/features/hospital-registration/types/doctor-status";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { AvailabilityStatus } from "@/lib/supabase/database.types";

const emptyDirectory: DoctorDirectory = { doctors: [], hospitals: [], departments: [] };

function getTodayInChina() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

type DoctorManagerProps = { initialCreate?: boolean; initialWatchFilter?: string };

export function DoctorManager({ initialCreate = false, initialWatchFilter = "all" }: DoctorManagerProps) {
  const client = useMemo(() => createSupabaseBrowserClient(), []);
  const [session, setSession] = useState<Session | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [directory, setDirectory] = useState<DoctorDirectory>(emptyDirectory);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [hospitalId, setHospitalId] = useState("all");
  const [departmentId, setDepartmentId] = useState("all");
  const [watchFilter, setWatchFilter] = useState(initialWatchFilter);
  const [isFormOpen, setIsFormOpen] = useState(initialCreate);
  const [notice, setNotice] = useState("");
  const [editingDoctor, setEditingDoctor] = useState<DoctorDirectoryItem | null>(null);
  const [deletingDoctorId, setDeletingDoctorId] = useState<string | null>(null);
  const [watchingDoctorId, setWatchingDoctorId] = useState<string | null>(null);
  const [statusDoctorId, setStatusDoctorId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      setDirectory(await listDoctorDirectory(client));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "专家列表加载失败");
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
    void listDoctorDirectory(client)
      .then((data) => {
        if (!cancelled) setDirectory(data);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "专家列表加载失败");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [client, session]);

  const availableDepartments = useMemo(
    () => directory.departments.filter((department) => hospitalId === "all" || department.hospital_id === hospitalId),
    [directory.departments, hospitalId],
  );

  const visibleDoctors = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("zh-CN");
    return directory.doctors.filter((doctor) => {
      if (query && !doctor.name.toLocaleLowerCase("zh-CN").includes(query)) return false;
      if (hospitalId !== "all" && doctor.hospital_id !== hospitalId) return false;
      if (departmentId !== "all" && doctor.department_id !== departmentId) return false;
      if (watchFilter === "watched" && !doctor.is_watched) return false;
      if (watchFilter === "normal" && doctor.is_watched) return false;
      return true;
    });
  }, [departmentId, directory.doctors, hospitalId, search, watchFilter]);

  if (isAuthLoading) return <div className="grid min-h-[70vh] place-items-center text-sm text-zinc-400">正在确认登录状态…</div>;
  if (!session) return <AuthPanel client={client} />;

  async function handleCreate(input: DoctorInput) {
    await createDoctor(client, input);
    setIsFormOpen(false);
    setNotice("专家已添加");
    await load();
  }

  async function handleUpdate(input: DoctorInput) {
    if (!editingDoctor) return;
    await updateDoctor(client, editingDoctor.id, input);
    setEditingDoctor(null);
    setNotice("专家资料已更新");
    await load();
  }

  async function handleDelete(doctor: DoctorDirectoryItem) {
    setDeletingDoctorId(doctor.id);
    setError("");
    setNotice("");
    try {
      const appointmentCount = await getDoctorAppointmentCount(client, doctor.id);
      if (appointmentCount > 0) {
        setError(`无法直接删除“${doctor.name}”：当前存在 ${appointmentCount} 条预约记录。请先处理关联预约。`);
        return;
      }
      if (!window.confirm(`确定删除专家“${doctor.name}”吗？相关状态与关注记录也会被移除。`)) return;
      await deleteDoctor(client, doctor.id);
      setNotice("专家已删除");
      await load();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "删除专家失败");
    } finally {
      setDeletingDoctorId(null);
    }
  }

  async function handleWatchToggle(doctor: DoctorDirectoryItem) {
    setWatchingDoctorId(doctor.id);
    setError("");
    setNotice("");
    try {
      await setDoctorWatched(client, doctor.id, !doctor.is_watched);
      setNotice(doctor.is_watched ? "已取消重点关注" : "已加入重点关注");
      await load();
    } catch (watchError) {
      setError(watchError instanceof Error ? watchError.message : "关注状态更新失败");
    } finally {
      setWatchingDoctorId(null);
    }
  }

  async function handleStatusChange(doctor: DoctorDirectoryItem, status: AvailabilityStatus) {
    setStatusDoctorId(doctor.id);
    setError("");
    setNotice("");
    try {
      await setDoctorStatus(client, doctor.id, status, getTodayInChina());
      setNotice(`“${doctor.name}”的状态已更新为${doctorStatusLabels[status]}`);
      await load();
    } catch (statusError) {
      setError(statusError instanceof Error ? statusError.message : "专家状态更新失败");
    } finally {
      setStatusDoctorId(null);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Link className="text-sm text-zinc-500 transition hover:text-cyan-300" href="/hospital-registration">← 返回医院管理</Link>
        <button className="text-left text-xs text-zinc-500 transition hover:text-white" onClick={() => void client.auth.signOut()} type="button">退出 {session.user.email ?? "当前账户"}</button>
      </div>

      <header className="mt-7 flex flex-col gap-6 border-b border-white/10 pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-sm font-medium text-cyan-300">SPECIALIST DIRECTORY</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">专家管理</h1><p className="mt-3 text-sm leading-6 text-zinc-400">按医院和科室整理专家、出诊与放号信息。</p></div>
        <button className="h-11 rounded-xl bg-cyan-300 px-5 text-sm font-medium text-zinc-950 transition hover:bg-cyan-200" onClick={() => setIsFormOpen(true)} type="button">＋ 新增专家</button>
      </header>

      <section className="mt-7 rounded-2xl border border-white/10 bg-white/[0.04] p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_220px_220px_180px_auto]">
          <input className="h-11 rounded-xl border border-white/10 bg-black/20 px-4 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-cyan-300/40" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="搜索专家姓名" aria-label="搜索专家姓名" />
          <select className="h-11 rounded-xl border border-white/10 bg-zinc-900 px-4 text-sm text-zinc-200 outline-none" value={hospitalId} onChange={(event) => { setHospitalId(event.target.value); setDepartmentId("all"); }} aria-label="按医院筛选">
            <option value="all">全部医院</option>
            {directory.hospitals.map((hospital) => <option key={hospital.id} value={hospital.id}>{hospital.name}</option>)}
          </select>
          <select className="h-11 rounded-xl border border-white/10 bg-zinc-900 px-4 text-sm text-zinc-200 outline-none" value={departmentId} onChange={(event) => setDepartmentId(event.target.value)} aria-label="按科室筛选">
            <option value="all">全部科室</option>
            {availableDepartments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
          </select>
          <select className="h-11 rounded-xl border border-white/10 bg-zinc-900 px-4 text-sm text-zinc-200 outline-none" value={watchFilter} onChange={(event) => setWatchFilter(event.target.value)} aria-label="按关注状态筛选">
            <option value="all">全部关注状态</option><option value="watched">重点关注</option><option value="normal">普通</option>
          </select>
          <button className="h-11 rounded-xl border border-white/10 px-4 text-sm text-zinc-300 transition hover:bg-white/5" onClick={() => void load()} type="button">刷新</button>
        </div>
      </section>

      {error ? <p className="mt-5 rounded-xl border border-rose-300/20 bg-rose-300/10 px-4 py-3 text-sm text-rose-200" role="alert">{error}</p> : null}
      {notice ? <p className="mt-5 rounded-xl border border-emerald-300/20 bg-emerald-300/10 px-4 py-3 text-sm text-emerald-200" role="status">{notice}</p> : null}

      <section className="mt-6 grid gap-4 lg:grid-cols-2" aria-busy={isLoading}>
        {isLoading ? <p className="text-sm text-zinc-500">正在加载专家…</p> : null}
        {!isLoading && visibleDoctors.length === 0 ? <div className="col-span-full rounded-2xl border border-dashed border-white/10 px-6 py-16 text-center text-sm text-zinc-500">暂时没有匹配的专家</div> : null}
        {visibleDoctors.map((doctor) => (
          <article className={`rounded-2xl border p-5 shadow-xl shadow-black/10 ${doctor.is_watched ? "border-amber-300/25 bg-gradient-to-br from-amber-300/[0.08] to-white/[0.025]" : "border-white/10 bg-white/[0.04]"}`} key={doctor.id}>
            <div className="flex items-start justify-between gap-4">
              <div><p className="text-xs text-cyan-300">{doctor.hospital_name} · {doctor.department_name}</p><h2 className="mt-2 text-xl font-medium text-white">{doctor.name} <span className="text-sm font-normal text-zinc-500">{doctor.title}</span></h2></div>
              {doctor.is_watched ? <span className="shrink-0 rounded-full bg-amber-300/10 px-2.5 py-1 text-xs text-amber-200 ring-1 ring-amber-300/20">★ 重点关注</span> : null}
            </div>
            <p className="mt-4 text-sm leading-6 text-zinc-400"><span className="text-zinc-600">擅长：</span>{doctor.specialties || "未填写"}</p>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-black/15 p-3"><p className="text-xs text-zinc-600">出诊时间</p><p className="mt-1 text-zinc-300">{doctor.clinic_schedule || "未填写"}</p></div>
              <div className="rounded-xl bg-black/15 p-3"><p className="text-xs text-zinc-600">放号时间</p><p className="mt-1 text-zinc-300">{doctor.release_time?.slice(0, 5) || "未填写"}</p></div>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-white/5 pt-4">
              <select
                className={`rounded-full border-0 px-2.5 py-1 text-xs outline-none ring-1 disabled:opacity-50 ${doctorStatusClasses[doctor.current_status]}`}
                value={doctor.current_status}
                disabled={statusDoctorId === doctor.id}
                onChange={(event) => void handleStatusChange(doctor, event.target.value as AvailabilityStatus)}
                aria-label={`修改${doctor.name}的挂号状态`}
              >
                {doctorStatusOptions.map((option) => <option className="bg-zinc-900 text-zinc-200" key={option.value} value={option.value}>{option.label}</option>)}
              </select>
              {doctor.registration_url ? <a className="text-xs text-cyan-300 hover:text-cyan-200" href={doctor.registration_url} target="_blank" rel="noreferrer">官方挂号 ↗</a> : null}
            </div>
            <div className="mt-4 flex gap-2">
              <button className={`rounded-lg px-3 py-2 text-xs transition disabled:opacity-50 ${doctor.is_watched ? "border border-amber-300/20 text-amber-200 hover:bg-amber-300/10" : "border border-white/10 text-zinc-300 hover:bg-white/5"}`} disabled={watchingDoctorId === doctor.id} onClick={() => void handleWatchToggle(doctor)} type="button">{watchingDoctorId === doctor.id ? "更新中…" : doctor.is_watched ? "取消重点" : "☆ 重点关注"}</button>
              <button className="rounded-lg border border-white/10 px-3 py-2 text-xs text-zinc-300 transition hover:bg-white/5" onClick={() => setEditingDoctor(doctor)} type="button">编辑</button>
              <button className="rounded-lg border border-rose-300/15 px-3 py-2 text-xs text-rose-300 transition hover:bg-rose-300/10 disabled:opacity-50" disabled={deletingDoctorId === doctor.id} onClick={() => void handleDelete(doctor)} type="button">{deletingDoctorId === doctor.id ? "检查预约…" : "删除"}</button>
            </div>
          </article>
        ))}
      </section>
      {isFormOpen ? <DoctorForm departments={directory.departments} hospitals={directory.hospitals} onCancel={() => setIsFormOpen(false)} onSubmit={handleCreate} /> : null}
      {editingDoctor ? (
        <DoctorForm
          departments={directory.departments}
          hospitals={directory.hospitals}
          initialValues={{
            name: editingDoctor.name,
            hospital_id: editingDoctor.hospital_id,
            department_id: editingDoctor.department_id,
            title: editingDoctor.title,
            specialties: editingDoctor.specialties,
            clinic_schedule: editingDoctor.clinic_schedule,
            release_time: editingDoctor.release_time?.slice(0, 5) ?? null,
            registration_url: editingDoctor.registration_url,
            notes: editingDoctor.notes,
          }}
          onCancel={() => setEditingDoctor(null)}
          onSubmit={handleUpdate}
          title="编辑专家"
        />
      ) : null}
    </div>
  );
}
