"use client";

import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { AuthPanel } from "@/features/hospital-registration/components/auth-panel";
import { DepartmentPanel } from "@/features/hospital-registration/components/department-panel";
import { getHospital } from "@/features/hospital-registration/data/hospitals";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { HospitalRow } from "@/lib/supabase/database.types";

type HospitalDetailManagerProps = { hospitalId: string };

export function HospitalDetailManager({ hospitalId }: HospitalDetailManagerProps) {
  const client = useMemo(() => createSupabaseBrowserClient(), []);
  const [session, setSession] = useState<Session | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [hospital, setHospital] = useState<HospitalRow | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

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
    void getHospital(client, hospitalId)
      .then((data) => {
        if (!cancelled) setHospital(data);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "医院详情加载失败");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [client, hospitalId, session]);

  if (isAuthLoading) return <div className="grid min-h-[70vh] place-items-center text-sm text-zinc-400">正在确认登录状态…</div>;
  if (!session) return <AuthPanel client={client} />;
  if (isLoading) return <div className="grid min-h-[70vh] place-items-center text-sm text-zinc-400">正在加载医院详情…</div>;

  if (error || !hospital) {
    return (
      <div className="mx-auto max-w-xl px-5 py-24 text-center">
        <p className="text-rose-300">{error || "未找到医院"}</p>
        <Link className="mt-6 inline-block text-sm text-cyan-300" href="/hospital-registration">返回医院列表</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 lg:px-10">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <Link className="text-sm text-zinc-500 transition hover:text-cyan-300" href="/hospital-registration">← 返回医院列表</Link>
        <div className="flex items-center gap-4"><Link className="text-sm text-cyan-300 hover:text-cyan-200" href="/hospital-registration/doctors">专家管理</Link><button className="text-left text-xs text-zinc-500 transition hover:text-white" onClick={() => void client.auth.signOut()} type="button">退出 {session.user.email ?? "当前账户"}</button></div>
      </div>

      <header className="mt-7 rounded-3xl border border-white/10 bg-gradient-to-br from-cyan-300/[0.08] to-white/[0.03] p-6 sm:p-8">
        <p className="text-sm font-medium text-cyan-300">{hospital.city || "城市未填写"}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">{hospital.name}</h1>
        <div className="mt-6 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div><p className="text-zinc-600">地址</p><p className="mt-1 text-zinc-300">{hospital.address || "未填写"}</p></div>
          <div><p className="text-zinc-600">医院官网</p>{hospital.website_url ? <a className="mt-1 block text-cyan-300 hover:text-cyan-200" href={hospital.website_url} target="_blank" rel="noreferrer">访问官网 ↗</a> : <p className="mt-1 text-zinc-300">未填写</p>}</div>
          <div><p className="text-zinc-600">官方挂号</p>{hospital.registration_url ? <a className="mt-1 block text-cyan-300 hover:text-cyan-200" href={hospital.registration_url} target="_blank" rel="noreferrer">打开挂号入口 ↗</a> : <p className="mt-1 text-zinc-300">未填写</p>}</div>
        </div>
        {hospital.notes ? <p className="mt-6 border-t border-white/10 pt-5 text-sm leading-6 text-zinc-400">{hospital.notes}</p> : null}
      </header>

      <DepartmentPanel client={client} hospital={hospital} />
    </div>
  );
}
