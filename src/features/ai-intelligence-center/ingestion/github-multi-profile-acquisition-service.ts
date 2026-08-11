import "server-only";

import type { GithubRateLimitMetadata } from "@/features/ai-intelligence-center/ingestion/github-client";
import type { NormalizedGithubRepositorySnapshot } from "@/features/ai-intelligence-center/ingestion/github-repository-domain";
import {
  GithubRepositoryFetchService,
  type GithubRepositoryFetchRequest,
  type GithubRepositoryFetchResult,
} from "@/features/ai-intelligence-center/ingestion/github-repository-fetch-service";
import type {
  GithubSearchProfileAcquisitionSelection,
  ResolvedGithubSearchProfile,
} from "@/features/ai-intelligence-center/ingestion/github-search-profile-contract";
import {
  resolveGithubSearchProfileAcquisition,
  type GithubAiSearchProfileId,
  type GithubAiSearchProfileRegistryVersion,
} from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry";

export type GithubProfileAcquisitionStopReason =
  | "EMPTY_PAGE"
  | "TRUSTED_TOTAL_COUNT_REACHED"
  | "PROFILE_PAGE_LIMIT_REACHED"
  | "PROFILE_RESULT_LIMIT_REACHED";

export type GithubProfilePageResult = Readonly<{
  page: number;
  requestedPerPage: number;
  candidatesReceived: number;
  candidatesAccepted: number;
  reportedTotalCount: number;
  incompleteResults: boolean;
  rateLimit: GithubRateLimitMetadata;
}>;

export type GithubProfileAttributedRepositoryCandidate = Readonly<{
  profileId: GithubAiSearchProfileId;
  page: number;
  itemOrder: number;
  snapshot: NormalizedGithubRepositorySnapshot;
}>;

export type GithubProfileAcquisitionResult = Readonly<{
  profileId: GithubAiSearchProfileId;
  pagesRequested: number;
  candidatesCount: number;
  coverageIncomplete: boolean;
  stopReason: GithubProfileAcquisitionStopReason;
  pages: readonly GithubProfilePageResult[];
  candidates: readonly GithubProfileAttributedRepositoryCandidate[];
}>;

export type GithubMultiProfileAcquisitionResult = Readonly<{
  registryVersion: GithubAiSearchProfileRegistryVersion;
  scheduledFor: string;
  profilesAttempted: number;
  pagesRequested: number;
  candidatesCount: number;
  coverageIncomplete: boolean;
  profiles: readonly GithubProfileAcquisitionResult[];
  candidates: readonly GithubProfileAttributedRepositoryCandidate[];
}>;

export type GithubMultiProfileAcquisitionRequest = Readonly<{
  scheduledFor: string;
  registryVersion?: string;
  profileIds?: readonly string[];
}>;

type GithubRepositoryFetcher = {
  fetchRepositories(
    request: GithubRepositoryFetchRequest,
  ): Promise<GithubRepositoryFetchResult>;
};

type GithubSearchProfileResolver = (
  input: GithubMultiProfileAcquisitionRequest,
) => GithubSearchProfileAcquisitionSelection<
  GithubAiSearchProfileRegistryVersion,
  GithubAiSearchProfileId
>;

function freezePageResult(
  page: GithubProfilePageResult,
): GithubProfilePageResult {
  return Object.freeze(page);
}

function freezeCandidate(
  candidate: GithubProfileAttributedRepositoryCandidate,
): GithubProfileAttributedRepositoryCandidate {
  return Object.freeze(candidate);
}

function hasReachedTrustedTotalCount(
  result: GithubRepositoryFetchResult,
  candidatesCount: number,
  incompleteResultsObserved: boolean,
) {
  return (
    !incompleteResultsObserved &&
    !result.incompleteResults &&
    result.totalCount === candidatesCount
  );
}

