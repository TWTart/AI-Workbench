import { AiDiscoveryWidgetGrid } from "@/features/ai-discovery-center/components/ai-discovery-widget-grid";
import { aiDiscoveryWidgets } from "@/features/ai-discovery-center/widgets/registry";

export function AiDiscoveryCenter() {
  return (
    <section className="mx-auto max-w-7xl px-5 pb-16 pt-12 sm:px-8 lg:px-10" aria-labelledby="ai-discovery-center-title">
      <div className="mb-9 max-w-3xl">
        <p className="text-sm font-medium tracking-[0.18em] text-violet-300">AI DISCOVERY CENTER</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl" id="ai-discovery-center-title">
          AI 发现中心
        </h1>
        <p className="mt-3 text-sm leading-6 text-zinc-400 sm:text-base">
          从开源生态中发现近期活跃、增长迅速且值得关注的 AI 项目。
        </p>
      </div>

      <AiDiscoveryWidgetGrid widgets={aiDiscoveryWidgets} />
    </section>
  );
}
