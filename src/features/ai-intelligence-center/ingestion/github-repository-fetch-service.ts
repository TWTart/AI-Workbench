import "server-only";

import {
  GithubApiError,
  createGithubApiClient,
  type GithubApiRequestOptions,
  type GithubApiResponse,
  type GithubRateLimitMetadata,
} from "@/features/ai-intelligence-center/ingestion/github-client";
import type { NormalizedGithubRepositorySearchPage } from "@/features/ai-intelligence-center/ingestion/github-repository-domain";
import { normalizeGithubRepositorySearchResponse } from "@/features/ai-intelligence-center/ingestion/github-repository-normalizer";

export type GithubRepositorySearchSort =
  | "stars"
  | "forks"
  | "help-wanted-issues"
  | "updated";

export type GithubRepositorySearchOrder = "asc" | "desc";

export type GithubRepositoryFetchRequest = {
  query: string;
  sort?: GithubRepositorySearchSort;
  order?: GithubRepositorySearchOrder;
  perPage?: number;
  page?: number;
};

export type GithubRepositoryFetchResult = NormalizedGithubRepositorySearchPage & {
  rateLimit: GithubRateLimitMetadata;
};

export type GithubRepositoryFetchErrorCode =
  | "GITHUB_REPOSITORY_FETCH_CONFIGURATION_ERROR"
  | "GITHUB_REPOSITORY_FETCH_AUTHENTICATION_ERROR"
  | "GITHUB_REPOSITORY_FETCH_RATE_LIMITED"
  | "GITHUB_REPOSITORY_FETCH_REQUEST_ERROR"
  | "GITHUB_REPOSITORY_FETCH_INVALID_RESPONSE";

type GithubApiRequester = {
  request<T>(
    path: string,
    options?: GithubApiRequestOptions,
  ): Promise<GithubApiResponse<T>>;
};

const fetchErrorMessages: Record<GithubRepositoryFetchErrorCode, string> = {
  GITHUB_REPOSITORY_FETCH_CONFIGURATION_ERROR:
    "GitHub repository fetch configuration is invalid.",
  GITHUB_REPOSITORY_FETCH_AUTHENTICATION_ERROR:
    "GitHub repository fetch authentication failed.",
  GITHUB_REPOSITORY_FETCH_RATE_LIMITED:
    "GitHub repository fetch rate limit was reached.",
  GITHUB_REPOSITORY_FETCH_REQUEST_ERROR:
    "GitHub repository fetch request failed.",
  GITHUB_REPOSITORY_FETCH_INVALID_RESPONSE:
    "GitHub repository fetch response is invalid.",
};

const supportedSorts = new Set<GithubRepositorySearchSort>([
  "stars",
  "forks",
  "help-wanted-issues",
  "updated",
]);
const supportedOrders = new Set<GithubRepositorySearchOrder>(["asc", "desc"]);

export class GithubRepositoryFetchError extends Error {
  readonly code: GithubRepositoryFetchErrorCode;
  readonly status: number | null;
  readonly rateLimit: GithubRateLimitMetadata | null;
  readonly retryable: boolean;

  constructor(
    code: GithubRepositoryFetchErrorCode,
    options: {
      status?: number | null;
      rateLimit?: GithubRateLimitMetadata | null;
      retryable?: boolean;
    } = {},
  ) {
    super(fetchErrorMessages[code]);
    this.name = "GithubRepositoryFetchError";
    this.code = code;
    this.status = options.status ?? null;
    this.rateLimit = options.rateLimit ?? null;
    this.retryable = options.retryable ?? false;
  }
}

function requirePositiveInteger(value: number, maximum?: number) {
  if (
    !Number.isSafeInteger(value) ||
    value <= 0 ||
    (maximum !== undefined && value > maximum)
  ) {
    throw new GithubRepositoryFetchError(
      "GITHUB_REPOSITORY_FETCH_CONFIGURATION_ERROR",
    );
  }

  return value;
}

function normalizeFetchRequest(request: GithubRepositoryFetchRequest) {
  const query = request.query.trim();

  if (query.length === 0) {
    throw new GithubRepositoryFetchError(
      "GITHUB_REPOSITORY_FETCH_CONFIGURATION_ERROR",
    );
  }

  if (
    (request.sort !== undefined && !supportedSorts.has(request.sort)) ||
    (request.order !== undefined && !supportedOrders.has(request.order))
  ) {
    throw new GithubRepositoryFetchError(
      "GITHUB_REPOSITORY_FETCH_CONFIGURATION_ERROR",
    );
  }

  const perPage = requirePositiveInteger(request.perPage ?? 100, 100);
  const page = requirePositiveInteger(request.page ?? 1);

  return {
    query,
    sort: request.sort,
    order: request.order ?? "desc",
    perPage,
    page,
  };
}

function mapClientError(error: GithubApiError) {
  const commonOptions = {
    status: error.status,
    rateLimit: error.rateLimit,
    retryable: error.retryable,
  };

  if (error.code === "GITHUB_API_AUTHENTICATION_ERROR") {
    return new GithubRepositoryFetchError(
      "GITHUB_REPOSITORY_FETCH_AUTHENTICATION_ERROR",
      commonOptions,
    );
  }

  if (error.code === "GITHUB_API_RATE_LIMITED") {
    return new GithubRepositoryFetchError(
      "GITHUB_REPOSITORY_FETCH_RATE_LIMITED",
      commonOptions,
    );
  }

  if (error.code === "GITHUB_API_CONFIGURATION_ERROR") {
    return new GithubRepositoryFetchError(
      "GITHUB_REPOSITORY_FETCH_CONFIGURATION_ERROR",
      commonOptions,
    );
  }

  return new GithubRepositoryFetchError(
    "GITHUB_REPOSITORY_FETCH_REQUEST_ERROR",
    commonOptions,
  );
}

export class GithubRepositoryFetchService {
  private readonly client: GithubApiRequester;
  private readonly now: () => Date;

  constructor(
    client: GithubApiRequester = createGithubApiClient(),
    now: () => Date = () => new Date(),
  ) {
    this.client = client;
    this.now = now;
  }

  async fetchRepositories(
    request: GithubRepositoryFetchRequest,
  ): Promise<GithubRepositoryFetchResult> {
    const normalizedRequest = normalizeFetchRequest(request);
    let response: GithubApiResponse<unknown>;

    try {
      response = await this.client.request<unknown>("/search/repositories", {
        query: {
          q: normalizedRequest.query,
          sort: normalizedRequest.sort,
          order: normalizedRequest.order,
          per_page: normalizedRequest.perPage,
          page: normalizedRequest.page,
        },
      });
    } catch (error) {
      if (error instanceof GithubApiError) {
        throw mapClientError(error);
      }

      throw new GithubRepositoryFetchError(
        "GITHUB_REPOSITORY_FETCH_REQUEST_ERROR",
      );
    }

    try {
      const normalized = normalizeGithubRepositorySearchResponse(
        response.data,
        this.now(),
      );

      return {
        ...normalized,
        rateLimit: response.rateLimit,
      };
    } catch {
      throw new GithubRepositoryFetchError(
        "GITHUB_REPOSITORY_FETCH_INVALID_RESPONSE",
        {
          status: response.status,
          rateLimit: response.rateLimit,
        },
      );
    }
  }
}
