import { AiDiscoveryDashboard } from "@/features/ai-discovery-center/components/ai-discovery-dashboard";

export function AiDiscoveryCenter() {
  return (
    <section className="mx-auto max-w-[1480px] px-5 pb-20 pt-12 sm:px-8 lg:px-10" aria-labelledby="ai-discovery-center-title">
      <div className="flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <div className="flex items-center gap-3">
            <span className="h-px w-8 bg-panel" />
            <p className="text-xs font-semibold tracking-[0.24em] text-accent">AI DISCOVERY CENTER</p>
          </div>
          <h1 className="mt-5 text-4xl font-semibold tracking-[-0.035em] text-ink sm:text-5xl" id="ai-discovery-center-title">
            开源 AI 智能榜
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-muted sm:text-base">
            在八个领域中，寻找下一件值得尝试的工具。每日更新，亦可回看往日榜单。
          </p>
        </div>

        <div className="flex gap-6 border-l border-line pl-5 text-xs text-muted">
          <div>
            <span className="block font-mono text-xl font-semibold text-ink">08</span>
            <span className="mt-1 block">分类视图</span>
          </div>
          <div>
            <span className="block font-mono text-xl font-semibold text-ink">10</span>
            <span className="mt-1 block">每类项目</span>
          </div>
          <div>
            <span className="block font-mono text-xl font-semibold text-positive">DAILY</span>
            <span className="mt-1 block">每日更新</span>
          </div>
        </div>
      </div>

      <AiDiscoveryDashboard />
    </section>
  );
}
