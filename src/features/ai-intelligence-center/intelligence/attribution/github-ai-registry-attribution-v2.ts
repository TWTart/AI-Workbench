import "server-only";

import { createHash } from "node:crypto";

import {
  digestGithubAiSemanticBundleV2,
  GITHUB_AI_CANONICAL_JSON_V1_VERSION,
  GITHUB_AI_SEMANTIC_BUNDLE_DIGEST_ALGORITHM,
  GITHUB_AI_SEMANTIC_BUNDLE_V2,
  GITHUB_AI_SEMANTIC_BUNDLE_V2_VERSION,
} from "@/features/ai-intelligence-center/intelligence/semantic/github-ai-semantic-bundle-v2";

export const GITHUB_AI_REGISTRY_ATTRIBUTION_V2_VERSION =
  "github-ai-registry-attribution-v2" as const;
export const GITHUB_AI_REGISTRY_ATTRIBUTION_V2_REGISTRY_VERSION =
  "github-ai-search-profiles-v3" as const;
export const GITHUB_AI_REGISTRY_ATTRIBUTION_V2_REGISTRY_DEFINITION_DIGEST =
  "7e9c806bcdeef0beab12231fab7abaa2de215083f63fc7ec3e6027ca3bb1cae6" as const;
export const GITHUB_AI_REGISTRY_ATTRIBUTION_V2_DIGEST_DOMAIN =
  "AIWB:github-registry-attribution:v2" as const;

export const GITHUB_AI_REGISTRY_ATTRIBUTION_V2_PROFILE_IDS = Object.freeze([
  "llm-primary-v3",
  "llm-topic-supplement-v3",
  "agent-primary-v3",
  "agentic-ai-supplement-v3",
  "coding-ai-primary-v3",
  "code-assistant-supplement-v3",
  "image-generation-primary-v3",
  "text-to-image-supplement-v3",
  "video-generation-primary-v3",
  "text-to-video-supplement-v3",
  "audio-ai-primary-v3",
  "text-to-speech-supplement-v3",
  "ai-infrastructure-primary-v3",
  "ml-framework-supplement-v3",
  "ai-tools-primary-v3",
  "ai-developer-tools-supplement-v3",
] as const);

export type GithubAiRegistryAttributionV2ProfileId =
  (typeof GITHUB_AI_REGISTRY_ATTRIBUTION_V2_PROFILE_IDS)[number];

export const GITHUB_AI_REGISTRY_ATTRIBUTION_V2_PROFILE_DEFINITION_DIGESTS =
  Object.freeze({
    "llm-primary-v3":
      "cebd060c25c791188859097c77840cbe3fca88bca4e82b66286e9ee6cfe8579e",
    "llm-topic-supplement-v3":
      "7fff2b38f80cd0964be5d5d906ebb3e24448dafd128659970bec0f0411edec89",
    "agent-primary-v3":
      "04a263359d468bee2676e0e1590531ba8602da87ff730d942ce32fc7f32f4e7a",
    "agentic-ai-supplement-v3":
      "dd78a905931516e641dbe7f1ceb922b6d273432989c075b40274398e0b914d9b",
    "coding-ai-primary-v3":
      "ff8db4e4f7c1e91074b546dda9922646c22136fa9ee341b9339558ee2876ede4",
    "code-assistant-supplement-v3":
      "02164138794528736a8a858ad7079eaeaa412066008a90ddebee3427ab5b196d",
    "image-generation-primary-v3":
      "076d3005050045d0ac9d4051c091d61bbe21d9e33db80e42ab00ba2cb648b87d",
    "text-to-image-supplement-v3":
      "0a57e62f2b95b7e83ae53e8defd64b5ed43bb7bdb4e79c702e79f318f7cb4dd3",
    "video-generation-primary-v3":
      "e538f75f0b53df47b3801f747a7ed5a7ba93ee4031aad83140f64f23a87a3034",
    "text-to-video-supplement-v3":
      "01b32b7a38dd03e0d00e6054566398f368a6ea1c54195ba81975ffcbcbed0005",
    "audio-ai-primary-v3":
      "f62b2a2c1c554d8a074fffd4c8a6bcbe00681691f18b68d31c2a5098ff5095e4",
    "text-to-speech-supplement-v3":
      "cb9cbad837f87aee1471bed87f8a23e63d431a81fd865e2f136471471eb0676c",
    "ai-infrastructure-primary-v3":
      "38a63a3a4c6a2fcb54ea120012bd93bc2cc690d5b4496217d61723dcb3801a5d",
    "ml-framework-supplement-v3":
      "d24de8757a7b4b4b603739ac9613b5211341cc22106790bc7ae2d84ba43be678",
    "ai-tools-primary-v3":
      "3bbbaac4570685f743aacedeb55af8a6718f3266ae94fdc3300f1c8a7582ff6f",
    "ai-developer-tools-supplement-v3":
      "ff7d189f18462d06e2f6585699d3883053dc0ec643e620f88cf701b03e62ae8a",
  } as const satisfies Readonly<
    Record<GithubAiRegistryAttributionV2ProfileId, string>
  >);

