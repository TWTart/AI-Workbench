import { AiDiscoveryDashboard } from "@/features/ai-discovery-center/components/ai-discovery-dashboard";

export function AiDiscoveryCenter() {
  return (
    <section className="mx-auto max-w-[1480px] px-5 pb-20 pt-12 sm:px-8 lg:px-10" aria-labelledby="ai-discovery-center-title">
      <div className="flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <div className="flex items-center gap-3">
            <span className="h-px w-8 bg-gradient-to-r from-violet-300 to-transparent" />
            <p className="text-xs font-semibold tracking-[0.24em] text-violet-300">AI DISCOVERY CENTER</p>
          </div>
          <h1 className="mt-5 text-4xl font-semibold tracking-[-0.035em] text-white sm:text-5xl" id="ai-discovery-center-title">
            开源 AI 智能榜
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-zinc-400 sm:text-base">
            按类别查看已发布的 GitHub AI 项目 Top 10。排名基于固定快照，前端只读展示，不重新计算分数。
          </p>
        </div>

        <div className="flex gap-6 border-l border-white/10 pl-5 text-xs text-zinc-500">
          <div>
            <span className="block font-mono text-xl font-semibold text-zinc-100">08</span>
            <span className="mt-1 block">分类视图</span>
          </div>
          <div>
            <span className="block font-mono text-xl font-semibold text-zinc-100">10</span>
            <span className="mt-1 block">每类项目</span>
          </div>
          <div>
            <span className="block font-mono text-xl font-semibold text-emerald-200">LIVE</span>
            <span className="mt-1 block">只读接口</span>
          </div>
        </div>
      </div>

      <AiDiscoveryDashboard />
    </section>
  );
}
