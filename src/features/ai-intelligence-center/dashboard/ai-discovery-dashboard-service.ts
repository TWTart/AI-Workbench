import "server-only";

import {
  AI_DISCOVERY_DASHBOARD_V1_VERSION,
  AiDiscoveryDashboardError,
  type AiDiscoveryDashboardRankingResponse,
  type AiDiscoveryDashboardSnapshotHistoryResponse,
} from "@/features/ai-intelligence-center/dashboard/ai-discovery-dashboard-contract";
import {
  buildAiDiscoveryCategoryProjection,
  type AiDiscoveryCategoryProjectionResult,
} from "@/features/ai-intelligence-center/intelligence/projection/ai-discovery-category-projection";
import {
  AI_DISCOVERY_CATEGORY_IDS,
  getAiDiscoveryCategoryProjectionTaxonomy,
  type AiDiscoveryCategoryId,
} from "@/features/ai-intelligence-center/intelligence/projection/ai-discovery-category-taxonomy";
import type { GithubAiRankingSnapshot } from "@/features/ai-intelligence-center/intelligence/snapshot/github-ai-ranking-snapshot";
import {
  findAiDiscoveryDashboardPublishedSnapshotByDate,
  getAiDiscoveryDashboardProjectionEvidence,
  getLatestAiDiscoveryDashboardPublishedSnapshot,
  listAiDiscoveryDashboardPublishedSnapshots,
  type AiDiscoveryDashboardProjectionEvidence,
  type AiDiscoveryDashboardPublishedSnapshotSummary,
} from "@/features/ai-intelligence-center/repositories/github-dashboard-read-repository";
import type { GithubAiLastKnownGood } from "@/features/ai-intelligence-center/repositories/github-analysis-manifest-lifecycle-repository";

type DashboardRankingSelection = Readonly<{
  category: AiDiscoveryCategoryId;
  snapshot: "latest" | string;
}>;

type DashboardSnapshotSelection = Readonly<{
  limit: number;
  before: string | null;
}>;

type DashboardReadPort = Readonly<{
  getLatest(ownerId: string): Promise<GithubAiLastKnownGood | null>;
  findByDate(
    ownerId: string,
    analysisDate: string,
  ): Promise<GithubAiLastKnownGood | null>;
  list(
    ownerId: string,
    options: Readonly<{ limit: number; before: string | null }>,
  ): Promise<readonly AiDiscoveryDashboardPublishedSnapshotSummary[]>;
  getEvidence(
    ownerId: string,
    snapshot: GithubAiRankingSnapshot,
  ): Promise<AiDiscoveryDashboardProjectionEvidence>;
}>;

type DashboardServiceDependencies = Readonly<{
  repository: DashboardReadPort;
  buildProjection: typeof buildAiDiscoveryCategoryProjection;
}>;

const defaultDependencies: DashboardServiceDependencies = {
  repository: {
    getLatest: getLatestAiDiscoveryDashboardPublishedSnapshot,
    findByDate: findAiDiscoveryDashboardPublishedSnapshotByDate,
    list: listAiDiscoveryDashboardPublishedSnapshots,
    getEvidence: getAiDiscoveryDashboardProjectionEvidence,
  },
  buildProjection: buildAiDiscoveryCategoryProjection,
};

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const rankingParameters = new Set(["category", "snapshot"]);
const snapshotParameters = new Set(["limit", "before"]);
const defaultHistoryLimit = 30;
const maximumHistoryLimit = 90;

function invalidRequest(): never {
  throw new AiDiscoveryDashboardError(
    "AI_DISCOVERY_DASHBOARD_INVALID_REQUEST",
  );
}

function requireDate(value: unknown) {
  if (typeof value !== "string" || !datePattern.test(value)) {
    return invalidRequest();
  }

  const timestamp = Date.parse(`${value}T00:00:00.000Z`);

  if (
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10) !== value
  ) {
    return invalidRequest();
  }

  return value;
}

function onlyAllowedParameters(
  parameters: URLSearchParams,
  allowed: ReadonlySet<string>,
) {
  for (const key of parameters.keys()) {
    if (!allowed.has(key) || parameters.getAll(key).length !== 1) {
      return invalidRequest();
    }
  }
}