export type GithubAiRegistryAttributionV2StopReason =
  | "EMPTY_PAGE"
  | "TRUSTED_TOTAL_COUNT_REACHED"
  | "PROFILE_PAGE_LIMIT_REACHED"
  | "PROFILE_RESULT_LIMIT_REACHED";

export type GithubAiRegistryAttributionV2InputProfile = Readonly<{
  profileId: string;
  pagesRequested: number;
  candidatesCount: number;
  coverageIncomplete: boolean;
  stopReason: string;
}>;

export type GithubAiRegistryAttributionV2InputPosition = Readonly<{
  profileId: string;
  page: number;
  itemOrder: number;
}>;

export type GithubAiRegistryAttributionV2InputRepository = Readonly<{
  githubRepositoryId: number;
  selectedFrom: GithubAiRegistryAttributionV2InputPosition;
  matchedProfileIds: readonly string[];
  attributions: readonly GithubAiRegistryAttributionV2InputPosition[];
}>;

export type GithubAiRegistryAttributionV2Input = Readonly<{
  sourceArtifactDigest: string;
  analysisAt: string;
  executionContextReference: string;
  coverageStatus: "complete" | "partial";
  profiles: readonly GithubAiRegistryAttributionV2InputProfile[];
  repositories: readonly GithubAiRegistryAttributionV2InputRepository[];
}>;

export type GithubAiRegistryAttributionV2Profile = Readonly<{
  candidatesCount: number;
  coverageIncomplete: boolean;
  pagesRequested: number;
  profileDefinitionDigest: string;
  profileId: GithubAiRegistryAttributionV2ProfileId;
  profileOrder: number;
  stopReason: GithubAiRegistryAttributionV2StopReason;
}>;

export type GithubAiRegistryAttributionV2Position = Readonly<{
  itemOrder: number;
  page: number;
  profileId: GithubAiRegistryAttributionV2ProfileId;
  profileOrder: number;
}>;

export type GithubAiRegistryAttributionV2Repository = Readonly<{
  attributions: readonly GithubAiRegistryAttributionV2Position[];
  githubRepositoryId: number;
  matchedProfileIds: readonly GithubAiRegistryAttributionV2ProfileId[];
  selectedFrom: GithubAiRegistryAttributionV2Position;
}>;

export type GithubAiRegistryAttributionV2 = Readonly<{
  acquisitionAttribution: Readonly<{
    analysisAt: string;
    coverageStatus: "complete" | "partial";
    executionContextReference: string;
    profiles: readonly GithubAiRegistryAttributionV2Profile[];
  }>;
  attributionDigest: string;
  attributionVersion: typeof GITHUB_AI_REGISTRY_ATTRIBUTION_V2_VERSION;
  bundleDigest: string;
  bundleVersion: typeof GITHUB_AI_SEMANTIC_BUNDLE_V2_VERSION;
  canonicalizationVersion: typeof GITHUB_AI_CANONICAL_JSON_V1_VERSION;
  digestAlgorithm: typeof GITHUB_AI_SEMANTIC_BUNDLE_DIGEST_ALGORITHM;
  repositories: readonly GithubAiRegistryAttributionV2Repository[];
  repositoryCount: number;
  sourceRegistryProvenance: Readonly<{
    registryDefinitionDigest: typeof GITHUB_AI_REGISTRY_ATTRIBUTION_V2_REGISTRY_DEFINITION_DIGEST;
    registryVersion: typeof GITHUB_AI_REGISTRY_ATTRIBUTION_V2_REGISTRY_VERSION;
    sourceAdapterVersion: "github-ai-source-adapter-v1";
    sourceArtifactDigest: string;
    sourceArtifactVersion: "github-ai-source-artifact-v1";
    sourceIdentifier: "github-api";
  }>;
}>;

