import Link from "next/link";

import { WatchedDoctorsPreview } from "@/features/hospital-registration/components/watched-doctors-preview";
import { modules } from "@/modules/registry";

export default function Home() {
  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_right,_#1f2937_0%,_transparent_31%),linear-gradient(135deg,_#09090b_0%,_#111827_100%)] px-5 py-10 sm:px-8 lg:px-12">
      <section className="mx-auto max-w-6xl">
        <div className="mb-12 flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-cyan-400/15 text-lg text-cyan-300 ring-1 ring-cyan-300/30">✦</div>
          <p className="text-sm font-medium tracking-[0.2em] text-zinc-400">PERSONAL WORKBENCH</p>
        </div>

        <div className="max-w-2xl">
          <p className="mb-3 text-sm font-medium text-cyan-300">欢迎回来</p>
          <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">AI 创作与生活工作台</h1>
          <p className="mt-5 text-base leading-7 text-zinc-400">将创作、生活与常用工具集中在一个属于你的空间中。</p>
        </div>

        <WatchedDoctorsPreview />

        <div className="mt-12 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {modules.map((module) => (
            <Link className={module.status === "active" ? "block" : "pointer-events-none block"} href={module.status === "active" ? module.href : "#"} key={module.id} aria-disabled={module.status !== "active"}>
            <article className="group min-h-48 rounded-2xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl shadow-black/10 transition duration-200 hover:-translate-y-1 hover:border-cyan-300/30 hover:bg-white/[0.07]">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-zinc-800 px-2.5 py-1 text-xs text-zinc-300">{module.status === "active" ? "可使用" : "开发中"}</span>
                <span className="text-zinc-600 transition group-hover:text-cyan-300">→</span>
              </div>
              <h2 className="mt-9 text-xl font-medium text-zinc-100">{module.name}</h2>
              <p className="mt-3 text-sm leading-6 text-zinc-500">{module.description}</p>
            </article>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
