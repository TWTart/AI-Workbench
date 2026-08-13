"use client";

import {
  dashboardCategories,
  type DashboardCategoryId,
} from "@/features/ai-discovery-center/types/dashboard";

type DashboardCategoryNavigationProps = Readonly<{
  activeCategory: DashboardCategoryId;
  onChange(category: DashboardCategoryId): void;
  disabled?: boolean;
}>;

export function DashboardCategoryNavigation({
  activeCategory,
  onChange,
  disabled = false,
}: DashboardCategoryNavigationProps) {
  return (
    <nav aria-label="AI 项目分类" className="overflow-x-auto pb-2">
      <div className="grid min-w-[920px] grid-cols-8 gap-2" role="tablist">
        {dashboardCategories.map((category) => {
          const active = category.id === activeCategory;

          return (
            <button
              aria-selected={active}
              className={`group rounded-2xl border px-3 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300/70 disabled:cursor-wait disabled:opacity-60 ${
                active
                  ? "border-violet-300/40 bg-violet-300/[0.12] shadow-[0_12px_36px_rgba(139,92,246,0.12)]"
                  : "border-white/[0.08] bg-white/[0.025] hover:border-white/15 hover:bg-white/[0.05]"
              }`}
              disabled={disabled}
              key={category.id}
              onClick={() => onChange(category.id)}
              role="tab"
              type="button"
            >
              <span
                className={`inline-flex h-7 min-w-7 items-center justify-center rounded-lg px-1.5 font-mono text-[10px] font-semibold ${
                  active
                    ? "bg-violet-300 text-violet-950"
                    : "bg-white/[0.06] text-zinc-400 group-hover:text-zinc-200"
                }`}
              >
                {category.mark}
              </span>
              <span className={`mt-3 block text-xs font-semibold ${active ? "text-white" : "text-zinc-300"}`}>
                {category.label}
              </span>
              <span className="mt-0.5 block text-[10px] text-zinc-600">
                {category.caption}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