export type GithubAiRegistryAttributionV2ErrorCode =
  | "GITHUB_AI_REGISTRY_ATTRIBUTION_V2_INVALID_INPUT"
  | "GITHUB_AI_REGISTRY_ATTRIBUTION_V2_DIGEST_MISMATCH";

const errorMessages: Record<GithubAiRegistryAttributionV2ErrorCode, string> = {
  GITHUB_AI_REGISTRY_ATTRIBUTION_V2_INVALID_INPUT:
    "GitHub AI Registry Attribution v2 input is invalid or unsupported.",
  GITHUB_AI_REGISTRY_ATTRIBUTION_V2_DIGEST_MISMATCH:
    "GitHub AI Registry Attribution v2 digest is invalid.",
};

export class GithubAiRegistryAttributionV2Error extends Error {
  readonly code: GithubAiRegistryAttributionV2ErrorCode;

  constructor(code: GithubAiRegistryAttributionV2ErrorCode) {
    super(errorMessages[code]);
    this.name = "GithubAiRegistryAttributionV2Error";
    this.code = code;
  }

  toJSON() {
    return Object.freeze({
      code: this.code,
      message: this.message,
      name: this.name,
    });
  }
}

const inputFields = Object.freeze([
  "analysisAt",
  "coverageStatus",
  "executionContextReference",
  "profiles",
  "repositories",
  "sourceArtifactDigest",
]);
const inputProfileFields = Object.freeze([
  "candidatesCount",
  "coverageIncomplete",
  "pagesRequested",
  "profileId",
  "stopReason",
]);
const inputRepositoryFields = Object.freeze([
  "attributions",
  "githubRepositoryId",
  "matchedProfileIds",
  "selectedFrom",
]);
const inputPositionFields = Object.freeze([
  "itemOrder",
  "page",
  "profileId",
]);
const outputFields = Object.freeze([
  "acquisitionAttribution",
  "attributionDigest",
  "attributionVersion",
  "bundleDigest",
  "bundleVersion",
  "canonicalizationVersion",
  "digestAlgorithm",
  "repositories",
  "repositoryCount",
  "sourceRegistryProvenance",
]);
const acquisitionFields = Object.freeze([
  "analysisAt",
  "coverageStatus",
  "executionContextReference",
  "profiles",
]);
const outputProfileFields = Object.freeze([
  "candidatesCount",
  "coverageIncomplete",
  "pagesRequested",
  "profileDefinitionDigest",
  "profileId",
  "profileOrder",
  "stopReason",
]);
const outputPositionFields = Object.freeze([
  "itemOrder",
  "page",
  "profileId",
  "profileOrder",
]);
const sourceProvenanceFields = Object.freeze([
  "registryDefinitionDigest",
  "registryVersion",
  "sourceAdapterVersion",
  "sourceArtifactDigest",
  "sourceArtifactVersion",
  "sourceIdentifier",
]);
const digestPattern = /^[a-f0-9]{64}$/;
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const maximumRepositories = 100_000;
const maximumPage = 10;
const maximumItemOrder = 100;
const maximumAttributionsPerRepository =
  GITHUB_AI_REGISTRY_ATTRIBUTION_V2_PROFILE_IDS.length *
  maximumPage *
  maximumItemOrder;
const stopReasons = new Set<GithubAiRegistryAttributionV2StopReason>([
  "EMPTY_PAGE",
  "TRUSTED_TOTAL_COUNT_REACHED",
  "PROFILE_PAGE_LIMIT_REACHED",
  "PROFILE_RESULT_LIMIT_REACHED",
]);
const profileOrderById = new Map<
  GithubAiRegistryAttributionV2ProfileId,
  number
