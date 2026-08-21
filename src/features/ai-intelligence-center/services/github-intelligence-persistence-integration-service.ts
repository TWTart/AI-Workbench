import "server-only";

import {
  classifyGithubAiRepository,
  GITHUB_AI_CLASSIFIER_V1_VERSION,
  type GithubAiClassificationResult,
} from "@/features/ai-intelligence-center/intelligence/classification/github-ai-classifier";
import {
  calculateGithubAiRepositoryGrowth,
  GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION,
  type GithubAiGrowthSourceCoverage,
  type GithubAiRepositoryGrowthResult,
} from "@/features/ai-intelligence-center/intelligence/growth/github-ai-growth-calculator";
import {
  createGithubAiPublicationManifest,
  GITHUB_AI_PUBLICATION_MANIFEST_V1_VERSION,
  type GithubAiPublicationManifest,
} from "@/features/ai-intelligence-center/intelligence/manifest/github-ai-publication-manifest";
import {
  GITHUB_AI_RANKING_V1_VERSION,
  rankGithubAiRepositories,
  type GithubAiRankingCandidate,
  type GithubAiRankingEngineResult,
} from "@/features/ai-intelligence-center/intelligence/ranking/github-ai-ranking-engine";
import {
  createGithubAiRankingSnapshot,
  GITHUB_AI_RANKING_SNAPSHOT_V1_VERSION,
  type GithubAiRankingSnapshot,
  type GithubAiSnapshotCandidate,
} from "@/features/ai-intelligence-center/intelligence/snapshot/github-ai-ranking-snapshot";
import { getGithubAiTaxonomyRegistry } from "@/features/ai-intelligence-center/intelligence/taxonomy/github-ai-taxonomy-registry";
import { mapV3ProfilesToClassifierV1Signals } from "@/features/ai-intelligence-center/ingestion/github-search-profile-classifier-compatibility";
import { GITHUB_AI_SEARCH_PROFILE_REGISTRY_V3_VERSION } from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry-v3";
import { getGithubSearchProfileRegistry } from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry";
import type {
  NormalizedGithubRepository,
  NormalizedGithubRepositoryMetrics,
} from "@/features/ai-intelligence-center/ingestion/github-repository-domain";
import {
  completeGithubAiShadowManifest,
  getLatestPublishedGithubAiSnapshot,
  GithubAiManifestRecoveryRequiredError,
  markGithubAiAnalysisManifestFailed,
  publishGithubAiSnapshot,
  type GithubAiLastKnownGood,
  type GithubAiManifestArtifactFinalizationInput,
  type GithubAiManifestFailureInput,
  type GithubAiManifestPublicationInput,
} from "@/features/ai-intelligence-center/repositories/github-analysis-manifest-lifecycle-repository";
import {
  createRunningGithubAiAnalysisManifest,
  findGithubAiAnalysisManifestById,
  findGithubAiAnalysisManifestByIdentity,
  type GithubAiAnalysisManifestIdentity,
  type GithubAiRunningManifestPersistenceInput,
} from "@/features/ai-intelligence-center/repositories/github-analysis-manifest-repository";
import type { GithubAiAnalysisManifestRow } from "@/lib/supabase/database.types";

export type GithubAiIntelligenceAnalysisContext = Readonly<{
  semanticContractVersion: typeof GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION;
  searchProfileRegistryVersion: string;
  taxonomyVersion: string;
  classifierVersion: typeof GITHUB_AI_CLASSIFIER_V1_VERSION;
  growthVersion: typeof GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION;
  rankingVersion: typeof GITHUB_AI_RANKING_V1_VERSION;
  algorithmVersion: typeof GITHUB_AI_RANKING_V1_VERSION;
  snapshotVersion: typeof GITHUB_AI_RANKING_SNAPSHOT_V1_VERSION;
  manifestVersion: typeof GITHUB_AI_PUBLICATION_MANIFEST_V1_VERSION;
  analysisAt: string;
  analysisDate: string;
}>;