export function parseAiDiscoveryDashboardRankingQuery(
  parameters: URLSearchParams,
): DashboardRankingSelection {
  onlyAllowedParameters(parameters, rankingParameters);
  const category = parameters.get("category");

  if (!AI_DISCOVERY_CATEGORY_IDS.some((id) => id === category)) {
    return invalidRequest();
  }

  const snapshotValue = parameters.get("snapshot") ?? "latest";
  const snapshot =
    snapshotValue === "latest" ? snapshotValue : requireDate(snapshotValue);

  return Object.freeze({
    category: category as AiDiscoveryCategoryId,
    snapshot,
  });
}

export function parseAiDiscoveryDashboardSnapshotQuery(
  parameters: URLSearchParams,
): DashboardSnapshotSelection {
  onlyAllowedParameters(parameters, snapshotParameters);
  const rawLimit = parameters.get("limit");
  const limit = rawLimit === null ? defaultHistoryLimit : Number(rawLimit);

  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > maximumHistoryLimit ||
    (rawLimit !== null && String(limit) !== rawLimit)
  ) {
    return invalidRequest();
  }

  const rawBefore = parameters.get("before");

  return Object.freeze({
    limit,
    before: rawBefore === null ? null : requireDate(rawBefore),
  });
}

function snapshotPayload(published: GithubAiLastKnownGood) {
  return published.snapshot.snapshot_payload as unknown as GithubAiRankingSnapshot;
}

function rankingResponse(
  selection: DashboardRankingSelection,
  projection: AiDiscoveryCategoryProjectionResult,
  previousProjection: AiDiscoveryCategoryProjectionResult | null,
): AiDiscoveryDashboardRankingResponse {
  const category = projection.categories.find(
    ({ categoryId }) => categoryId === selection.category,
  );

  if (!category) {
    throw new AiDiscoveryDashboardError(
      "AI_DISCOVERY_DASHBOARD_DATA_UNAVAILABLE",
    );
  }

  const previousCategory = previousProjection?.categories.find(
    ({ categoryId }) => categoryId === selection.category,
  );
  const previousRankByRepositoryId = new Map(
    (previousCategory?.repositories ?? []).map((repository) => [
      repository.githubRepositoryId,
      repository.projectionRank,
    ]),
  );

  return Object.freeze({
    contractVersion: AI_DISCOVERY_DASHBOARD_V1_VERSION,
    snapshot: Object.freeze({
      date: projection.analysisDate,
      selection:
        selection.snapshot === "latest" ? "latest" : "historical",
    }),
    category: Object.freeze({
      id: category.categoryId,
      label: category.categoryName,
    }),
    rankings: Object.freeze(
      category.repositories.map((repository) => {
        const previousRank = previousRankByRepositoryId.get(
          repository.githubRepositoryId,
        );
        const positions =
          previousRank === undefined
            ? null
            : previousRank - repository.projectionRank;
        const status =
          positions === null
            ? "new"
            : positions > 0
              ? "up"
              : positions < 0
                ? "down"
                : "unchanged";

        return Object.freeze({
          rank: repository.projectionRank,
          repositoryName: repository.repositoryName,
          repositoryUrl: repository.repositoryUrl,
          description: repository.description,
          stars: repository.stars,
          forks: repository.forks,
          language: repository.language,
          repositoryUpdatedAt: repository.repositoryUpdatedAt,
          rankingChange: Object.freeze({ status, positions }),
          category: category.categoryId,
          score: repository.persistedScore,
          snapshotDate: projection.analysisDate,
        });
      }),
      ),
  });
}

function dataUnavailable(error: unknown): never {
  if (error instanceof AiDiscoveryDashboardError) {
    throw error;
  }

  throw new AiDiscoveryDashboardError(
    "AI_DISCOVERY_DASHBOARD_DATA_UNAVAILABLE",
  );
}

export class AiDiscoveryDashboardService {
  private readonly dependencies: DashboardServiceDependencies;

  constructor(dependencies: DashboardServiceDependencies = defaultDependencies) {
    this.dependencies = dependencies;
  }

