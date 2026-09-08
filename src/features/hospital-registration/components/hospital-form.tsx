"use client";

import { useState, type FormEvent } from "react";

import type { HospitalInput } from "@/features/hospital-registration/data/hospitals";

type HospitalFormProps = {
  initialValues?: HospitalInput;
  onCancel: () => void;
  onSubmit: (input: HospitalInput) => Promise<void>;
  title?: string;
};

const emptyHospital: HospitalInput = {
  name: "",
  city: "",
  address: "",
  website_url: null,
  registration_url: null,
  notes: "",
};

export function HospitalForm({ initialValues = emptyHospital, onCancel, onSubmit, title = "新增医院" }: HospitalFormProps) {
  const [values, setValues] = useState(initialValues);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  function updateValue<K extends keyof HospitalInput>(key: K, value: HospitalInput[K]) {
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
        city: values.city.trim(),
        address: values.address.trim(),
        website_url: values.website_url?.trim() || null,
        registration_url: values.registration_url?.trim() || null,
        notes: values.notes.trim(),
      });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "保存医院失败");
    } finally {
      setIsSaving(false);
    }
  }

  const inputClass = "mt-2 h-11 w-full rounded-sm border border-line bg-soft px-4 text-sm text-ink outline-none placeholder:text-muted focus:border-accent/30 focus:ring-2 focus:ring-accent/30";

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="hospital-form-title">
      <div className="mx-auto my-6 max-w-2xl rounded-md border border-line bg-soft p-5 shadow-sm sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-accent">医院资料</p>
            <h2 className="mt-2 text-2xl font-semibold text-ink" id="hospital-form-title">{title}</h2>
          </div>
          <button className="grid size-9 place-items-center rounded-full text-muted transition hover:bg-soft hover:text-ink" onClick={onCancel} type="button" aria-label="关闭">×</button>
        </div>

        <form className="mt-7 grid gap-5 sm:grid-cols-2" onSubmit={handleSubmit}>
          <label className="text-sm text-ink sm:col-span-2">医院名称 <span className="text-negative">*</span>
            <input className={inputClass} value={values.name} onChange={(event) => updateValue("name", event.target.value)} required maxLength={120} autoFocus />
          </label>
          <label className="text-sm text-ink">所在城市
            <input className={inputClass} value={values.city} onChange={(event) => updateValue("city", event.target.value)} maxLength={80} />
          </label>
          <label className="text-sm text-ink">地址
            <input className={inputClass} value={values.address} onChange={(event) => updateValue("address", event.target.value)} maxLength={240} />
          </label>
          <label className="text-sm text-ink">医院官网
            <input className={inputClass} type="url" value={values.website_url ?? ""} onChange={(event) => updateValue("website_url", event.target.value)} placeholder="https://" />
          </label>
          <label className="text-sm text-ink">官方挂号网址
            <input className={inputClass} type="url" value={values.registration_url ?? ""} onChange={(event) => updateValue("registration_url", event.target.value)} placeholder="https://" />
          </label>
          <label className="text-sm text-ink sm:col-span-2">备注
            <textarea className="mt-2 min-h-28 w-full resize-y rounded-sm border border-line bg-soft px-4 py-3 text-sm text-ink outline-none placeholder:text-muted focus:border-accent/30 focus:ring-2 focus:ring-accent/30" value={values.notes} onChange={(event) => updateValue("notes", event.target.value)} maxLength={1000} />
          </label>
          {error ? <p className="text-sm text-negative sm:col-span-2" role="alert">{error}</p> : null}
          <div className="flex justify-end gap-3 border-t border-line pt-5 sm:col-span-2">
            <button className="h-11 rounded-sm border border-line px-5 text-sm text-ink transition hover:bg-soft" onClick={onCancel} type="button">取消</button>
            <button className="h-11 rounded-sm bg-gold px-5 text-sm font-medium text-ink transition hover:bg-gold disabled:opacity-60" disabled={isSaving} type="submit">{isSaving ? "保存中…" : title === "新增医院" ? "保存医院" : "保存修改"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