export type GithubAiTrustedIntelligenceCandidate = Readonly<{
  repository: NormalizedGithubRepository;
  matchedProfileIds: readonly string[];
  repositoryFirstSeenAt: string;
  metricsHistory: readonly NormalizedGithubRepositoryMetrics[];
}>;

export type GithubAiIntelligencePersistenceIntegrationRequest = Readonly<{
  sourceIngestionRunId: string;
  sourceCoverage: GithubAiGrowthSourceCoverage;
  analysisContext: GithubAiIntelligenceAnalysisContext;
  lifecycle: Readonly<{
    startedAt: string;
    finishedAt: string;
  }>;
  candidates: readonly GithubAiTrustedIntelligenceCandidate[];
}>;

export type GithubAiIntelligencePersistenceIntegrationResult = Readonly<{
  sourceIngestionRunId: string;
  analysisAt: string;
  analysisDate: string;
  coverageStatus: "complete" | "partial";
  publicationStatus: "eligible" | "shadow_only" | "blocked";
  lifecycleStatus: "published" | "shadow_complete";
  snapshotId: string;
  snapshotDigest: string;
  inputDigest: string;
  manifestId: string;
  lastKnownGood: Readonly<{
    manifestId: string;
    snapshotId: string;
    snapshotDigest: string;
  }> | null;
}>;

export type GithubAiIntelligencePersistenceIntegrationErrorCode =
  | "GITHUB_AI_INTEGRATION_INVALID_INPUT"
  | "GITHUB_AI_INTEGRATION_CLASSIFICATION_FAILED"
  | "GITHUB_AI_INTEGRATION_GROWTH_FAILED"
  | "GITHUB_AI_INTEGRATION_RANKING_FAILED"
  | "GITHUB_AI_INTEGRATION_SNAPSHOT_VALIDATION_FAILED"
  | "GITHUB_AI_INTEGRATION_MANIFEST_VALIDATION_FAILED"
  | "GITHUB_AI_INTEGRATION_SNAPSHOT_PERSISTENCE_FAILED"
  | "GITHUB_AI_INTEGRATION_MANIFEST_CREATION_FAILED"
  | "GITHUB_AI_INTEGRATION_MANIFEST_FINALIZATION_FAILED"
  | "GITHUB_AI_INTEGRATION_AUTHORITATIVE_READBACK_FAILED"
  | "GITHUB_AI_INTEGRATION_LAST_KNOWN_GOOD_READ_FAILED";

const integrationErrorMessages: Record<
  GithubAiIntelligencePersistenceIntegrationErrorCode,
  string
> = {
  GITHUB_AI_INTEGRATION_INVALID_INPUT:
    "GitHub AI intelligence integration input is invalid.",
  GITHUB_AI_INTEGRATION_CLASSIFICATION_FAILED:
    "GitHub AI intelligence classification failed.",
  GITHUB_AI_INTEGRATION_GROWTH_FAILED:
    "GitHub AI intelligence growth calculation failed.",
  GITHUB_AI_INTEGRATION_RANKING_FAILED:
    "GitHub AI intelligence ranking failed.",
  GITHUB_AI_INTEGRATION_SNAPSHOT_VALIDATION_FAILED:
    "GitHub AI intelligence Snapshot validation failed.",
  GITHUB_AI_INTEGRATION_MANIFEST_VALIDATION_FAILED:
    "GitHub AI intelligence Manifest validation failed.",
  GITHUB_AI_INTEGRATION_SNAPSHOT_PERSISTENCE_FAILED:
    "GitHub AI intelligence Snapshot persistence failed.",
  GITHUB_AI_INTEGRATION_MANIFEST_CREATION_FAILED:
    "GitHub AI intelligence Manifest creation failed.",
  GITHUB_AI_INTEGRATION_MANIFEST_FINALIZATION_FAILED:
    "GitHub AI intelligence Manifest finalization failed.",
  GITHUB_AI_INTEGRATION_AUTHORITATIVE_READBACK_FAILED:
    "GitHub AI intelligence authoritative readback failed.",
  GITHUB_AI_INTEGRATION_LAST_KNOWN_GOOD_READ_FAILED:
    "GitHub AI intelligence Last Known Good read failed.",
};