async function acquireProfile(
  profile: ResolvedGithubSearchProfile<GithubAiSearchProfileId>,
  fetcher: GithubRepositoryFetcher,
): Promise<GithubProfileAcquisitionResult> {
  const pages: GithubProfilePageResult[] = [];
  const candidates: GithubProfileAttributedRepositoryCandidate[] = [];
  let incompleteResultsObserved = false;
  let stopReason: GithubProfileAcquisitionStopReason | null = null;

  for (let page = 1; page <= profile.pageLimit; page += 1) {
    const remainingResultCapacity = profile.resultLimit - candidates.length;
    const requestedPerPage = Math.min(
      profile.perPage,
      remainingResultCapacity,
    );
    const result = await fetcher.fetchRepositories({
      query: profile.query,
      sort: profile.sort,
      order: profile.order,
      perPage: requestedPerPage,
      page,
    });
    const acceptedRepositories = result.repositories.slice(
      0,
      remainingResultCapacity,
    );

    incompleteResultsObserved =
      incompleteResultsObserved || result.incompleteResults;

    for (const [itemIndex, snapshot] of acceptedRepositories.entries()) {
      candidates.push(
        freezeCandidate({
          profileId: profile.id,
          page,
          itemOrder: itemIndex + 1,
          snapshot,
        }),
      );
    }

    pages.push(
      freezePageResult({
        page,
        requestedPerPage,
        candidatesReceived: result.repositories.length,
        candidatesAccepted: acceptedRepositories.length,
        reportedTotalCount: result.totalCount,
        incompleteResults: result.incompleteResults,
        rateLimit: result.rateLimit,
      }),
    );

    if (result.repositories.length === 0) {
      stopReason = "EMPTY_PAGE";
      break;
    }

    if (
      hasReachedTrustedTotalCount(
        result,
        candidates.length,
        incompleteResultsObserved,
      )
    ) {
      stopReason = "TRUSTED_TOTAL_COUNT_REACHED";
      break;
    }

    if (candidates.length >= profile.resultLimit) {
      stopReason = "PROFILE_RESULT_LIMIT_REACHED";
      break;
    }

    if (page === profile.pageLimit) {
      stopReason = "PROFILE_PAGE_LIMIT_REACHED";
      break;
    }
  }

  if (stopReason === null) {
    stopReason = "PROFILE_PAGE_LIMIT_REACHED";
  }

  const lastPage = pages.at(-1);
  const emptyPageProvesCompletion =
    stopReason === "EMPTY_PAGE" &&
    !incompleteResultsObserved &&
    lastPage?.reportedTotalCount === candidates.length;
  const coverageIncomplete = !(
    stopReason === "TRUSTED_TOTAL_COUNT_REACHED" ||
    emptyPageProvesCompletion
  );

  return Object.freeze({
    profileId: profile.id,
    pagesRequested: pages.length,
    candidatesCount: candidates.length,
    coverageIncomplete,
    stopReason,
    pages: Object.freeze(pages),
    candidates: Object.freeze(candidates),
  });
}

export class GithubMultiProfileAcquisitionService {
  private readonly fetcher: GithubRepositoryFetcher;
  private readonly resolveProfiles: GithubSearchProfileResolver;

  constructor(
    fetcher: GithubRepositoryFetcher = new GithubRepositoryFetchService(),
    resolveProfiles: GithubSearchProfileResolver =
      resolveGithubSearchProfileAcquisition,
  ) {
    this.fetcher = fetcher;
    this.resolveProfiles = resolveProfiles;
  }

  async acquire(
    request: GithubMultiProfileAcquisitionRequest,
  ): Promise<GithubMultiProfileAcquisitionResult> {
    const selection = this.resolveProfiles(request);
    const profiles: GithubProfileAcquisitionResult[] = [];
    const candidates: GithubProfileAttributedRepositoryCandidate[] = [];

    for (const profile of selection.profiles) {
      const profileResult = await acquireProfile(profile, this.fetcher);
      profiles.push(profileResult);
      candidates.push(...profileResult.candidates);
    }

    return Object.freeze({
      registryVersion: selection.registryVersion,
      scheduledFor: selection.scheduledFor,
      profilesAttempted: selection.profiles.length,
      pagesRequested: profiles.reduce(
        (total, profile) => total + profile.pagesRequested,
        0,
      ),
      candidatesCount: candidates.length,
      coverageIncomplete: profiles.some(
        (profile) => profile.coverageIncomplete,
      ),
      profiles: Object.freeze(profiles),
      candidates: Object.freeze(candidates),
    });
  }
}
