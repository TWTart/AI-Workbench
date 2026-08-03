"use client";

import { useMemo, useState, type FormEvent } from "react";

import type { DoctorInput } from "@/features/hospital-registration/data/doctors";
import type { DepartmentRow, HospitalRow } from "@/lib/supabase/database.types";

type DoctorFormProps = {
  departments: DepartmentRow[];
  hospitals: HospitalRow[];
  initialValues?: DoctorInput;
  onCancel: () => void;
  onSubmit: (input: DoctorInput) => Promise<void>;
  title?: string;
};

const emptyDoctor: DoctorInput = {
  name: "",
  hospital_id: "",
  department_id: "",
  title: "",
  specialties: "",
  clinic_schedule: "",
  release_time: null,
  registration_url: null,
  notes: "",
};

export function DoctorForm({ departments, hospitals, initialValues = emptyDoctor, onCancel, onSubmit, title = "新增专家" }: DoctorFormProps) {
  const [values, setValues] = useState(initialValues);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const availableDepartments = useMemo(
    () => departments.filter((department) => department.hospital_id === values.hospital_id),
    [departments, values.hospital_id],
  );

  function updateValue<K extends keyof DoctorInput>(key: K, value: DoctorInput[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    try {
      await onSubmit({
        ...values,
        name: values.name.trim(),
        title: values.title.trim(),
        specialties: values.specialties.trim(),
        clinic_schedule: values.clinic_schedule.trim(),
        release_time: values.release_time || null,
        registration_url: values.registration_url?.trim() || null,
        notes: values.notes.trim(),
      });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "保存专家失败");
    } finally {
      setIsSaving(false);
    }
  }

  const inputClass = "mt-2 h-11 w-full rounded-xl border border-white/10 bg-black/25 px-4 text-sm text-white outline-none focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/10";

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="doctor-form-title">
      <div className="mx-auto my-5 max-w-3xl rounded-3xl border border-white/10 bg-zinc-950 p-5 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div><p className="text-sm font-medium text-cyan-300">专家资料</p><h2 className="mt-2 text-2xl font-semibold text-white" id="doctor-form-title">{title}</h2></div>
          <button className="grid size-9 place-items-center rounded-full text-zinc-500 transition hover:bg-white/5 hover:text-white" onClick={onCancel} type="button" aria-label="关闭">×</button>
        </div>

        <form className="mt-7 grid gap-5 sm:grid-cols-2" onSubmit={handleSubmit}>
          <label className="text-sm text-zinc-300">姓名 <span className="text-rose-300">*</span><input className={inputClass} value={values.name} onChange={(event) => updateValue("name", event.target.value)} required maxLength={80} autoFocus /></label>
          <label className="text-sm text-zinc-300">职称<input className={inputClass} value={values.title} onChange={(event) => updateValue("title", event.target.value)} maxLength={80} placeholder="主任医师" /></label>
          <label className="text-sm text-zinc-300">所属医院 <span className="text-rose-300">*</span>
            <select className={`${inputClass} bg-zinc-900`} value={values.hospital_id} onChange={(event) => setValues((current) => ({ ...current, hospital_id: event.target.value, department_id: "" }))} required>
              <option value="">请选择医院</option>{hospitals.map((hospital) => <option key={hospital.id} value={hospital.id}>{hospital.name}</option>)}
            </select>
          </label>
          <label className="text-sm text-zinc-300">所属科室 <span className="text-rose-300">*</span>
            <select className={`${inputClass} bg-zinc-900`} value={values.department_id} onChange={(event) => updateValue("department_id", event.target.value)} required disabled={!values.hospital_id}>
              <option value="">{values.hospital_id ? "请选择科室" : "请先选择医院"}</option>{availableDepartments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
            </select>
          </label>
          <label className="text-sm text-zinc-300 sm:col-span-2">擅长方向<textarea className="mt-2 min-h-20 w-full resize-y rounded-xl border border-white/10 bg-black/25 px-4 py-3 text-sm text-white outline-none focus:border-cyan-300/50" value={values.specialties} onChange={(event) => updateValue("specialties", event.target.value)} maxLength={1000} /></label>
          <label className="text-sm text-zinc-300">出诊时间<input className={inputClass} value={values.clinic_schedule} onChange={(event) => updateValue("clinic_schedule", event.target.value)} maxLength={240} placeholder="周二上午、周四下午" /></label>
          <label className="text-sm text-zinc-300">放号时间<input className={inputClass} type="time" value={values.release_time ?? ""} onChange={(event) => updateValue("release_time", event.target.value)} /></label>
          <label className="text-sm text-zinc-300 sm:col-span-2">官方挂号链接<input className={inputClass} type="url" value={values.registration_url ?? ""} onChange={(event) => updateValue("registration_url", event.target.value)} placeholder="https://" /></label>
          <label className="text-sm text-zinc-300 sm:col-span-2">备注<textarea className="mt-2 min-h-24 w-full resize-y rounded-xl border border-white/10 bg-black/25 px-4 py-3 text-sm text-white outline-none focus:border-cyan-300/50" value={values.notes} onChange={(event) => updateValue("notes", event.target.value)} maxLength={1000} /></label>
          {error ? <p className="text-sm text-rose-300 sm:col-span-2" role="alert">{error}</p> : null}
          <div className="flex justify-end gap-3 border-t border-white/10 pt-5 sm:col-span-2">
            <button className="h-11 rounded-xl border border-white/10 px-5 text-sm text-zinc-300 transition hover:bg-white/5" onClick={onCancel} type="button">取消</button>
            <button className="h-11 rounded-xl bg-cyan-300 px-5 text-sm font-medium text-zinc-950 transition hover:bg-cyan-200 disabled:opacity-60" disabled={isSaving} type="submit">{isSaving ? "保存中…" : title === "新增专家" ? "保存专家" : "保存修改"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
