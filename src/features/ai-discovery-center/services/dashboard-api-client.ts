import type {
  DashboardCategoryId,
  DashboardRankingItem,
  DashboardRankingResponse,
  DashboardSnapshotHistoryResponse,
} from "@/features/ai-discovery-center/types/dashboard";
import { dashboardCategories } from "@/features/ai-discovery-center/types/dashboard";

const rankingsEndpoint = "/api/ai-discovery/dashboard/rankings";
const snapshotsEndpoint = "/api/ai-discovery/dashboard/snapshots";
const dashboardContractVersion = "ai-discovery-dashboard-v1";
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const githubRepositoryUrlPattern = /^https:\/\/github\.com\/[^/?#]+\/[^/?#]+$/;

export class DashboardApiClientError extends Error {
  constructor() {
    super("暂时无法读取 AI 发现榜单，请稍后重试。");
    this.name = "DashboardApiClientError";
  }
}

function invalidResponse(): never {
  throw new DashboardApiClientError();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCategoryId(value: unknown): value is DashboardCategoryId {
  return dashboardCategories.some(({ id }) => id === value);
}

function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !datePattern.test(value)) {
    return false;
  }

  const epoch = Date.parse(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(epoch) &&
    new Date(epoch).toISOString().slice(0, 10) === value
  );
}

function isTimestamp(value: unknown): value is string {
  if (typeof value !== "string") {
    return false;
  }

  const epoch = Date.parse(value);
  return Number.isFinite(epoch) && new Date(epoch).toISOString() === value;
}

function boundedString(value: unknown, maximumLength: number) {
  return typeof value === "string" && value.length <= maximumLength;
}

function rankingItem(
  value: unknown,
  category: DashboardCategoryId,
  snapshotDate: string,
  expectedRank: number,
): value is DashboardRankingItem {
  if (!isRecord(value)) {
    return false;
  }

  const change = value.rankingChange;

  if (
    !isRecord(change) ||
    !["up", "down", "new", "unchanged"].includes(String(change.status)) ||
    (change.positions !== null && !Number.isSafeInteger(change.positions)) ||
    (change.status === "new"
      ? change.positions !== null
      : typeof change.positions !== "number") ||
    (change.status === "up" && (change.positions as number) <= 0) ||
    (change.status === "down" && (change.positions as number) >= 0) ||
    (change.status === "unchanged" && change.positions !== 0)
  ) {
    return false;
  }

  return (
    value.rank === expectedRank &&
    Number.isSafeInteger(value.rank) &&
    value.rank >= 1 &&
    value.rank <= 10 &&
    boundedString(value.repositoryName, 200) &&
    typeof value.repositoryUrl === "string" &&
    value.repositoryUrl.length <= 500 &&
    githubRepositoryUrlPattern.test(value.repositoryUrl) &&
    (value.description === null || boundedString(value.description, 10_000)) &&
    Number.isSafeInteger(value.stars) &&
    (value.stars as number) >= 0 &&
    Number.isSafeInteger(value.forks) &&
    (value.forks as number) >= 0 &&
    (value.language === null || boundedString(value.language, 100)) &&
    isTimestamp(value.repositoryUpdatedAt) &&
    value.category === category &&
    typeof value.score === "number" &&
    Number.isFinite(value.score) &&
    value.snapshotDate === snapshotDate
  );
}

function parseRankingResponse(
  value: unknown,
  requestedCategory: DashboardCategoryId,
  requestedSnapshot: "latest" | string,
): DashboardRankingResponse {
  if (
    !isRecord(value) ||
    value.contractVersion !== dashboardContractVersion ||
    !isRecord(value.snapshot) ||
    !isRecord(value.category) ||
    !Array.isArray(value.rankings)
  ) {
    return invalidResponse();
  }

  const snapshot = value.snapshot;
  const category = value.category;
  const rankings = value.rankings;

  if (!isDate(snapshot.date)) {
    return invalidResponse();
  }

  const snapshotDate = snapshot.date;

  if (
    !["latest", "historical"].includes(String(snapshot.selection)) ||
    (requestedSnapshot === "latest"
      ? snapshot.selection !== "latest"
      : snapshot.selection !== "historical" ||
        snapshotDate !== requestedSnapshot) ||
    category.id !== requestedCategory ||
    !boundedString(category.label, 100) ||
    rankings.length > 10 ||
    rankings.some(
      (item, index) =>
        !rankingItem(
          item,
          requestedCategory,
          snapshotDate,
          index + 1,
        ),
    )
  ) {
    return invalidResponse();
  }

  return value as unknown as DashboardRankingResponse;
}

function parseSnapshotHistoryResponse(
  value: unknown,
): DashboardSnapshotHistoryResponse {
  if (
    !isRecord(value) ||
    value.contractVersion !== dashboardContractVersion ||
    !Array.isArray(value.snapshots) ||
    value.snapshots.length > 90 ||
    (value.nextBefore !== null && !isDate(value.nextBefore))
  ) {
    return invalidResponse();
  }

  const dates = new Set<string>();

  for (const snapshot of value.snapshots) {
    if (
      !isRecord(snapshot) ||
      !isDate(snapshot.snapshotDate) ||
      dates.has(snapshot.snapshotDate) ||
      !Array.isArray(snapshot.categoryAvailability) ||
      snapshot.categoryAvailability.some((category) => !isCategoryId(category))
    ) {
      return invalidResponse();
    }

    dates.add(snapshot.snapshotDate);
  }

  return value as unknown as DashboardSnapshotHistoryResponse;
}

async function getJson(url: string, signal?: AbortSignal) {
  let response: Response;

  try {
    response = await fetch(url, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }

    return invalidResponse();
  }

  if (!response.ok) {
    return invalidResponse();
  }

  try {
    return await response.json();
  } catch {
    return invalidResponse();
  }
}

export async function fetchDashboardRankings(input: Readonly<{
  category: DashboardCategoryId;
  snapshot: "latest" | string;
  signal?: AbortSignal;
}>) {
  if (
    !isCategoryId(input.category) ||
    (input.snapshot !== "latest" && !isDate(input.snapshot))
  ) {
    return invalidResponse();
  }

  const parameters = new URLSearchParams({
    category: input.category,
    snapshot: input.snapshot,
  });
  const value = await getJson(`${rankingsEndpoint}?${parameters}`, input.signal);
  return parseRankingResponse(value, input.category, input.snapshot);
}

export async function fetchDashboardSnapshots(signal?: AbortSignal) {
  const parameters = new URLSearchParams({ limit: "90" });
  const value = await getJson(`${snapshotsEndpoint}?${parameters}`, signal);
  return parseSnapshotHistoryResponse(value);
}
