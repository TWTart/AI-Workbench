import { FinanceWidgetGrid } from "@/features/finance-center/components/finance-widget-grid";
import { financeWidgets } from "@/features/finance-center/widgets/registry";

export function FinanceCenter() {
  return (
    <section className="mx-auto max-w-7xl px-5 pb-16 pt-12 sm:px-8 lg:px-10" aria-labelledby="finance-center-title">
      <div className="mb-9 max-w-2xl">
        <p className="text-sm font-medium tracking-[0.18em] text-cyan-300">FINANCE CENTER</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl" id="finance-center-title">金融中心</h1>
        <p className="mt-3 text-sm leading-6 text-zinc-400 sm:text-base">快速查看日常使用的金融参考信息。</p>
      </div>

      <FinanceWidgetGrid widgets={financeWidgets} />
    </section>
  );
}
