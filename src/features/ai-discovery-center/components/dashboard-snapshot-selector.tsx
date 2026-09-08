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
    <label className="flex items-center gap-3 rounded-sm border border-line bg-soft px-3 py-2">
      <span className="text-[11px] font-medium tracking-wide text-muted">快照</span>
      <select
        aria-label="选择榜单快照"
        className="min-w-32 bg-transparent text-xs font-medium text-ink outline-none disabled:cursor-wait disabled:text-muted"
        disabled={isLoading}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        <option className="bg-soft" value="latest">
          最新发布
        </option>
        {history?.snapshots.map(({ snapshotDate }) => (
          <option className="bg-soft" key={snapshotDate} value={snapshotDate}>
            {dateLabel(snapshotDate)}
          </option>
        ))}
      </select>
    </label>
  );
}
