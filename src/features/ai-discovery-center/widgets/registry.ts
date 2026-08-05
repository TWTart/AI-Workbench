import { GitHubAiProjectsWidget } from "@/features/ai-discovery-center/components/github-ai-projects-widget";
import type { AiDiscoveryWidgetDefinition } from "@/features/ai-discovery-center/types/widget";

/** AI Discovery Center composition point for independently owned discovery widgets. */
export const aiDiscoveryWidgets: readonly AiDiscoveryWidgetDefinition[] = [
  {
    id: "github-ai-discovery-ranking",
    Component: GitHubAiProjectsWidget,
  },
];