>(
  GITHUB_AI_REGISTRY_ATTRIBUTION_V2_PROFILE_IDS.map((profileId, index) => [
    profileId,
    index,
  ]),
);

function invalidInput(): never {
  throw new GithubAiRegistryAttributionV2Error(
    "GITHUB_AI_REGISTRY_ATTRIBUTION_V2_INVALID_INPUT",
  );
}

function digestMismatch(): never {
  throw new GithubAiRegistryAttributionV2Error(
    "GITHUB_AI_REGISTRY_ATTRIBUTION_V2_DIGEST_MISMATCH",
  );
}

function requireExactRecord(
  value: unknown,
  expectedFields: readonly string[],
): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return invalidInput();
  }

  const prototype = Object.getPrototypeOf(value);

  if (
    (prototype !== Object.prototype && prototype !== null) ||
    Object.getOwnPropertySymbols(value).length !== 0
  ) {
    return invalidInput();
  }

  const ownPropertyNames = Object.getOwnPropertyNames(value);
  const enumerableKeys = Object.keys(value).sort();

  if (
    ownPropertyNames.length !== enumerableKeys.length ||
    enumerableKeys.length !== expectedFields.length ||
    !enumerableKeys.every((key, index) => key === expectedFields[index]) ||
    enumerableKeys.some((key) => {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);

      return descriptor?.enumerable !== true || !("value" in descriptor);
    })
  ) {
    return invalidInput();
  }

  return value as Record<string, unknown>;
}

function requireNonNegativeInteger(value: unknown) {
  if (!Number.isSafeInteger(value) || (value as number) < 0) {
    return invalidInput();
  }

  return value as number;
}

function requirePositiveInteger(value: unknown, maximum?: number) {
  const result = requireNonNegativeInteger(value);

  if (result === 0 || (maximum !== undefined && result > maximum)) {
    return invalidInput();
  }

  return result;
}

function requireNormalizedTimestamp(value: unknown) {
  if (typeof value !== "string") {
    return invalidInput();
  }

  const epoch = Date.parse(value);

  if (!Number.isFinite(epoch) || new Date(epoch).toISOString() !== value) {
    return invalidInput();
  }

  return value;
}

function requireDigest(value: unknown) {
  if (typeof value !== "string" || !digestPattern.test(value)) {
    return invalidInput();
  }

  return value;
}

function requireProfileId(
  value: unknown,
): GithubAiRegistryAttributionV2ProfileId {
  if (typeof value !== "string" || !profileOrderById.has(value as never)) {
    return invalidInput();
  }

  return value as GithubAiRegistryAttributionV2ProfileId;
}

function profileOrder(profileId: GithubAiRegistryAttributionV2ProfileId) {
  const order = profileOrderById.get(profileId);

  if (order === undefined) {
    return invalidInput();
  }

  return order;
}

function normalizePosition(
  value: unknown,
): GithubAiRegistryAttributionV2Position {
  const record = requireExactRecord(value, inputPositionFields);
  const profileId = requireProfileId(record.profileId);

  return Object.freeze({
    itemOrder: requirePositiveInteger(record.itemOrder, maximumItemOrder),
    page: requirePositiveInteger(record.page, maximumPage),
    profileId,
    profileOrder: profileOrder(profileId),
  });
}

function positionKey(position: GithubAiRegistryAttributionV2Position) {
  return `${position.profileOrder}:${position.page}:${position.itemOrder}`;
}

function comparePositions(
  left: GithubAiRegistryAttributionV2Position,
  right: GithubAiRegistryAttributionV2Position,
) {
  return (
    left.profileOrder - right.profileOrder ||
    left.page - right.page ||
    left.itemOrder - right.itemOrder
  );
}

