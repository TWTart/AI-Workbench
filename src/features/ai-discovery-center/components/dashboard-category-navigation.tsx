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
              className={`group rounded-md border px-3 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 disabled:cursor-wait disabled:opacity-60 ${
                active
                  ? "border-accent bg-gold/30 shadow-sm"
                  : "border-line bg-soft hover:border-line hover:bg-soft"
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
                    ? "bg-gold text-ink"
                    : "bg-soft text-muted group-hover:text-ink"
                }`}
              >
                {category.mark}
              </span>
              <span className={`mt-3 block text-xs font-semibold ${active ? "text-ink" : "text-ink"}`}>
                {category.label}
              </span>
              <span className="mt-0.5 block text-[10px] text-muted">
                {category.caption}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
