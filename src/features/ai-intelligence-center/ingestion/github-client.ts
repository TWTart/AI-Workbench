import "server-only";

export const GITHUB_API_VERSION = "2026-03-10";

const githubApiBaseUrl = "https://api.github.com";
const githubAcceptHeader = "application/vnd.github+json";
const githubUserAgent = "ai-workbench-ai-intelligence";
const defaultTimeoutMs = 15_000;
const maxErrorBodyLength = 8_192;

export type GithubRateLimitMetadata = {
  limit: number | null;
  remaining: number | null;
  used: number | null;
  resetAt: string | null;
  resource: string | null;
  retryAfterSeconds: number | null;
};

export type GithubApiErrorCode =
  | "GITHUB_API_CONFIGURATION_ERROR"
  | "GITHUB_API_AUTHENTICATION_ERROR"
  | "GITHUB_API_FORBIDDEN"
  | "GITHUB_API_RATE_LIMITED"
  | "GITHUB_API_NOT_FOUND"
  | "GITHUB_API_VALIDATION_ERROR"
  | "GITHUB_API_SERVER_ERROR"
  | "GITHUB_API_TIMEOUT"
  | "GITHUB_API_NETWORK_ERROR"
  | "GITHUB_API_RESPONSE_ERROR"
  | "GITHUB_API_INVALID_RESPONSE";

export type GithubApiResponse<T> = {
  data: T;
  status: number;
  rateLimit: GithubRateLimitMetadata;
};

type GithubTokenProvider = () => string;

