import type { AiDiscoveryWidgetDefinition } from "@/features/ai-discovery-center/types/widget";

type AiDiscoveryWidgetGridProps = {
  widgets: readonly AiDiscoveryWidgetDefinition[];
};

export function AiDiscoveryWidgetGrid({ widgets }: AiDiscoveryWidgetGridProps) {
  return (
    <div className="grid gap-6">
      {widgets.map(({ id, Component }) => (
        <Component key={id} />
      ))}
    </div>
  );
}
