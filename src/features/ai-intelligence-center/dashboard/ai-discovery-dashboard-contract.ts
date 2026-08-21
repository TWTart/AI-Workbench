import "server-only";

import type { AiDiscoveryCategoryId } from "@/features/ai-intelligence-center/intelligence/projection/ai-discovery-category-taxonomy";

export const AI_DISCOVERY_DASHBOARD_V1_VERSION =
  "ai-discovery-dashboard-v1" as const;

export type AiDiscoveryDashboardErrorCode =
  | "AI_DISCOVERY_DASHBOARD_INVALID_REQUEST"
  | "AI_DISCOVERY_DASHBOARD_SNAPSHOT_NOT_FOUND"
  | "AI_DISCOVERY_DASHBOARD_DATA_UNAVAILABLE";

const errorMessages: Record<AiDiscoveryDashboardErrorCode, string> = {
  AI_DISCOVERY_DASHBOARD_INVALID_REQUEST:
    "AI Discovery Dashboard request is invalid.",
  AI_DISCOVERY_DASHBOARD_SNAPSHOT_NOT_FOUND:
    "AI Discovery Dashboard Snapshot was not found.",
  AI_DISCOVERY_DASHBOARD_DATA_UNAVAILABLE:
    "AI Discovery Dashboard data is unavailable.",
};

const errorStatuses: Record<AiDiscoveryDashboardErrorCode, 400 | 404 | 503> = {
  AI_DISCOVERY_DASHBOARD_INVALID_REQUEST: 400,
  AI_DISCOVERY_DASHBOARD_SNAPSHOT_NOT_FOUND: 404,
  AI_DISCOVERY_DASHBOARD_DATA_UNAVAILABLE: 503,
};

export class AiDiscoveryDashboardError extends Error {
  readonly code: AiDiscoveryDashboardErrorCode;
  readonly status: 400 | 404 | 503;

  constructor(code: AiDiscoveryDashboardErrorCode) {
    super(errorMessages[code]);
    this.name = "AiDiscoveryDashboardError";
    this.code = code;
    this.status = errorStatuses[code];
  }
}

export type AiDiscoveryDashboardRankingItem = Readonly<{
  rank: number;
  repositoryName: string;
  repositoryUrl: string;
  description: string | null;
  stars: number;
  forks: number;
  language: string | null;
  repositoryUpdatedAt: string;
  rankingChange: Readonly<{
    status: "up" | "down" | "new" | "unchanged";
    positions: number | null;
  }>;
  category: AiDiscoveryCategoryId;
  score: number;
  snapshotDate: string;
}>;

export type AiDiscoveryDashboardRankingResponse = Readonly<{
  contractVersion: typeof AI_DISCOVERY_DASHBOARD_V1_VERSION;
  snapshot: Readonly<{
    date: string;
    selection: "latest" | "historical";
  }>;
  category: Readonly<{
    id: AiDiscoveryCategoryId;
    label: string;
  }>;
  rankings: readonly AiDiscoveryDashboardRankingItem[];
}>;

export type AiDiscoveryDashboardSnapshotSummary = Readonly<{
  snapshotDate: string;
  categoryAvailability: readonly AiDiscoveryCategoryId[];
}>;

export type AiDiscoveryDashboardSnapshotHistoryResponse = Readonly<{
  contractVersion: typeof AI_DISCOVERY_DASHBOARD_V1_VERSION;
  snapshots: readonly AiDiscoveryDashboardSnapshotSummary[];
  nextBefore: string | null;
}>;

export type AiDiscoveryDashboardErrorResponse = Readonly<{
  code: AiDiscoveryDashboardErrorCode;
  error: string;
}>;