type GithubApiClientOptions = {
  tokenProvider: GithubTokenProvider;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

type GithubApiClientFactoryOptions = Omit<
  GithubApiClientOptions,
  "tokenProvider"
>;

type GithubQueryValue = string | number | boolean | null | undefined;

export type GithubApiRequestOptions = {
  query?: Readonly<Record<string, GithubQueryValue>>;
};

const errorMessages: Record<GithubApiErrorCode, string> = {
  GITHUB_API_CONFIGURATION_ERROR: "GitHub API client configuration is invalid.",
  GITHUB_API_AUTHENTICATION_ERROR: "GitHub API authentication failed.",
  GITHUB_API_FORBIDDEN: "GitHub API request is forbidden.",
  GITHUB_API_RATE_LIMITED: "GitHub API rate limit was reached.",
  GITHUB_API_NOT_FOUND: "GitHub API resource was not found.",
  GITHUB_API_VALIDATION_ERROR: "GitHub API rejected the request.",
  GITHUB_API_SERVER_ERROR: "GitHub API is temporarily unavailable.",
  GITHUB_API_TIMEOUT: "GitHub API request timed out.",
  GITHUB_API_NETWORK_ERROR: "GitHub API request failed.",
  GITHUB_API_RESPONSE_ERROR: "GitHub API returned an unexpected response.",
  GITHUB_API_INVALID_RESPONSE: "GitHub API returned an invalid response.",
};

export class GithubApiError extends Error {
  readonly code: GithubApiErrorCode;
  readonly status: number | null;
  readonly rateLimit: GithubRateLimitMetadata | null;
  readonly retryable: boolean;

  constructor(
    code: GithubApiErrorCode,
    options: {
      status?: number;
      rateLimit?: GithubRateLimitMetadata;
      retryable?: boolean;
    } = {},
  ) {
    super(errorMessages[code]);
    this.name = "GithubApiError";
    this.code = code;
    this.status = options.status ?? null;
    this.rateLimit = options.rateLimit ?? null;
    this.retryable = options.retryable ?? false;
  }
}

function parseNonNegativeInteger(value: string | null): number | null {
  if (value === null || !/^\d+$/.test(value)) {
    return null;
  }

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function parseResetAt(value: string | null): string | null {
  const resetSeconds = parseNonNegativeInteger(value);

  if (resetSeconds === null) {
    return null;
  }

  const resetDate = new Date(resetSeconds * 1_000);
  return Number.isFinite(resetDate.getTime()) ? resetDate.toISOString() : null;
}

export function parseGithubRateLimitMetadata(
  headers: Pick<Headers, "get">,
): GithubRateLimitMetadata {
  return {
    limit: parseNonNegativeInteger(headers.get("x-ratelimit-limit")),
    remaining: parseNonNegativeInteger(headers.get("x-ratelimit-remaining")),
    used: parseNonNegativeInteger(headers.get("x-ratelimit-used")),
    resetAt: parseResetAt(headers.get("x-ratelimit-reset")),
    resource: headers.get("x-ratelimit-resource")?.trim() || null,
    retryAfterSeconds: parseNonNegativeInteger(headers.get("retry-after")),
  };
}

function validateToken(token: string) {
  if (token.length === 0 || /\s/.test(token)) {
    throw new GithubApiError("GITHUB_API_CONFIGURATION_ERROR");
  }
}

function readToken(tokenProvider: GithubTokenProvider) {
  let providedToken: unknown;

  try {
    providedToken = tokenProvider();
  } catch {
    throw new GithubApiError("GITHUB_API_CONFIGURATION_ERROR");
  }

  if (typeof providedToken !== "string") {
    throw new GithubApiError("GITHUB_API_CONFIGURATION_ERROR");
  }

  const token = providedToken.trim();
  validateToken(token);
  return token;
}

function validateTimeout(timeoutMs: number) {
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0) {
    throw new GithubApiError("GITHUB_API_CONFIGURATION_ERROR");
  }
}

function buildGithubUrl(
  path: string,
  query: GithubApiRequestOptions["query"],
) {
  if (!path.startsWith("/") || path.startsWith("//")) {
    throw new GithubApiError("GITHUB_API_CONFIGURATION_ERROR");
  }

  const url = new URL(path, githubApiBaseUrl);

  if (url.origin !== githubApiBaseUrl || url.username || url.password) {
    throw new GithubApiError("GITHUB_API_CONFIGURATION_ERROR");
  }

  for (const [name, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null) {
      url.searchParams.set(name, String(value));
    }
  }

  return url;
}

async function readUpstreamErrorMessage(response: Response) {
  try {
    const text = (await response.text()).slice(0, maxErrorBodyLength);
    const payload = JSON.parse(text) as unknown;

    if (
      typeof payload === "object" &&
      payload !== null &&
      "message" in payload &&
      typeof payload.message === "string"
    ) {
      return payload.message;
    }
  } catch {
    // The upstream body is intentionally ignored when it is absent or malformed.
  }

  return null;
}

function classifyHttpError(
  status: number,
  rateLimit: GithubRateLimitMetadata,
  upstreamMessage: string | null,
) {
  const isSecondaryRateLimit =
    upstreamMessage !== null &&
    /secondary rate limit|abuse detection/i.test(upstreamMessage);

  if (
    status === 429 ||
    (status === 403 &&
      (rateLimit.remaining === 0 ||
        rateLimit.retryAfterSeconds !== null ||
        isSecondaryRateLimit))
  ) {
    return new GithubApiError("GITHUB_API_RATE_LIMITED", {
      status,
      rateLimit,
      retryable: true,
    });
  }

  if (status === 401) {
    return new GithubApiError("GITHUB_API_AUTHENTICATION_ERROR", {
      status,
      rateLimit,
    });
  }

  if (status === 403) {
    return new GithubApiError("GITHUB_API_FORBIDDEN", {
      status,
      rateLimit,
    });
  }

  if (status === 404) {
    return new GithubApiError("GITHUB_API_NOT_FOUND", {
      status,
      rateLimit,
    });
  }

  if (status === 422) {
    return new GithubApiError("GITHUB_API_VALIDATION_ERROR", {
      status,
      rateLimit,
    });
  }

  if (status >= 500) {
    return new GithubApiError("GITHUB_API_SERVER_ERROR", {
      status,
      rateLimit,
      retryable: true,
    });
  }

  return new GithubApiError("GITHUB_API_RESPONSE_ERROR", {
    status,
    rateLimit,
  });
}

export class GithubApiClient {
  readonly #tokenProvider: GithubTokenProvider;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  constructor(options: GithubApiClientOptions) {
    const timeoutMs = options.timeoutMs ?? defaultTimeoutMs;

    readToken(options.tokenProvider);
    validateTimeout(timeoutMs);

    this.#tokenProvider = options.tokenProvider;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = timeoutMs;
  }

  async request<T>(
    path: string,
    options: GithubApiRequestOptions = {},
  ): Promise<GithubApiResponse<T>> {
    const url = buildGithubUrl(path, options.query);
    const token = readToken(this.#tokenProvider);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      let response: Response;

      try {
        response = await this.fetchImpl(url, {
          method: "GET",
          headers: {
            Accept: githubAcceptHeader,
            Authorization: `Bearer ${token}`,
            "User-Agent": githubUserAgent,
            "X-GitHub-Api-Version": GITHUB_API_VERSION,
          },
          cache: "no-store",
          signal: controller.signal,
        });
      } catch {
        if (controller.signal.aborted) {
          throw new GithubApiError("GITHUB_API_TIMEOUT", { retryable: true });
        }

        throw new GithubApiError("GITHUB_API_NETWORK_ERROR", {
          retryable: true,
        });
      }

      const rateLimit = parseGithubRateLimitMetadata(response.headers);

      if (!response.ok) {
        const upstreamMessage = await readUpstreamErrorMessage(response);

        if (controller.signal.aborted) {
          throw new GithubApiError("GITHUB_API_TIMEOUT", { retryable: true });
        }

        throw classifyHttpError(response.status, rateLimit, upstreamMessage);
      }

      try {
        const body = await response.text();
        const data = JSON.parse(body) as T;

        return {
          data,
          status: response.status,
          rateLimit,
        };
      } catch {
        if (controller.signal.aborted) {
          throw new GithubApiError("GITHUB_API_TIMEOUT", {
            retryable: true,
          });
        }

        throw new GithubApiError("GITHUB_API_INVALID_RESPONSE", {
          status: response.status,
          rateLimit,
        });
      }
    } finally {
      clearTimeout(timeout);
    }
  }
}

export function createGithubApiClient(
  options: GithubApiClientFactoryOptions = {},
) {
  return new GithubApiClient({
    ...options,
    tokenProvider: () => process.env.GITHUB_TOKEN ?? "",
  });
}
