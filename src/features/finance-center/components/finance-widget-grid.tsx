import type { FinanceWidgetDefinition } from "@/features/finance-center/types/widget";

type FinanceWidgetGridProps = {
  widgets: readonly FinanceWidgetDefinition[];
};

export function FinanceWidgetGrid({ widgets }: FinanceWidgetGridProps) {
  return (
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
      {widgets.map(({ id, Component }) => (
        <Component key={id} />
      ))}
    </div>
  );
}