export class GithubAiIntelligencePersistenceIntegrationError extends Error {
  readonly code: GithubAiIntelligencePersistenceIntegrationErrorCode;
  readonly manifestId: string | null;
  readonly recoveryRequired: boolean;

  constructor(
    code: GithubAiIntelligencePersistenceIntegrationErrorCode,
    options: Readonly<{
      manifestId?: string;
      recoveryRequired?: boolean;
    }> = {},
  ) {
    super(integrationErrorMessages[code]);
    this.name = "GithubAiIntelligencePersistenceIntegrationError";
    this.code = code;
    this.manifestId = options.manifestId ?? null;
    this.recoveryRequired = options.recoveryRequired ?? false;
  }
}

type IntegrationDependencies = Readonly<{
  classifyRepository(input: {
    taxonomyVersion: string;
    repository: NormalizedGithubRepository;
    matchedProfileIds: readonly string[];
  }): GithubAiClassificationResult;
  calculateGrowth(input: {
    classification: GithubAiClassificationResult;
    analysisDate: string;
    repositoryFirstSeenAt: string;
    sourceCoverage: GithubAiGrowthSourceCoverage;
    metricsHistory: readonly NormalizedGithubRepositoryMetrics[];
  }): GithubAiRepositoryGrowthResult;
  rankRepositories(input: {
    taxonomyVersion: string;
    analysisAt: string;
    analysisDate: string;
    sourceCoverage: GithubAiGrowthSourceCoverage;
    candidates: readonly GithubAiRankingCandidate[];
  }): GithubAiRankingEngineResult;
  createSnapshot(input: {
    searchProfileRegistryVersion: string;
    rankingResult: GithubAiRankingEngineResult;
    candidates: readonly GithubAiSnapshotCandidate[];
  }): GithubAiRankingSnapshot;
  createPublicationManifest(
    snapshot: GithubAiRankingSnapshot,
  ): GithubAiPublicationManifest;
  findManifestByIdentity(
    identity: GithubAiAnalysisManifestIdentity,
  ): Promise<GithubAiAnalysisManifestRow | null>;
  createRunningManifest(
    input: GithubAiRunningManifestPersistenceInput,
  ): Promise<GithubAiAnalysisManifestRow>;
  findManifestById(
    manifestId: string,
  ): Promise<GithubAiAnalysisManifestRow | null>;
  completeShadow(
    input: GithubAiManifestArtifactFinalizationInput,
  ): Promise<GithubAiAnalysisManifestRow>;
  publish(
    input: GithubAiManifestPublicationInput,
  ): Promise<GithubAiAnalysisManifestRow>;
  failManifest(
    input: GithubAiManifestFailureInput,
  ): Promise<GithubAiAnalysisManifestRow>;
  getLastKnownGood(): Promise<GithubAiLastKnownGood | null>;
}>;

