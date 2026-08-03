import type { AvailabilityStatus } from "@/lib/supabase/database.types";

export const doctorStatusOptions: ReadonlyArray<{ value: AvailabilityStatus; label: string }> = [
  { value: "not_checked", label: "未查询" },
  { value: "available_today", label: "有号" },
  { value: "unavailable_today", label: "无号" },
  { value: "booked", label: "已预约" },
  { value: "completed", label: "已完成" },
];

export const doctorStatusLabels = Object.fromEntries(doctorStatusOptions.map((option) => [option.value, option.label])) as Record<AvailabilityStatus, string>;

export const doctorStatusClasses: Record<AvailabilityStatus, string> = {
  not_checked: "bg-zinc-400/10 text-zinc-300 ring-zinc-400/20",
  available_today: "bg-emerald-400/10 text-emerald-300 ring-emerald-400/20",
  unavailable_today: "bg-rose-400/10 text-rose-300 ring-rose-400/20",
  booked: "bg-cyan-400/10 text-cyan-300 ring-cyan-400/20",
  completed: "bg-violet-400/10 text-violet-300 ring-violet-400/20",
};