function normalizeProfiles(value: unknown) {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.length > GITHUB_AI_REGISTRY_ATTRIBUTION_V2_PROFILE_IDS.length
  ) {
    return invalidInput();
  }

  const profileIds = new Set<GithubAiRegistryAttributionV2ProfileId>();
  const profiles = value.map((item): GithubAiRegistryAttributionV2Profile => {
    const profile = requireExactRecord(item, inputProfileFields);
    const profileId = requireProfileId(profile.profileId);
    const stopReason = profile.stopReason;

    if (
      profileIds.has(profileId) ||
      typeof profile.coverageIncomplete !== "boolean" ||
      typeof stopReason !== "string" ||
      !stopReasons.has(stopReason as GithubAiRegistryAttributionV2StopReason)
    ) {
      return invalidInput();
    }

    profileIds.add(profileId);

    return Object.freeze({
      candidatesCount: requireNonNegativeInteger(profile.candidatesCount),
      coverageIncomplete: profile.coverageIncomplete,
      pagesRequested: requireNonNegativeInteger(profile.pagesRequested),
      profileDefinitionDigest:
        GITHUB_AI_REGISTRY_ATTRIBUTION_V2_PROFILE_DEFINITION_DIGESTS[
          profileId
        ],
      profileId,
      profileOrder: profileOrder(profileId),
      stopReason: stopReason as GithubAiRegistryAttributionV2StopReason,
    });
  });

  return Object.freeze(profiles.sort((left, right) => left.profileOrder - right.profileOrder));
}

function normalizeMatchedProfileIds(
  value: unknown,
  executedProfileIds: ReadonlySet<GithubAiRegistryAttributionV2ProfileId>,
) {
  if (!Array.isArray(value) || value.length === 0) {
    return invalidInput();
  }

  const result = value.map(requireProfileId);

  if (
    new Set(result).size !== result.length ||
    result.some((profileId) => !executedProfileIds.has(profileId))
  ) {
    return invalidInput();
  }

  return Object.freeze(
    result.sort((left, right) => profileOrder(left) - profileOrder(right)),
  );
}

function normalizeRepository(
  value: unknown,
  executedProfileIds: ReadonlySet<GithubAiRegistryAttributionV2ProfileId>,
): GithubAiRegistryAttributionV2Repository {
  const repository = requireExactRecord(value, inputRepositoryFields);
  const githubRepositoryId = requirePositiveInteger(
    repository.githubRepositoryId,
  );
  const matchedProfileIds = normalizeMatchedProfileIds(
    repository.matchedProfileIds,
    executedProfileIds,
  );
  const selectedFrom = normalizePosition(repository.selectedFrom);

  if (
    !Array.isArray(repository.attributions) ||
    repository.attributions.length === 0 ||
    repository.attributions.length > maximumAttributionsPerRepository
  ) {
    return invalidInput();
  }

  const attributionKeys = new Set<string>();
  const attributions = repository.attributions
    .map(normalizePosition)
    .sort(comparePositions);

  for (const attribution of attributions) {
    const key = positionKey(attribution);

    if (
      attributionKeys.has(key) ||
      !executedProfileIds.has(attribution.profileId)
    ) {
      return invalidInput();
    }

    attributionKeys.add(key);
  }

  const attributedProfileIds = new Set(
    attributions.map(({ profileId }) => profileId),
  );

  if (
    matchedProfileIds.length !== attributedProfileIds.size ||
    matchedProfileIds.some(
      (profileId) => !attributedProfileIds.has(profileId),
    ) ||
    !attributionKeys.has(positionKey(selectedFrom))
  ) {
    return invalidInput();
  }

  return Object.freeze({
    attributions: Object.freeze(attributions),
    githubRepositoryId,
    matchedProfileIds,
    selectedFrom,
  });
}