  private async buildPublishedProjection(
    authorizedOwnerId: string,
    published: GithubAiLastKnownGood,
  ) {
    const snapshot = snapshotPayload(published);
    const evidence = await this.dependencies.repository.getEvidence(
      authorizedOwnerId,
      snapshot,
    );

    return this.dependencies.buildProjection({
      authorizedOwnerId,
      publication: {
        ownerId: published.manifest.owner_id,
        lifecycleStatus: "published",
        coverageStatus: "complete",
        publicationStatus: "eligible",
        snapshotDigest: published.snapshot.snapshot_digest,
      },
      snapshot,
      sourceEvidence: {
        ownerId: published.snapshot.owner_id,
        sourceArtifactDigest: evidence.sourceArtifactDigest,
        coverageStatus: "complete",
        collectedAt: evidence.collectedAt,
        repositories: evidence.repositories,
      },
    });
  }

  async rankings(
    authorizedOwnerId: string,
    parameters: URLSearchParams,
  ): Promise<AiDiscoveryDashboardRankingResponse> {
    const selection = parseAiDiscoveryDashboardRankingQuery(parameters);

    try {
      const published =
        selection.snapshot === "latest"
          ? await this.dependencies.repository.getLatest(authorizedOwnerId)
          : await this.dependencies.repository.findByDate(
              authorizedOwnerId,
              selection.snapshot,
            );

      if (published === null) {
        throw new AiDiscoveryDashboardError(
          selection.snapshot === "latest"
            ? "AI_DISCOVERY_DASHBOARD_DATA_UNAVAILABLE"
            : "AI_DISCOVERY_DASHBOARD_SNAPSHOT_NOT_FOUND",
        );
      }

      const projection = await this.buildPublishedProjection(
        authorizedOwnerId,
        published,
      );
      const previousDates = await this.dependencies.repository.list(
        authorizedOwnerId,
        { limit: 1, before: projection.analysisDate },
      );
      const previousPublished = previousDates[0]
        ? await this.dependencies.repository.findByDate(
            authorizedOwnerId,
            previousDates[0].analysisDate,
          )
        : null;
      const previousProjection = previousPublished
        ? await this.buildPublishedProjection(
            authorizedOwnerId,
            previousPublished,
          )
        : null;

      return rankingResponse(selection, projection, previousProjection);
    } catch (error) {
      return dataUnavailable(error);
    }
  }

  async snapshots(
    authorizedOwnerId: string,
    parameters: URLSearchParams,
  ): Promise<AiDiscoveryDashboardSnapshotHistoryResponse> {
    const selection = parseAiDiscoveryDashboardSnapshotQuery(parameters);

    try {
      const records = await this.dependencies.repository.list(
        authorizedOwnerId,
        {
          limit: selection.limit + 1,
          before: selection.before,
        },
      );
      const hasNext = records.length > selection.limit;
      const selected = records.slice(0, selection.limit);
      const taxonomy = getAiDiscoveryCategoryProjectionTaxonomy(
        "ai-discovery-category-projection-taxonomy-v1",
      );

      return Object.freeze({
        contractVersion: AI_DISCOVERY_DASHBOARD_V1_VERSION,
        snapshots: Object.freeze(
          selected.map(({ analysisDate }) =>
            Object.freeze({
              snapshotDate: analysisDate,
              categoryAvailability: Object.freeze(
                taxonomy.categories.map(({ categoryId }) => categoryId),
              ),
            }),
          ),
        ),
        nextBefore:
          hasNext && selected.length > 0
            ? selected[selected.length - 1].analysisDate
            : null,
      });
    } catch (error) {
      return dataUnavailable(error);
    }
  }
}

const dashboardService = new AiDiscoveryDashboardService();

export function readAiDiscoveryDashboardRankings(
  authorizedOwnerId: string,
  parameters: URLSearchParams,
) {
  return dashboardService.rankings(authorizedOwnerId, parameters);
}

export function readAiDiscoveryDashboardSnapshots(
  authorizedOwnerId: string,
  parameters: URLSearchParams,
) {
  return dashboardService.snapshots(authorizedOwnerId, parameters);
}
