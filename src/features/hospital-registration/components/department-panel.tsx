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
    <section className="mt-6 rounded-md border border-line bg-soft p-5 shadow-sm  sm:p-7" aria-labelledby="department-panel-title">
      <header className="flex flex-col gap-5 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-accent">DEPARTMENTS</p>
          <h2 className="mt-2 text-2xl font-semibold text-ink" id="department-panel-title">科室管理</h2>
          <p className="mt-2 text-sm text-muted">共 {departments.length} 个科室，均归属于 {hospital.name}</p>
        </div>
        <button className="h-11 rounded-sm bg-gold px-5 text-sm font-medium text-ink transition hover:bg-gold" onClick={() => setForm({ name: "", notes: "" })} type="button">＋ 新增科室</button>
      </header>

      {error ? <p className="mt-5 rounded-sm border border-negative/30 bg-negative/10 px-4 py-3 text-sm text-negative" role="alert">{error}</p> : null}
      {notice ? <p className="mt-5 rounded-sm border border-positive/30 bg-positive/10 px-4 py-3 text-sm text-positive" role="status">{notice}</p> : null}

      {form ? (
        <form className="mt-5 rounded-md border border-accent/30 bg-accent/10 p-5 sm:p-6" onSubmit={handleSubmit}>
          <div className="grid gap-5 md:grid-cols-2">
            <label className="text-sm text-ink">科室名称 <span className="text-negative">*</span>
              <input className="mt-2 h-11 w-full rounded-sm border border-line bg-soft px-4 text-ink outline-none focus:border-accent/30" value={form.name} onChange={(event) => setForm((current) => current ? { ...current, name: event.target.value } : current)} required maxLength={120} autoFocus />
            </label>
            <label className="text-sm text-ink">所属医院
              <input className="mt-2 h-11 w-full cursor-not-allowed rounded-sm border border-line bg-soft px-4 text-muted" value={hospital.name} readOnly />
            </label>
          </div>
          <label className="mt-5 block text-sm text-ink">备注
            <textarea className="mt-2 min-h-24 w-full resize-y rounded-sm border border-line bg-soft px-4 py-3 text-ink outline-none focus:border-accent/30" value={form.notes} onChange={(event) => setForm((current) => current ? { ...current, notes: event.target.value } : current)} maxLength={500} />
          </label>
          <div className="mt-5 flex justify-end gap-3">
            <button className="h-10 rounded-sm border border-line px-4 text-sm text-ink transition hover:bg-soft" onClick={() => setForm(null)} type="button">取消</button>
            <button className="h-10 rounded-sm bg-gold px-4 text-sm font-medium text-ink disabled:opacity-60" disabled={isSaving} type="submit">{isSaving ? "保存中…" : form.id ? "保存修改" : "添加科室"}</button>
          </div>
        </form>
      ) : null}

      <div className="mt-6 grid gap-3 md:grid-cols-2" aria-busy={isLoading}>
        {isLoading ? <p className="text-sm text-muted">正在加载科室…</p> : null}
        {!isLoading && departments.length === 0 ? <div className="col-span-full rounded-md border border-dashed border-line px-5 py-14 text-center text-sm text-muted">尚未添加科室</div> : null}
        {departments.map((department) => (
          <article className="rounded-md border border-line bg-panel p-5" key={department.id}>
            <h3 className="text-lg font-medium text-ink">{department.name}</h3>
            <p className="mt-2 min-h-12 text-sm leading-6 text-muted">{department.notes || "暂无备注"}</p>
            <div className="mt-5 flex gap-2 border-t border-line pt-4">
              <button className="rounded-lg border border-line px-3 py-2 text-xs text-ink transition hover:bg-soft" onClick={() => setForm({ id: department.id, name: department.name, notes: department.notes })} type="button">编辑</button>
              <button className="rounded-lg border border-negative/30 px-3 py-2 text-xs text-negative transition hover:bg-negative/10 disabled:opacity-50" disabled={deletingId === department.id} onClick={() => void handleDelete(department)} type="button">{deletingId === department.id ? "检查关联…" : "删除"}</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