const defaultDependencies: IntegrationDependencies = {
  classifyRepository: classifyGithubAiRepository,
  calculateGrowth: calculateGithubAiRepositoryGrowth,
  rankRepositories: rankGithubAiRepositories,
  createSnapshot: createGithubAiRankingSnapshot,
  createPublicationManifest: createGithubAiPublicationManifest,
  findManifestByIdentity: findGithubAiAnalysisManifestByIdentity,
  createRunningManifest: createRunningGithubAiAnalysisManifest,
  findManifestById: findGithubAiAnalysisManifestById,
  completeShadow: completeGithubAiShadowManifest,
  publish: publishGithubAiSnapshot,
  failManifest: markGithubAiAnalysisManifestFailed,
  getLastKnownGood: getLatestPublishedGithubAiSnapshot,
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const requestFields = new Set([
  "sourceIngestionRunId",
  "sourceCoverage",
  "analysisContext",
  "lifecycle",
  "candidates",
]);
const contextFields = new Set([
  "semanticContractVersion",
  "searchProfileRegistryVersion",
  "taxonomyVersion",
  "classifierVersion",
  "growthVersion",
  "rankingVersion",
  "algorithmVersion",
  "snapshotVersion",
  "manifestVersion",
  "analysisAt",
  "analysisDate",
]);
const lifecycleFields = new Set(["startedAt", "finishedAt"]);
const candidateFields = new Set([
  "repository",
  "matchedProfileIds",
  "repositoryFirstSeenAt",
  "metricsHistory",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasExactFields(record: Record<string, unknown>, fields: Set<string>) {
  const keys = Object.keys(record);
  return keys.length === fields.size && keys.every((key) => fields.has(key));
}

function invalidInput(): never {
  throw new GithubAiIntelligencePersistenceIntegrationError(
    "GITHUB_AI_INTEGRATION_INVALID_INPUT",
  );
}

function normalizedTimestamp(value: unknown) {
  if (typeof value !== "string") {
    return invalidInput();
  }

  const epoch = Date.parse(value);

  if (!Number.isFinite(epoch) || new Date(epoch).toISOString() !== value) {
    return invalidInput();
  }

  return value;
}

function normalizeRequest(
  request: GithubAiIntelligencePersistenceIntegrationRequest,
) {
  if (
    !isRecord(request) ||
    !hasExactFields(request, requestFields) ||
    typeof request.sourceIngestionRunId !== "string" ||
    !uuidPattern.test(request.sourceIngestionRunId) ||
    (request.sourceCoverage !== "complete" &&
      request.sourceCoverage !== "partial") ||
    !isRecord(request.analysisContext) ||
    !hasExactFields(request.analysisContext, contextFields) ||
    !isRecord(request.lifecycle) ||
    !hasExactFields(request.lifecycle, lifecycleFields) ||
    !Array.isArray(request.candidates) ||
    request.candidates.some(
      (candidate) =>
        !isRecord(candidate) ||
        !hasExactFields(candidate, candidateFields) ||
        !Array.isArray(candidate.matchedProfileIds) ||
        !Array.isArray(candidate.metricsHistory),
    )
  ) {
    return invalidInput();
  }

  const context = request.analysisContext;
  const analysisAt = normalizedTimestamp(context.analysisAt);
  const startedAt = normalizedTimestamp(request.lifecycle.startedAt);
  const finishedAt = normalizedTimestamp(request.lifecycle.finishedAt);

  if (
    context.semanticContractVersion !==
      GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION ||
    context.classifierVersion !== GITHUB_AI_CLASSIFIER_V1_VERSION ||
    context.growthVersion !==
      GITHUB_AI_INTELLIGENCE_SEMANTIC_CONTRACT_VERSION ||
    context.rankingVersion !== GITHUB_AI_RANKING_V1_VERSION ||
    context.algorithmVersion !== GITHUB_AI_RANKING_V1_VERSION ||
    context.snapshotVersion !== GITHUB_AI_RANKING_SNAPSHOT_V1_VERSION ||
    context.manifestVersion !== GITHUB_AI_PUBLICATION_MANIFEST_V1_VERSION ||
    typeof context.analysisDate !== "string" ||
    context.analysisDate !== analysisAt.slice(0, 10) ||
    Date.parse(startedAt) < Date.parse(analysisAt) ||
    Date.parse(finishedAt) < Date.parse(startedAt)
  ) {
    return invalidInput();
  }

  try {
    const searchRegistry = getGithubSearchProfileRegistry(
      context.searchProfileRegistryVersion,
    );
    const taxonomyRegistry = getGithubAiTaxonomyRegistry(
      context.taxonomyVersion,
    );

    return Object.freeze({
      ...request,
      sourceIngestionRunId: request.sourceIngestionRunId.toLowerCase(),
      analysisContext: Object.freeze({
        ...context,
        searchProfileRegistryVersion: searchRegistry.version,
        taxonomyVersion: taxonomyRegistry.version,
        analysisAt,
      }),
      lifecycle: Object.freeze({ startedAt, finishedAt }),
    });
  } catch {
    return invalidInput();
  }
}

function stageError(
  code: GithubAiIntelligencePersistenceIntegrationErrorCode,
): never {
  throw new GithubAiIntelligencePersistenceIntegrationError(code);
}

function isExpectedTerminal(
  row: GithubAiAnalysisManifestRow,
  runningManifest: GithubAiAnalysisManifestRow,
  snapshot: GithubAiRankingSnapshot,
  publicationManifest: GithubAiPublicationManifest,
  status: "published" | "shadow_complete",
) {
  return (
    row.id.length > 0 &&
    row.id === runningManifest.id &&
    row.owner_id === runningManifest.owner_id &&
    row.source_ingestion_run_id === runningManifest.source_ingestion_run_id &&
    row.lifecycle_status === status &&
    row.snapshot_id !== null &&
    row.snapshot_digest === snapshot.snapshotDigest &&
    row.input_digest === snapshot.inputDigest &&
    row.coverage_status === snapshot.coverageStatus &&
    row.publication_status === publicationManifest.publicationStatus &&
    row.finished_at !== null &&
    (status === "published"
      ? row.published_at !== null
      : row.published_at === null)
  );
}

function lastKnownGoodSummary(lastKnownGood: GithubAiLastKnownGood | null) {
  if (lastKnownGood === null) {
    return null;
  }

  return Object.freeze({
    manifestId: lastKnownGood.manifest.id,
    snapshotId: lastKnownGood.snapshot.id,
    snapshotDigest: lastKnownGood.snapshot.snapshot_digest,
  });
}

export class GithubAiIntelligencePersistenceIntegrationService {
  private readonly dependencies: IntegrationDependencies;

  constructor(
    dependencies: Partial<IntegrationDependencies> = {},
  ) {
    this.dependencies = { ...defaultDependencies, ...dependencies };
  }

  private buildCandidates(
    request: ReturnType<typeof normalizeRequest>,
  ): readonly GithubAiSnapshotCandidate[] {
    return Object.freeze(
      request.candidates.map((candidate) => {
        let classification: GithubAiClassificationResult;

        try {
          classification = this.dependencies.classifyRepository({
            taxonomyVersion: request.analysisContext.taxonomyVersion,
            repository: candidate.repository,
            matchedProfileIds:
              request.analysisContext.searchProfileRegistryVersion ===
              GITHUB_AI_SEARCH_PROFILE_REGISTRY_V3_VERSION
                ? mapV3ProfilesToClassifierV1Signals(
                    candidate.matchedProfileIds,
                  )
                : candidate.matchedProfileIds,
          });
        } catch {
          return stageError("GITHUB_AI_INTEGRATION_CLASSIFICATION_FAILED");
        }

        let growth: GithubAiRepositoryGrowthResult;

        try {
          growth = this.dependencies.calculateGrowth({
            classification,
            analysisDate: request.analysisContext.analysisDate,
            repositoryFirstSeenAt: candidate.repositoryFirstSeenAt,
            sourceCoverage: request.sourceCoverage,
            metricsHistory: candidate.metricsHistory,
          });
        } catch {
          return stageError("GITHUB_AI_INTEGRATION_GROWTH_FAILED");
        }

        return Object.freeze({
          ...candidate,
          classification,
          growth,
        });
      }),
    );
  }

  private async findOrCreateRunningManifest(
    request: ReturnType<typeof normalizeRequest>,
    mode: "publish" | "shadow",
  ) {
    const identity = {
      sourceIngestionRunId: request.sourceIngestionRunId,
      taxonomyVersion: request.analysisContext.taxonomyVersion,
    };

    try {
      const existing = await this.dependencies.findManifestByIdentity(identity);

      if (existing) {
        return existing;
      }

      return await this.dependencies.createRunningManifest({
        sourceIngestionRunId: request.sourceIngestionRunId,
        mode,
        searchProfileRegistryVersion:
          request.analysisContext.searchProfileRegistryVersion,
        taxonomyVersion: request.analysisContext.taxonomyVersion,
        analysisAt: request.analysisContext.analysisAt,
        analysisDate: request.analysisContext.analysisDate,
        startedAt: request.lifecycle.startedAt,
      });
    } catch {
      throw new GithubAiIntelligencePersistenceIntegrationError(
        "GITHUB_AI_INTEGRATION_MANIFEST_CREATION_FAILED",
      );
    }
  }

  private async safeReadback(manifestId: string) {
    try {
      return await this.dependencies.findManifestById(manifestId);
    } catch {
      return null;
    }
  }

  private async finalizeFailure(manifestId: string, finishedAt: string) {
    try {
      const failed = await this.dependencies.failManifest({
        manifestId,
        failureCode: "GITHUB_AI_INTEGRATION_FINALIZATION_FAILED",
        failureSummary: "GitHub AI intelligence finalization failed.",
        finishedAt,
      });

      return (
        failed.lifecycle_status === "failed" && failed.finished_at !== null
      );
    } catch (error) {
      if (
        error instanceof GithubAiManifestRecoveryRequiredError ||
        (isRecord(error) && error.recoveryRequired === true)
      ) {
        throw new GithubAiIntelligencePersistenceIntegrationError(
          "GITHUB_AI_INTEGRATION_MANIFEST_FINALIZATION_FAILED",
          { manifestId, recoveryRequired: true },
        );
      }

      const confirmed = await this.safeReadback(manifestId);
      return (
        confirmed?.lifecycle_status === "failed" &&
        confirmed.finished_at !== null
      );
    }
  }

  private async finalizeManifest(
    runningManifest: GithubAiAnalysisManifestRow,
    snapshot: GithubAiRankingSnapshot,
    publicationManifest: GithubAiPublicationManifest,
    finishedAt: string,
  ) {
    const manifestId = runningManifest.id;
    const expectedStatus =
      publicationManifest.publicationStatus === "eligible"
        ? "published"
        : "shadow_complete";

    try {
      if (expectedStatus === "published") {
        await this.dependencies.publish({
          manifestId,
          snapshot,
          publicationManifest,
          finishedAt,
          publishedAt: finishedAt,
        });
      } else {
        await this.dependencies.completeShadow({
          manifestId,
          snapshot,
          publicationManifest,
          finishedAt,
        });
      }
    } catch (error) {
      const confirmed = await this.safeReadback(manifestId);

      if (
        confirmed &&
        isExpectedTerminal(
          confirmed,
          runningManifest,
          snapshot,
          publicationManifest,
          expectedStatus,
        )
      ) {
        return confirmed;
      }

      if (
        error instanceof GithubAiManifestRecoveryRequiredError ||
        (isRecord(error) && error.recoveryRequired === true)
      ) {
        throw new GithubAiIntelligencePersistenceIntegrationError(
          "GITHUB_AI_INTEGRATION_MANIFEST_FINALIZATION_FAILED",
          { manifestId, recoveryRequired: true },
        );
      }

      const failed = await this.finalizeFailure(manifestId, finishedAt);

      throw new GithubAiIntelligencePersistenceIntegrationError(
        "GITHUB_AI_INTEGRATION_MANIFEST_FINALIZATION_FAILED",
        { manifestId, recoveryRequired: !failed },
      );
    }

    const authoritative = await this.safeReadback(manifestId);

    if (
      !authoritative ||
      !isExpectedTerminal(
        authoritative,
        runningManifest,
        snapshot,
        publicationManifest,
        expectedStatus,
      )
    ) {
      throw new GithubAiIntelligencePersistenceIntegrationError(
        "GITHUB_AI_INTEGRATION_AUTHORITATIVE_READBACK_FAILED",
        { manifestId, recoveryRequired: true },
      );
    }

    return authoritative;
  }

  async run(
    input: GithubAiIntelligencePersistenceIntegrationRequest,
  ): Promise<GithubAiIntelligencePersistenceIntegrationResult> {
    const request = normalizeRequest(input);
    const candidates = this.buildCandidates(request);
    let rankingResult: GithubAiRankingEngineResult;

    try {
      rankingResult = this.dependencies.rankRepositories({
        taxonomyVersion: request.analysisContext.taxonomyVersion,
        analysisAt: request.analysisContext.analysisAt,
        analysisDate: request.analysisContext.analysisDate,
        sourceCoverage: request.sourceCoverage,
        candidates,
      });
    } catch {
      return stageError("GITHUB_AI_INTEGRATION_RANKING_FAILED");
    }

    let snapshot: GithubAiRankingSnapshot;

    try {
      snapshot = this.dependencies.createSnapshot({
        searchProfileRegistryVersion:
          request.analysisContext.searchProfileRegistryVersion,
        rankingResult,
        candidates,
      });
    } catch {
      return stageError("GITHUB_AI_INTEGRATION_SNAPSHOT_VALIDATION_FAILED");
    }

    let publicationManifest: GithubAiPublicationManifest;

    try {
      publicationManifest =
        this.dependencies.createPublicationManifest(snapshot);
    } catch {
      return stageError("GITHUB_AI_INTEGRATION_MANIFEST_VALIDATION_FAILED");
    }

    const mode =
      publicationManifest.publicationStatus === "eligible"
        ? "publish"
        : "shadow";
    const runningManifest = await this.findOrCreateRunningManifest(
      request,
      mode,
    );
    const manifestId = runningManifest.id;

    if (!uuidPattern.test(manifestId)) {
      throw new GithubAiIntelligencePersistenceIntegrationError(
        "GITHUB_AI_INTEGRATION_MANIFEST_CREATION_FAILED",
      );
    }

    const authoritative = await this.finalizeManifest(
      runningManifest,
      snapshot,
      publicationManifest,
      request.lifecycle.finishedAt,
    );
    const snapshotId = authoritative.snapshot_id;

    if (snapshotId === null) {
      throw new GithubAiIntelligencePersistenceIntegrationError(
        "GITHUB_AI_INTEGRATION_AUTHORITATIVE_READBACK_FAILED",
        { manifestId, recoveryRequired: true },
      );
    }

    let lastKnownGood: GithubAiLastKnownGood | null;

    try {
      lastKnownGood = await this.dependencies.getLastKnownGood();
    } catch {
      throw new GithubAiIntelligencePersistenceIntegrationError(
        "GITHUB_AI_INTEGRATION_LAST_KNOWN_GOOD_READ_FAILED",
        { manifestId },
      );
    }

    return Object.freeze({
      sourceIngestionRunId: request.sourceIngestionRunId,
      analysisAt: request.analysisContext.analysisAt,
      analysisDate: request.analysisContext.analysisDate,
      coverageStatus: snapshot.coverageStatus,
      publicationStatus: publicationManifest.publicationStatus,
      lifecycleStatus: authoritative.lifecycle_status as
        | "published"
        | "shadow_complete",
      snapshotId,
      snapshotDigest: snapshot.snapshotDigest,
      inputDigest: snapshot.inputDigest,
      manifestId,
      lastKnownGood: lastKnownGoodSummary(lastKnownGood),
    });
  }
}

export async function integrateGithubAiIntelligencePersistence(
  request: GithubAiIntelligencePersistenceIntegrationRequest,
) {
  return new GithubAiIntelligencePersistenceIntegrationService().run(
    request,
  );
}
