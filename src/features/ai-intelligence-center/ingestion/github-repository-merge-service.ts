import "server-only";

import type { NormalizedGithubRepositorySnapshot } from "@/features/ai-intelligence-center/ingestion/github-repository-domain";
import type {
  GithubMultiProfileAcquisitionResult,
  GithubProfileAttributedRepositoryCandidate,
} from "@/features/ai-intelligence-center/ingestion/github-multi-profile-acquisition-service";
import type {
  GithubAiSearchProfileId,
  GithubAiSearchProfileRegistryVersion,
} from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry";

export type GithubRepositoryMergeErrorCode =
  | "GITHUB_REPOSITORY_MERGE_INVALID_INPUT"
  | "GITHUB_REPOSITORY_MERGE_IDENTITY_CONFLICT";

const mergeErrorMessages: Record<GithubRepositoryMergeErrorCode, string> = {
  GITHUB_REPOSITORY_MERGE_INVALID_INPUT:
    "GitHub repository merge input is invalid.",
  GITHUB_REPOSITORY_MERGE_IDENTITY_CONFLICT:
    "GitHub repository identity is inconsistent.",
};

export class GithubRepositoryMergeError extends Error {
  readonly code: GithubRepositoryMergeErrorCode;

  constructor(code: GithubRepositoryMergeErrorCode) {
    super(mergeErrorMessages[code]);
    this.name = "GithubRepositoryMergeError";
    this.code = code;
  }
}

export type GithubRepositoryProfileAttribution = Readonly<{
  profileId: GithubAiSearchProfileId;
  page: number;
  itemOrder: number;
}>;

export type MergedGithubRepository = Readonly<{
  githubRepositoryId: number;
  snapshot: NormalizedGithubRepositorySnapshot;
  selectedFrom: GithubRepositoryProfileAttribution;
  matchedProfileIds: readonly GithubAiSearchProfileId[];
  attributions: readonly GithubRepositoryProfileAttribution[];
}>;

export type GithubRepositoryMergeResult = Readonly<{
  registryVersion: GithubAiSearchProfileRegistryVersion;
  scheduledFor: string;
  coverageIncomplete: boolean;
  candidatesCount: number;
  uniqueRepositoriesCount: number;
  duplicateCandidatesCount: number;
  repositories: readonly MergedGithubRepository[];
}>;

export type GithubRepositoryMergeInput = Pick<
  GithubMultiProfileAcquisitionResult,
  | "registryVersion"
  | "scheduledFor"
  | "coverageIncomplete"
  | "profiles"
  | "candidates"
>;

type PositionedCandidate = Readonly<{
  candidate: GithubProfileAttributedRepositoryCandidate;
  profileOrder: number;
  updatedAtMilliseconds: number;
}>;

type MergeAccumulator = {
  selected: PositionedCandidate;
  githubCreatedAt: string;
  selectedIdentity: string;
  attributions: GithubRepositoryProfileAttribution[];
  matchedProfileIds: Set<GithubAiSearchProfileId>;
};

function invalidInput(): never {
  throw new GithubRepositoryMergeError("GITHUB_REPOSITORY_MERGE_INVALID_INPUT");
}

function requirePositiveInteger(value: number) {
  if (!Number.isSafeInteger(value) || value <= 0) {
    invalidInput();
  }
}

function requireTimestamp(value: string) {
  if (
    typeof value !== "string" ||
    value.trim().length === 0 ||
    !Number.isFinite(Date.parse(value))
  ) {
    invalidInput();
  }

  return Date.parse(value);
}

function canonicalRepositoryIdentity(
  snapshot: NormalizedGithubRepositorySnapshot,
) {
  const { repository } = snapshot;
  const expectedFullName = `${repository.ownerLogin}/${repository.repositoryName}`;
  let htmlUrl: URL;

  if (
    repository.ownerLogin.trim().length === 0 ||
    repository.repositoryName.trim().length === 0 ||
    repository.fullName.toLowerCase() !== expectedFullName.toLowerCase()
  ) {
    invalidInput();
  }

  try {
    htmlUrl = new URL(repository.htmlUrl);
  } catch {
    invalidInput();
  }

  const urlPath = htmlUrl.pathname.replace(/^\/+|\/+$/g, "");

  if (
    htmlUrl.protocol !== "https:" ||
    htmlUrl.hostname !== "github.com" ||
    urlPath.toLowerCase() !== expectedFullName.toLowerCase()
  ) {
    invalidInput();
  }

  return expectedFullName.toLowerCase();
}

function positionKey(
  profileOrder: number,
  candidate: GithubProfileAttributedRepositoryCandidate,
) {
  return `${profileOrder}:${candidate.page}:${candidate.itemOrder}`;
}

function comparePosition(left: PositionedCandidate, right: PositionedCandidate) {
  return (
    left.profileOrder - right.profileOrder ||
    left.candidate.page - right.candidate.page ||
    left.candidate.itemOrder - right.candidate.itemOrder
  );
}

