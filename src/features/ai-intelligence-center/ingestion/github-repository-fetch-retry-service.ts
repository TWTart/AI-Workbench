import "server-only";

import {
  GithubRepositoryFetchService,
  type GithubRepositoryFetchRequest,
  type GithubRepositoryFetchResult,
} from "@/features/ai-intelligence-center/ingestion/github-repository-fetch-service";
import {
  GithubRunRequestController,
  type GithubRunRequestStatistics,
} from "@/features/ai-intelligence-center/ingestion/github-run-request-controller";

type GithubRepositoryFetcher = {
  fetchRepositories(
    request: GithubRepositoryFetchRequest,
  ): Promise<GithubRepositoryFetchResult>;
};

/** Create one wrapper per ingestion run so every page shares one controller. */
export class GithubRepositoryFetchRetryService {
  private readonly fetcher: GithubRepositoryFetcher;
  private readonly controller: GithubRunRequestController;

  constructor(
    fetcher: GithubRepositoryFetcher = new GithubRepositoryFetchService(),
    controller: GithubRunRequestController = new GithubRunRequestController(),
  ) {
    this.fetcher = fetcher;
    this.controller = controller;
  }

  getStatistics(): GithubRunRequestStatistics {
    return this.controller.getStatistics();
  }

  fetchRepositories(
    request: GithubRepositoryFetchRequest,
  ): Promise<GithubRepositoryFetchResult> {
    return this.controller.execute(() =>
      this.fetcher.fetchRepositories(request),
    );
  }
}
