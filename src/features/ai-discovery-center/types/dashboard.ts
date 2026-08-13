import type {
  AiDiscoveryDashboardRankingItem,
  AiDiscoveryDashboardRankingResponse,
  AiDiscoveryDashboardSnapshotHistoryResponse,
} from "@/features/ai-intelligence-center/dashboard/ai-discovery-dashboard-contract";

export const dashboardCategories = Object.freeze([
  {
    id: "agent",
    label: "AI Agent",
    caption: "智能体",
    mark: "AG",
  },
  { id: "llm", label: "LLM", caption: "大语言模型", mark: "LLM" },
  {
    id: "coding_ai",
    label: "Coding AI",
    caption: "编程助手",
    mark: "</>",
  },
  {
    id: "image_ai",
    label: "Image AI",
    caption: "图像生成",
    mark: "IMG",
  },
  {
    id: "video_ai",
    label: "Video AI",
    caption: "视频生成",
    mark: "VID",
  },
  {
    id: "audio_ai",
    label: "Audio AI",
    caption: "音频智能",
    mark: "AUD",
  },
  {
    id: "framework",
    label: "AI Framework",
    caption: "开发框架",
    mark: "FW",
  },
  {
    id: "developer_tools",
    label: "Developer Tools",
    caption: "开发工具",
    mark: "DEV",
  },
] as const);

export type DashboardCategoryId = (typeof dashboardCategories)[number]["id"];
export type DashboardRankingItem = AiDiscoveryDashboardRankingItem;
export type DashboardRankingResponse = AiDiscoveryDashboardRankingResponse;
export type DashboardSnapshotHistoryResponse =
  AiDiscoveryDashboardSnapshotHistoryResponse;

export function getDashboardCategory(categoryId: DashboardCategoryId) {
  return dashboardCategories.find(({ id }) => id === categoryId) ?? dashboardCategories[0];
}
