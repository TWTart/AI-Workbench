"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

import { createDepartment, deleteDepartment, getDepartmentDoctorCount, listDepartments, updateDepartment } from "@/features/hospital-registration/data/departments";
import type { Database, DepartmentRow, HospitalRow } from "@/lib/supabase/database.types";

type DepartmentPanelProps = {
  client: SupabaseClient<Database>;
  hospital: HospitalRow;
};

type FormState = { id?: string; name: string; notes: string };

export function DepartmentPanel({ client, hospital }: DepartmentPanelProps) {
  const [departments, setDepartments] = useState<DepartmentRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [form, setForm] = useState<FormState | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      setDepartments(await listDepartments(client, hospital.id));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "科室加载失败");
    } finally {
      setIsLoading(false);
    }
  }, [client, hospital.id]);

  useEffect(() => {
    let cancelled = false;
    void listDepartments(client, hospital.id)
      .then((data) => {
        if (!cancelled) setDepartments(data);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "科室加载失败");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [client, hospital.id]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form) return;
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      const input = { hospital_id: hospital.id, name: form.name.trim(), notes: form.notes.trim() };
      if (form.id) {
        await updateDepartment(client, form.id, input);
        setNotice("科室资料已更新");
      } else {
        await createDepartment(client, input);
        setNotice("科室已添加");
      }
      setForm(null);
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "保存科室失败");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(department: DepartmentRow) {
    setDeletingId(department.id);
    setError("");
    setNotice("");
    try {
      const doctorCount = await getDepartmentDoctorCount(client, department.id);
      if (doctorCount > 0) {
        setError(`无法直接删除“${department.name}”：当前关联 ${doctorCount} 位专家。请先处理专家数据。`);
        return;
      }
      if (!window.confirm(`确定删除科室“${department.name}”吗？此操作无法撤销。`)) return;
      await deleteDepartment(client, department.id);
      setNotice("科室已删除");
      await load();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "删除科室失败");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.04] p-5 shadow-2xl shadow-black/10 sm:p-7" aria-labelledby="department-panel-title">
      <header className="flex flex-col gap-5 border-b border-white/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-cyan-300">DEPARTMENTS</p>
          <h2 className="mt-2 text-2xl font-semibold text-white" id="department-panel-title">科室管理</h2>
          <p className="mt-2 text-sm text-zinc-500">共 {departments.length} 个科室，均归属于 {hospital.name}</p>
        </div>
        <button className="h-11 rounded-xl bg-cyan-300 px-5 text-sm font-medium text-zinc-950 transition hover:bg-cyan-200" onClick={() => setForm({ name: "", notes: "" })} type="button">＋ 新增科室</button>
      </header>

      {error ? <p className="mt-5 rounded-xl border border-rose-300/20 bg-rose-300/10 px-4 py-3 text-sm text-rose-200" role="alert">{error}</p> : null}
      {notice ? <p className="mt-5 rounded-xl border border-emerald-300/20 bg-emerald-300/10 px-4 py-3 text-sm text-emerald-200" role="status">{notice}</p> : null}

      {form ? (
        <form className="mt-5 rounded-2xl border border-cyan-300/20 bg-cyan-300/[0.04] p-5 sm:p-6" onSubmit={handleSubmit}>
          <div className="grid gap-5 md:grid-cols-2">
            <label className="text-sm text-zinc-300">科室名称 <span className="text-rose-300">*</span>
              <input className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-black/25 px-4 text-white outline-none focus:border-cyan-300/50" value={form.name} onChange={(event) => setForm((current) => current ? { ...current, name: event.target.value } : current)} required maxLength={120} autoFocus />
            </label>
            <label className="text-sm text-zinc-300">所属医院
              <input className="mt-2 h-11 w-full cursor-not-allowed rounded-xl border border-white/5 bg-white/[0.03] px-4 text-zinc-500" value={hospital.name} readOnly />
            </label>
          </div>
          <label className="mt-5 block text-sm text-zinc-300">备注
            <textarea className="mt-2 min-h-24 w-full resize-y rounded-xl border border-white/10 bg-black/25 px-4 py-3 text-white outline-none focus:border-cyan-300/50" value={form.notes} onChange={(event) => setForm((current) => current ? { ...current, notes: event.target.value } : current)} maxLength={500} />
          </label>
          <div className="mt-5 flex justify-end gap-3">
            <button className="h-10 rounded-xl border border-white/10 px-4 text-sm text-zinc-300 transition hover:bg-white/5" onClick={() => setForm(null)} type="button">取消</button>
            <button className="h-10 rounded-xl bg-cyan-300 px-4 text-sm font-medium text-zinc-950 disabled:opacity-60" disabled={isSaving} type="submit">{isSaving ? "保存中…" : form.id ? "保存修改" : "添加科室"}</button>
          </div>
        </form>
      ) : null}

      <div className="mt-6 grid gap-3 md:grid-cols-2" aria-busy={isLoading}>
        {isLoading ? <p className="text-sm text-zinc-500">正在加载科室…</p> : null}
        {!isLoading && departments.length === 0 ? <div className="col-span-full rounded-2xl border border-dashed border-white/10 px-5 py-14 text-center text-sm text-zinc-500">尚未添加科室</div> : null}
        {departments.map((department) => (
          <article className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.06] to-white/[0.02] p-5" key={department.id}>
            <h3 className="text-lg font-medium text-white">{department.name}</h3>
            <p className="mt-2 min-h-12 text-sm leading-6 text-zinc-500">{department.notes || "暂无备注"}</p>
            <div className="mt-5 flex gap-2 border-t border-white/5 pt-4">
              <button className="rounded-lg border border-white/10 px-3 py-2 text-xs text-zinc-300 transition hover:bg-white/5" onClick={() => setForm({ id: department.id, name: department.name, notes: department.notes })} type="button">编辑</button>
              <button className="rounded-lg border border-rose-300/15 px-3 py-2 text-xs text-rose-300 transition hover:bg-rose-300/10 disabled:opacity-50" disabled={deletingId === department.id} onClick={() => void handleDelete(department)} type="button">{deletingId === department.id ? "检查关联…" : "删除"}</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