function normalizeInput(input: unknown) {
  const record = requireExactRecord(input, inputFields);
  const profiles = normalizeProfiles(record.profiles);
  const executedProfileIds = new Set(
    profiles.map(({ profileId }) => profileId),
  );

  if (
    record.coverageStatus !== "complete" &&
    record.coverageStatus !== "partial"
  ) {
    return invalidInput();
  }

  if (
    record.coverageStatus === "complete" &&
    profiles.some(({ coverageIncomplete }) => coverageIncomplete)
  ) {
    return invalidInput();
  }

  if (
    !Array.isArray(record.repositories) ||
    record.repositories.length > maximumRepositories
  ) {
    return invalidInput();
  }

  const repositoryIds = new Set<number>();
  const repositories = record.repositories
    .map((repository) => normalizeRepository(repository, executedProfileIds))
    .sort(
      (left, right) => left.githubRepositoryId - right.githubRepositoryId,
    );

  for (const repository of repositories) {
    if (repositoryIds.has(repository.githubRepositoryId)) {
      return invalidInput();
    }

    repositoryIds.add(repository.githubRepositoryId);
  }

  if (
    typeof record.executionContextReference !== "string" ||
    !uuidPattern.test(record.executionContextReference)
  ) {
    return invalidInput();
  }

  return Object.freeze({
    acquisitionAttribution: Object.freeze({
      analysisAt: requireNormalizedTimestamp(record.analysisAt),
      coverageStatus: record.coverageStatus,
      executionContextReference: record.executionContextReference.toLowerCase(),
      profiles,
    }),
    repositories: Object.freeze(repositories),
    sourceArtifactDigest: requireDigest(record.sourceArtifactDigest),
  });
}

function canonicalPosition(position: GithubAiRegistryAttributionV2Position) {
  return {
    itemOrder: position.itemOrder,
    page: position.page,
    profileId: position.profileId,
    profileOrder: position.profileOrder,
  };
}

function canonicalProfile(profile: GithubAiRegistryAttributionV2Profile) {
  return {
    candidatesCount: profile.candidatesCount,
    coverageIncomplete: profile.coverageIncomplete,
    pagesRequested: profile.pagesRequested,
    profileDefinitionDigest: profile.profileDefinitionDigest,
    profileId: profile.profileId,
    profileOrder: profile.profileOrder,
    stopReason: profile.stopReason,
  };
}

function canonicalRepository(
  repository: GithubAiRegistryAttributionV2Repository,
) {
  return {
    attributions: repository.attributions.map(canonicalPosition),
    githubRepositoryId: repository.githubRepositoryId,
    matchedProfileIds: [...repository.matchedProfileIds],
    selectedFrom: canonicalPosition(repository.selectedFrom),
  };
}

function canonicalPayload(value: Omit<GithubAiRegistryAttributionV2, "attributionDigest">) {
  return {
    acquisitionAttribution: {
      analysisAt: value.acquisitionAttribution.analysisAt,
      coverageStatus: value.acquisitionAttribution.coverageStatus,
      executionContextReference:
        value.acquisitionAttribution.executionContextReference,
      profiles: value.acquisitionAttribution.profiles.map(canonicalProfile),
    },
    attributionVersion: value.attributionVersion,
    bundleDigest: value.bundleDigest,
    bundleVersion: value.bundleVersion,
    canonicalizationVersion: value.canonicalizationVersion,
    digestAlgorithm: value.digestAlgorithm,
    repositories: value.repositories.map(canonicalRepository),
    repositoryCount: value.repositoryCount,
    sourceRegistryProvenance: {
      registryDefinitionDigest:
        value.sourceRegistryProvenance.registryDefinitionDigest,
      registryVersion: value.sourceRegistryProvenance.registryVersion,
      sourceAdapterVersion:
        value.sourceRegistryProvenance.sourceAdapterVersion,
      sourceArtifactDigest:
        value.sourceRegistryProvenance.sourceArtifactDigest,
      sourceArtifactVersion:
        value.sourceRegistryProvenance.sourceArtifactVersion,
      sourceIdentifier: value.sourceRegistryProvenance.sourceIdentifier,
    },
  };
}

function digestPayload(
  value: Omit<GithubAiRegistryAttributionV2, "attributionDigest">,
) {
  return createHash(GITHUB_AI_SEMANTIC_BUNDLE_DIGEST_ALGORITHM)
    .update(
      `${GITHUB_AI_REGISTRY_ATTRIBUTION_V2_DIGEST_DOMAIN}\n${JSON.stringify(
        canonicalPayload(value),
      )}`,
      "utf8",
    )
    .digest("hex");
}

