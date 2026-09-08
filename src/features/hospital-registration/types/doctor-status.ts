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
  not_checked: "bg-soft text-ink ring-line",
  available_today: "bg-positive/10 text-positive ring-positive/30",
  unavailable_today: "bg-negative/10 text-negative ring-negative/30",
  booked: "bg-accent/10 text-accent ring-accent/30",
  completed: "bg-accent/10 text-accent ring-accent/30",
};