function validateAndPositionCandidates(input: GithubRepositoryMergeInput) {
  if (
    typeof input.registryVersion !== "string" ||
    input.registryVersion.trim().length === 0 ||
    typeof input.scheduledFor !== "string" ||
    !Number.isFinite(Date.parse(input.scheduledFor)) ||
    typeof input.coverageIncomplete !== "boolean"
  ) {
    invalidInput();
  }

  const profileOrderById = new Map<GithubAiSearchProfileId, number>();

  for (const [profileOrder, profile] of input.profiles.entries()) {
    if (profileOrderById.has(profile.profileId)) {
      invalidInput();
    }

    profileOrderById.set(profile.profileId, profileOrder);
  }

  const positions = new Set<string>();

  return input.candidates
    .map((candidate): PositionedCandidate => {
      const profileOrder = profileOrderById.get(candidate.profileId);
      const repositoryId = candidate.snapshot.repository.githubRepositoryId;

      if (profileOrder === undefined) {
        invalidInput();
      }

      requirePositiveInteger(candidate.page);
      requirePositiveInteger(candidate.itemOrder);
      requirePositiveInteger(repositoryId);

      if (candidate.snapshot.metrics.githubRepositoryId !== repositoryId) {
        invalidInput();
      }

      canonicalRepositoryIdentity(candidate.snapshot);
      requireTimestamp(candidate.snapshot.repository.githubCreatedAt);

      const candidatePosition = positionKey(profileOrder, candidate);

      if (positions.has(candidatePosition)) {
        invalidInput();
      }

      positions.add(candidatePosition);

      return Object.freeze({
        candidate,
        profileOrder,
        updatedAtMilliseconds: requireTimestamp(
          candidate.snapshot.repository.githubUpdatedAt,
        ),
      });
    })
    .sort(comparePosition);
}

function attributionFrom(
  positionedCandidate: PositionedCandidate,
): GithubRepositoryProfileAttribution {
  return Object.freeze({
    profileId: positionedCandidate.candidate.profileId,
    page: positionedCandidate.candidate.page,
    itemOrder: positionedCandidate.candidate.itemOrder,
  });
}

function shouldReplaceSelection(
  current: PositionedCandidate,
  candidate: PositionedCandidate,
) {
  if (candidate.updatedAtMilliseconds !== current.updatedAtMilliseconds) {
    return candidate.updatedAtMilliseconds > current.updatedAtMilliseconds;
  }

  return comparePosition(candidate, current) < 0;
}

function assertCompatibleIdentity(
  accumulator: MergeAccumulator,
  candidate: PositionedCandidate,
) {
  const repository = candidate.candidate.snapshot.repository;
  const identity = canonicalRepositoryIdentity(candidate.candidate.snapshot);

  if (repository.githubCreatedAt !== accumulator.githubCreatedAt) {
    throw new GithubRepositoryMergeError(
      "GITHUB_REPOSITORY_MERGE_IDENTITY_CONFLICT",
    );
  }

  if (
    candidate.updatedAtMilliseconds ===
      accumulator.selected.updatedAtMilliseconds &&
    identity !== accumulator.selectedIdentity
  ) {
    throw new GithubRepositoryMergeError(
      "GITHUB_REPOSITORY_MERGE_IDENTITY_CONFLICT",
    );
  }
}

export class GithubRepositoryMergeService {
  merge(input: GithubRepositoryMergeInput): GithubRepositoryMergeResult {
    const candidates = validateAndPositionCandidates(input);
    const repositoriesById = new Map<number, MergeAccumulator>();

    for (const candidate of candidates) {
      const repository = candidate.candidate.snapshot.repository;
      const repositoryId = repository.githubRepositoryId;
      const attribution = attributionFrom(candidate);
      const existing = repositoriesById.get(repositoryId);

      if (!existing) {
        repositoriesById.set(repositoryId, {
          selected: candidate,
          githubCreatedAt: repository.githubCreatedAt,
          selectedIdentity: canonicalRepositoryIdentity(
            candidate.candidate.snapshot,
          ),
          attributions: [attribution],
          matchedProfileIds: new Set([candidate.candidate.profileId]),
        });
        continue;
      }

      assertCompatibleIdentity(existing, candidate);
      existing.attributions.push(attribution);
      existing.matchedProfileIds.add(candidate.candidate.profileId);

      if (shouldReplaceSelection(existing.selected, candidate)) {
        existing.selected = candidate;
        existing.selectedIdentity = canonicalRepositoryIdentity(
          candidate.candidate.snapshot,
        );
      }
    }

    const repositories = Array.from(repositoriesById.entries()).map(
      ([githubRepositoryId, accumulator]): MergedGithubRepository =>
        Object.freeze({
          githubRepositoryId,
          snapshot: accumulator.selected.candidate.snapshot,
          selectedFrom: attributionFrom(accumulator.selected),
          matchedProfileIds: Object.freeze(
            Array.from(accumulator.matchedProfileIds),
          ),
          attributions: Object.freeze(accumulator.attributions),
        }),
    );

    return Object.freeze({
      registryVersion: input.registryVersion,
      scheduledFor: input.scheduledFor,
      coverageIncomplete: input.coverageIncomplete,
      candidatesCount: candidates.length,
      uniqueRepositoriesCount: repositories.length,
      duplicateCandidatesCount: candidates.length - repositories.length,
      repositories: Object.freeze(repositories),
    });
  }
}
