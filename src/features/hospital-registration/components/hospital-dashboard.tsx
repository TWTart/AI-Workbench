"use client";

import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { getHospitalDashboard, type HospitalDashboardData } from "@/features/hospital-registration/data/dashboard";
import { doctorStatusClasses, doctorStatusLabels } from "@/features/hospital-registration/types/doctor-status";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type DashboardState = "loading" | "signed-out" | "ready" | "error";

const emptyDashboard: HospitalDashboardData = {
  hospitalCount: 0,
  departmentCount: 0,
  doctorCount: 0,
  watchedDoctorCount: 0,
  todayAttention: [],
};

export function HospitalDashboard() {
  const client = useMemo(() => createSupabaseBrowserClient(), []);
  const [state, setState] = useState<DashboardState>("loading");
  const [dashboard, setDashboard] = useState(emptyDashboard);

  useEffect(() => {
    let cancelled = false;

    async function load(session: Session | null) {
      if (!session) {
        if (!cancelled) setState("signed-out");
        return;
      }
      try {
        const data = await getHospitalDashboard(client);
        if (!cancelled) {
          setDashboard(data);
          setState("ready");
        }
      } catch {
        if (!cancelled) setState("error");
      }
    }

    void client.auth.getSession().then(({ data }) => load(data.session));
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      void load(session);
    });
    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, [client]);

  const metrics = [
    { label: "医院", value: dashboard.hospitalCount, tone: "text-cyan-300" },
    { label: "科室", value: dashboard.departmentCount, tone: "text-sky-300" },
    { label: "专家", value: dashboard.doctorCount, tone: "text-violet-300" },
    { label: "重点关注", value: dashboard.watchedDoctorCount, tone: "text-amber-200" },
  ];

  return (
    <section className="mt-12 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-cyan-300/[0.07] via-white/[0.035] to-violet-300/[0.04] shadow-2xl shadow-black/20" aria-labelledby="hospital-dashboard-title">
      <div className="border-b border-white/10 p-5 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-cyan-300">HOSPITAL REGISTRATION</p>
            <h2 className="mt-2 text-2xl font-semibold text-white sm:text-3xl" id="hospital-dashboard-title">医院挂号概览</h2>
            <p className="mt-2 text-sm text-zinc-500">重点关注且尚未完成的专家会出现在今日列表。</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link className="grid h-10 place-items-center rounded-xl border border-white/10 px-4 text-sm text-zinc-300 transition hover:bg-white/5" href="/hospital-registration">查看医院</Link>
            <Link className="grid h-10 place-items-center rounded-xl border border-white/10 px-4 text-sm text-zinc-300 transition hover:bg-white/5" href="/hospital-registration/doctors">查看专家</Link>
            <Link className="grid h-10 place-items-center rounded-xl bg-cyan-300 px-4 text-sm font-medium text-zinc-950 transition hover:bg-cyan-200" href="/hospital-registration/doctors?action=new">＋ 添加专家</Link>
          </div>
        </div>
      </div>

      {state === "loading" ? <div className="p-7 text-sm text-zinc-500">正在加载挂号数据…</div> : null}
      {state === "signed-out" ? (
        <div className="p-7 sm:p-9"><p className="text-zinc-300">登录后查看你的医院、科室和专家数据。</p><Link className="mt-4 inline-block text-sm text-cyan-300 hover:text-cyan-200" href="/hospital-registration">前往登录 →</Link></div>
      ) : null}
      {state === "error" ? <div className="p-7 text-sm text-rose-300">Dashboard 暂时无法加载，医院管理功能仍可正常使用。</div> : null}

      {state === "ready" ? (
        <div className="p-5 sm:p-7">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {metrics.map((metric) => (
              <div className="rounded-2xl border border-white/10 bg-black/15 p-4 sm:p-5" key={metric.label}>
                <p className="text-xs text-zinc-500">{metric.label}</p>
                <p className={`mt-2 text-3xl font-semibold ${metric.tone}`}>{metric.value}</p>
              </div>
            ))}
          </div>

          <div className="mt-7 flex items-center justify-between gap-4">
            <div><p className="text-sm font-medium text-amber-200">TODAY</p><h3 className="mt-1 text-xl font-semibold text-white">今日关注列表</h3></div>
            <span className="rounded-full bg-amber-300/10 px-3 py-1 text-xs text-amber-200 ring-1 ring-amber-300/20">{dashboard.todayAttention.length} 位待关注</span>
          </div>

          {dashboard.todayAttention.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-white/10 px-5 py-10 text-center text-sm text-zinc-500">今日暂无需要关注的专家</div>
          ) : (
            <div className="mt-4 divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/10 bg-black/10">
              {dashboard.todayAttention.slice(0, 6).map((doctor) => (
                <Link className="grid gap-3 p-4 transition hover:bg-white/[0.04] sm:grid-cols-[1.2fr_1.6fr_100px_110px] sm:items-center" href="/hospital-registration/doctors?watch=watched" key={doctor.id}>
                  <div><p className="font-medium text-white">{doctor.name}</p><p className="mt-1 text-xs text-zinc-600">{doctor.title || "职称未填写"}</p></div>
                  <p className="text-sm text-zinc-400">{doctor.hospital_name}<span className="mx-2 text-zinc-700">·</span>{doctor.department_name}</p>
                  <p className="text-sm text-zinc-300"><span className="text-xs text-zinc-600 sm:hidden">放号 </span>{doctor.release_time?.slice(0, 5) || "未填写"}</p>
                  <span className={`w-fit rounded-full px-2.5 py-1 text-xs ring-1 ${doctorStatusClasses[doctor.current_status]}`}>{doctorStatusLabels[doctor.current_status]}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
