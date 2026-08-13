"use client";

import type { DashboardSnapshotHistoryResponse } from "@/features/ai-discovery-center/types/dashboard";

type DashboardSnapshotSelectorProps = Readonly<{
  value: "latest" | string;
  history: DashboardSnapshotHistoryResponse | null;
  isLoading: boolean;
  onChange(value: "latest" | string): void;
}>;

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function dateLabel(date: string) {
  return dateFormatter.format(new Date(`${date}T00:00:00.000Z`));
}

export function DashboardSnapshotSelector({
  value,
  history,
  isLoading,
  onChange,
}: DashboardSnapshotSelectorProps) {
  return (
    <label className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-black/20 px-3 py-2">
      <span className="text-[11px] font-medium tracking-wide text-zinc-500">快照</span>
      <select
        aria-label="选择榜单快照"
        className="min-w-32 bg-transparent text-xs font-medium text-zinc-200 outline-none disabled:cursor-wait disabled:text-zinc-500"
        disabled={isLoading}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        <option className="bg-zinc-950" value="latest">
          最新发布
        </option>
        {history?.snapshots.map(({ snapshotDate }) => (
          <option className="bg-zinc-950" key={snapshotDate} value={snapshotDate}>
            {dateLabel(snapshotDate)}
          </option>
        ))}
      </select>
    </label>
  );
}
