import "server-only";

import { GithubBoundedWorkerPool } from "@/features/ai-intelligence-center/ingestion/github-bounded-worker-pool";
import {
  GithubMultiProfileAcquisitionService,
  type GithubMultiProfileAcquisitionRequest,
  type GithubMultiProfileAcquisitionResult,
} from "@/features/ai-intelligence-center/ingestion/github-multi-profile-acquisition-service";
import {
  type GithubRepositoryFetchRequest,
  type GithubRepositoryFetchResult,
} from "@/features/ai-intelligence-center/ingestion/github-repository-fetch-service";
import { GithubRepositoryFetchRetryService } from "@/features/ai-intelligence-center/ingestion/github-repository-fetch-retry-service";
import type { GithubSearchProfileAcquisitionSelection } from "@/features/ai-intelligence-center/ingestion/github-search-profile-contract";
import {
  resolveGithubSearchProfileAcquisition,
  type GithubAiSearchProfileId,
  type GithubAiSearchProfileRegistryVersion,
} from "@/features/ai-intelligence-center/ingestion/github-search-profile-registry";
import {
  GithubRunRequestController,
  type GithubRunRequestStatistics,
} from "@/features/ai-intelligence-center/ingestion/github-run-request-controller";

export type GithubBoundedProfileAcquisitionOptions = Readonly<{
  concurrency?: number;
}>;

type GithubRepositoryFetcher = {
  fetchRepositories(
    request: GithubRepositoryFetchRequest,
  ): Promise<GithubRepositoryFetchResult>;
};

type GithubProfileAcquirer = {
  acquire(
    request: GithubMultiProfileAcquisitionRequest,
  ): Promise<GithubMultiProfileAcquisitionResult>;
};

type GithubProfileResolver = (
  request: GithubMultiProfileAcquisitionRequest,
) => GithubSearchProfileAcquisitionSelection<
  GithubAiSearchProfileRegistryVersion,
  GithubAiSearchProfileId
>;

type GithubBoundedProfileAcquisitionDependencies = Readonly<{
  fetcher?: GithubRepositoryFetcher;
  controller?: GithubRunRequestController;
  profileAcquirer?: GithubProfileAcquirer;
  resolveProfiles?: GithubProfileResolver;
}>;

export class GithubBoundedProfileAcquisitionResultError extends Error {
  readonly code = "GITHUB_BOUNDED_PROFILE_ACQUISITION_INVALID_RESULT" as const;

  constructor() {
    super("GitHub bounded profile acquisition result is invalid.");
    this.name = "GithubBoundedProfileAcquisitionResultError";
  }
}

function validateProfileResult(
  result: GithubMultiProfileAcquisitionResult,
  selection: GithubSearchProfileAcquisitionSelection<
    GithubAiSearchProfileRegistryVersion,
    GithubAiSearchProfileId
  >,
  expectedProfileId: GithubAiSearchProfileId,
) {
  if (
    result.registryVersion !== selection.registryVersion ||
    result.scheduledFor !== selection.scheduledFor ||
    result.profilesAttempted !== 1 ||
    result.profiles.length !== 1 ||
    result.profiles[0].profileId !== expectedProfileId ||
    result.candidates.some(
      (candidate) => candidate.profileId !== expectedProfileId,
    )
  ) {
    throw new GithubBoundedProfileAcquisitionResultError();
  }

  return result;
}

export class GithubBoundedProfileAcquisitionService {
  private readonly pool: GithubBoundedWorkerPool;
  private readonly controller: GithubRunRequestController;
  private readonly profileAcquirer: GithubProfileAcquirer;
  private readonly resolveProfiles: GithubProfileResolver;

  constructor(
    options: GithubBoundedProfileAcquisitionOptions = {},
    dependencies: GithubBoundedProfileAcquisitionDependencies = {},
  ) {
    this.pool = new GithubBoundedWorkerPool(options.concurrency);
    this.controller =
      dependencies.controller ?? new GithubRunRequestController();
    this.profileAcquirer =
      dependencies.profileAcquirer ??
      new GithubMultiProfileAcquisitionService(
        new GithubRepositoryFetchRetryService(
          dependencies.fetcher,
          this.controller,
        ),
      );
    this.resolveProfiles =
      dependencies.resolveProfiles ?? resolveGithubSearchProfileAcquisition;
  }

  get concurrency() {
    return this.pool.concurrency;
  }

  getRequestStatistics(): GithubRunRequestStatistics {
    return this.controller.getStatistics();
  }

  async acquire(
    request: GithubMultiProfileAcquisitionRequest,
  ): Promise<GithubMultiProfileAcquisitionResult> {
    const selection = this.resolveProfiles(request);
    const profileResults = await this.pool.map(
      selection.profiles,
      async (profile) => {
        const result = await this.profileAcquirer.acquire({
          scheduledFor: selection.scheduledFor,
          registryVersion: selection.registryVersion,
          profileIds: [profile.id],
        });

        return validateProfileResult(result, selection, profile.id);
      },
    );
    const profiles = profileResults.flatMap((result) => result.profiles);
    const candidates = profileResults.flatMap(
      (result) => result.candidates,
    );

    return Object.freeze({
      registryVersion: selection.registryVersion,
      scheduledFor: selection.scheduledFor,
      profilesAttempted: selection.profiles.length,
      pagesRequested: profileResults.reduce(
        (total, result) => total + result.pagesRequested,
        0,
      ),
      candidatesCount: candidates.length,
      coverageIncomplete: profileResults.some(
        (result) => result.coverageIncomplete,
      ),
      profiles: Object.freeze(profiles),
      candidates: Object.freeze(candidates),
    });
  }
}