export function createGithubAiRegistryAttributionV2(
  input: GithubAiRegistryAttributionV2Input,
): GithubAiRegistryAttributionV2 {
  try {
    const normalized = normalizeInput(input);
    const withoutDigest = Object.freeze({
      acquisitionAttribution: normalized.acquisitionAttribution,
      attributionVersion: GITHUB_AI_REGISTRY_ATTRIBUTION_V2_VERSION,
      bundleDigest: digestGithubAiSemanticBundleV2(
        GITHUB_AI_SEMANTIC_BUNDLE_V2,
      ),
      bundleVersion: GITHUB_AI_SEMANTIC_BUNDLE_V2_VERSION,
      canonicalizationVersion: GITHUB_AI_CANONICAL_JSON_V1_VERSION,
      digestAlgorithm: GITHUB_AI_SEMANTIC_BUNDLE_DIGEST_ALGORITHM,
      repositories: normalized.repositories,
      repositoryCount: normalized.repositories.length,
      sourceRegistryProvenance: Object.freeze({
        registryDefinitionDigest:
          GITHUB_AI_REGISTRY_ATTRIBUTION_V2_REGISTRY_DEFINITION_DIGEST,
        registryVersion:
          GITHUB_AI_REGISTRY_ATTRIBUTION_V2_REGISTRY_VERSION,
        sourceAdapterVersion: "github-ai-source-adapter-v1" as const,
        sourceArtifactDigest: normalized.sourceArtifactDigest,
        sourceArtifactVersion: "github-ai-source-artifact-v1" as const,
        sourceIdentifier: "github-api" as const,
      }),
    } as const satisfies Omit<
      GithubAiRegistryAttributionV2,
      "attributionDigest"
    >);

    return Object.freeze({
      ...withoutDigest,
      attributionDigest: digestPayload(withoutDigest),
    });
  } catch (error) {
    if (error instanceof GithubAiRegistryAttributionV2Error) {
      throw error;
    }

    throw new GithubAiRegistryAttributionV2Error(
      "GITHUB_AI_REGISTRY_ATTRIBUTION_V2_INVALID_INPUT",
    );
  }
}

function inputPositionFromOutput(
  value: unknown,
): GithubAiRegistryAttributionV2InputPosition {
  const position = requireExactRecord(value, outputPositionFields);
  const profileId = requireProfileId(position.profileId);

  if (position.profileOrder !== profileOrder(profileId)) {
    return invalidInput();
  }

  return {
    itemOrder: requirePositiveInteger(position.itemOrder, maximumItemOrder),
    page: requirePositiveInteger(position.page, maximumPage),
    profileId,
  };
}

function inputProfileFromOutput(
  value: unknown,
): GithubAiRegistryAttributionV2InputProfile {
  const profile = requireExactRecord(value, outputProfileFields);
  const profileId = requireProfileId(profile.profileId);
  const stopReason = profile.stopReason;

  if (
    profile.profileOrder !== profileOrder(profileId) ||
    profile.profileDefinitionDigest !==
      GITHUB_AI_REGISTRY_ATTRIBUTION_V2_PROFILE_DEFINITION_DIGESTS[profileId] ||
    typeof profile.coverageIncomplete !== "boolean" ||
    typeof stopReason !== "string" ||
    !stopReasons.has(stopReason as GithubAiRegistryAttributionV2StopReason)
  ) {
    return invalidInput();
  }

  return {
    candidatesCount: requireNonNegativeInteger(profile.candidatesCount),
    coverageIncomplete: profile.coverageIncomplete,
    pagesRequested: requireNonNegativeInteger(profile.pagesRequested),
    profileId,
    stopReason,
  };
}

function inputRepositoryFromOutput(
  value: unknown,
): GithubAiRegistryAttributionV2InputRepository {
  const repository = requireExactRecord(value, inputRepositoryFields);

  if (
    !Array.isArray(repository.matchedProfileIds) ||
    !Array.isArray(repository.attributions)
  ) {
    return invalidInput();
  }

  return {
    attributions: repository.attributions.map(inputPositionFromOutput),
    githubRepositoryId: requirePositiveInteger(repository.githubRepositoryId),
    matchedProfileIds: repository.matchedProfileIds.map((profileId) =>
      requireProfileId(profileId),
    ),
    selectedFrom: inputPositionFromOutput(repository.selectedFrom),
  };
}

