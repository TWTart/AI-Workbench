"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { listDoctorDirectory, type DoctorDirectoryItem } from "@/features/hospital-registration/data/doctors";
import { doctorStatusClasses, doctorStatusLabels } from "@/features/hospital-registration/types/doctor-status";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function WatchedDoctorsPreview() {
  const client = useMemo(() => createSupabaseBrowserClient(), []);
  const [doctors, setDoctors] = useState<DoctorDirectoryItem[]>([]);

  useEffect(() => {
    let cancelled = false;
    void client.auth.getSession().then(async ({ data }) => {
      if (!data.session) return;
      try {
        const directory = await listDoctorDirectory(client);
        if (!cancelled) setDoctors(directory.doctors.filter((doctor) => doctor.is_watched).slice(0, 3));
      } catch {
        // The workbench home stays usable if the optional preview cannot load.
      }
    });
    return () => {
      cancelled = true;
    };
  }, [client]);

  if (doctors.length === 0) return null;

  return (
    <section className="mt-12" aria-labelledby="watched-doctors-title">
      <div className="flex items-end justify-between gap-4">
        <div><p className="text-sm font-medium text-amber-200">PRIORITY</p><h2 className="mt-2 text-2xl font-semibold text-white" id="watched-doctors-title">重点关注专家</h2></div>
        <Link className="text-sm text-cyan-300 hover:text-cyan-200" href="/hospital-registration/doctors">查看全部 →</Link>
      </div>
      <div className="mt-5 grid gap-3 md:grid-cols-3">
        {doctors.map((doctor) => (
          <Link className="rounded-2xl border border-amber-300/20 bg-amber-300/[0.05] p-5 transition hover:-translate-y-0.5 hover:bg-amber-300/[0.08]" href="/hospital-registration/doctors" key={doctor.id}>
            <div className="flex items-start justify-between gap-3"><div><p className="text-xs text-zinc-500">{doctor.hospital_name} · {doctor.department_name}</p><h3 className="mt-2 text-lg font-medium text-white">{doctor.name}</h3></div><span className="text-amber-200">★</span></div>
            <div className="mt-4 flex items-center justify-between"><p className="text-xs text-zinc-500">放号 {doctor.release_time?.slice(0, 5) || "未填写"}</p><span className={`rounded-full px-2.5 py-1 text-xs ring-1 ${doctorStatusClasses[doctor.current_status]}`}>{doctorStatusLabels[doctor.current_status]}</span></div>
          </Link>
        ))}
      </div>
    </section>
  );
}