export function validateGithubAiRegistryAttributionV2(
  value: unknown,
): GithubAiRegistryAttributionV2 {
  try {
    const output = requireExactRecord(value, outputFields);

    if (
      output.attributionVersion !== GITHUB_AI_REGISTRY_ATTRIBUTION_V2_VERSION ||
      output.bundleVersion !== GITHUB_AI_SEMANTIC_BUNDLE_V2_VERSION ||
      output.bundleDigest !==
        digestGithubAiSemanticBundleV2(GITHUB_AI_SEMANTIC_BUNDLE_V2) ||
      output.canonicalizationVersion !== GITHUB_AI_CANONICAL_JSON_V1_VERSION ||
      output.digestAlgorithm !== GITHUB_AI_SEMANTIC_BUNDLE_DIGEST_ALGORITHM ||
      typeof output.attributionDigest !== "string" ||
      !digestPattern.test(output.attributionDigest)
    ) {
      return invalidInput();
    }

    const acquisition = requireExactRecord(
      output.acquisitionAttribution,
      acquisitionFields,
    );
    const provenance = requireExactRecord(
      output.sourceRegistryProvenance,
      sourceProvenanceFields,
    );

    if (
      provenance.registryDefinitionDigest !==
        GITHUB_AI_REGISTRY_ATTRIBUTION_V2_REGISTRY_DEFINITION_DIGEST ||
      provenance.registryVersion !==
        GITHUB_AI_REGISTRY_ATTRIBUTION_V2_REGISTRY_VERSION ||
      provenance.sourceAdapterVersion !== "github-ai-source-adapter-v1" ||
      provenance.sourceArtifactVersion !== "github-ai-source-artifact-v1" ||
      provenance.sourceIdentifier !== "github-api" ||
      !Array.isArray(acquisition.profiles) ||
      !Array.isArray(output.repositories)
    ) {
      return invalidInput();
    }

    const rebuilt = createGithubAiRegistryAttributionV2({
      analysisAt: acquisition.analysisAt as string,
      coverageStatus: acquisition.coverageStatus as "complete" | "partial",
      executionContextReference:
        acquisition.executionContextReference as string,
      profiles: acquisition.profiles.map(inputProfileFromOutput),
      repositories: output.repositories.map(inputRepositoryFromOutput),
      sourceArtifactDigest: provenance.sourceArtifactDigest as string,
    });

    if (
      output.repositoryCount !== rebuilt.repositoryCount ||
      output.attributionDigest !== rebuilt.attributionDigest
    ) {
      return digestMismatch();
    }

    return rebuilt;
  } catch (error) {
    if (error instanceof GithubAiRegistryAttributionV2Error) {
      throw error;
    }

    throw new GithubAiRegistryAttributionV2Error(
      "GITHUB_AI_REGISTRY_ATTRIBUTION_V2_INVALID_INPUT",
    );
  }
}

export function canonicalizeGithubAiRegistryAttributionV2Payload(
  value: unknown,
) {
  const validated = validateGithubAiRegistryAttributionV2(value);
  const { attributionDigest: ignoredDigest, ...withoutDigest } = validated;
  void ignoredDigest;

  return JSON.stringify(canonicalPayload(withoutDigest));
}

export function serializeGithubAiRegistryAttributionV2(value: unknown) {
  const validated = validateGithubAiRegistryAttributionV2(value);
  const { attributionDigest, ...withoutDigest } = validated;
  const payload = canonicalPayload(withoutDigest);

  return JSON.stringify({
    acquisitionAttribution: payload.acquisitionAttribution,
    attributionDigest,
    attributionVersion: payload.attributionVersion,
    bundleDigest: payload.bundleDigest,
    bundleVersion: payload.bundleVersion,
    canonicalizationVersion: payload.canonicalizationVersion,
    digestAlgorithm: payload.digestAlgorithm,
    repositories: payload.repositories,
    repositoryCount: payload.repositoryCount,
    sourceRegistryProvenance: payload.sourceRegistryProvenance,
  });
}

export function digestGithubAiRegistryAttributionV2(value: unknown) {
  return validateGithubAiRegistryAttributionV2(value).attributionDigest;
}
