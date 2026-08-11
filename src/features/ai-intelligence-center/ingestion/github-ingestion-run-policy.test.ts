import { describe, expect, it, vi } from "vitest";

import {
  GITHUB_INGESTION_FAILURE_MATRIX,
  GithubIngestionRunPolicyError,
  evaluateGithubIngestionRun,
  toGithubIngestionRunTerminalInput,
  type GithubIngestionFailure,
  type GithubIngestionRunStatisticsInput,
} from "@/features/ai-intelligence-center/ingestion/github-ingestion-run-policy";

vi.mock("server-only", () => ({}));

const finishedAt = "2026-08-12T00:00:00.000Z";
const rateLimit = Object.freeze({
  limit: 30,
  remaining: 19,
  used: 11,
  resetAt: "2026-08-12T01:00:00.000Z",
  resource: "search",
  retryAfterSeconds: null,
});

function statistics(
  overrides: Partial<GithubIngestionRunStatisticsInput> = {},
): GithubIngestionRunStatisticsInput {
  return {
    registryVersion: "github-ai-search-profiles-v1",
    profilesAttempted: 2,
    profilesCompleted: 2,
    pagesRequested: 4,
    requestsCount: 5,
    retryCount: 1,
    candidatesCount: 6,
    uniqueRepositoriesCount: 4,
    updatedRepositoriesCount: 4,
    metricsPersistedCount: 4,
    rateLimit,
    ...overrides,
  };
}

function failure(
  classification: GithubIngestionFailure["classification"],
  stopReason: GithubIngestionFailure["stopReason"],
): GithubIngestionFailure {
  return { classification, stopReason };
}

describe("Github ingestion Gate B-6 policy", () => {
  it("marks complete coverage as succeeded", () => {
    const decision = evaluateGithubIngestionRun({ statistics: statistics() });

    expect(decision).toMatchObject({
      outcome: "succeeded",
      coverage: "complete",
      failureCode: null,
      statistics: {
        requestsCount: 5,
        retryCount: 1,
        candidatesCount: 6,
        uniqueRepositoriesCount: 4,
        duplicateRepositoriesCount: 2,
        updatedRepositoriesCount: 4,
        rankedRepositoriesCount: 0,
      },
    });
  });

  it.each([
    "GITHUB_SEARCH_INCOMPLETE_RESULTS",
    "PROFILE_PAGE_LIMIT_REACHED",
    "PROFILE_RESULT_LIMIT_REACHED",
    "GLOBAL_UNIQUE_RESULT_LIMIT_REACHED",
  ] as const)("marks %s as partial coverage", (reason) => {
    const decision = evaluateGithubIngestionRun({
      statistics: statistics(),
      coverageIncompleteReasons: [reason],
    });

    expect(decision).toMatchObject({
      outcome: "partial",
      coverage: "incomplete",
      failureCode: "GITHUB_INGESTION_COVERAGE_INCOMPLETE",
    });
  });

  it("marks an uncompleted profile set as partial without claiming completeness", () => {
    const decision = evaluateGithubIngestionRun({
      statistics: statistics({ profilesCompleted: 1 }),
    });

    expect(decision).toMatchObject({
      outcome: "partial",
      coverage: "incomplete",
    });
  });

  it.each(
    GITHUB_INGESTION_FAILURE_MATRIX.map((entry) => ({
      ...entry,
      stopReason: entry.allowedStopReasons[0],
    })),
  )(
    "applies the $classification failure matrix without usable data",
    ({ classification, stopReason, failureCode }) => {
      const decision = evaluateGithubIngestionRun({
        statistics: statistics({
          profilesCompleted: 0,
          pagesRequested: 0,
          requestsCount: 1,
          retryCount: 0,
          candidatesCount: 0,
          uniqueRepositoriesCount: 0,
          updatedRepositoriesCount: 0,
          metricsPersistedCount: 0,
        }),
        coverageIncompleteReasons: ["PROFILE_ACQUISITION_FAILED"],
        failure: failure(classification, stopReason),
      });

      expect(decision).toMatchObject({
        outcome: "failed",
        coverage: "incomplete",
        failureClassification: classification,
        stopReason,
        failureCode,
      });
    },
  );

  it.each([
    failure("NETWORK_TRANSIENT", "RETRY_BUDGET_EXHAUSTED"),
    failure(
      "PRIMARY_RATE_LIMIT",
      "PRIMARY_RATE_LIMIT_WAIT_BUDGET_EXCEEDED",
    ),
    failure(
      "SECONDARY_RATE_LIMIT",
      "SECONDARY_RATE_LIMIT_RETRY_AFTER_UNAVAILABLE",
    ),
  ])(
    "allows safe partial output for $classification when prior work is usable",
    (classifiedFailure) => {
      const decision = evaluateGithubIngestionRun({
        statistics: statistics({ profilesCompleted: 1 }),
        coverageIncompleteReasons: ["PROFILE_ACQUISITION_FAILED"],
        failure: classifiedFailure,
      });

      expect(decision).toMatchObject({
        outcome: "partial",
        coverage: "incomplete",
      });
    },
  );

  it.each([
    failure("PROFILE_DEFINITION", "TRUSTED_PROFILE_DEFINITION_INVALID"),
    failure("AUTHENTICATION", "AUTHENTICATION_FAILED"),
    failure("CONFIGURATION", "CONFIGURATION_INVALID"),
    failure("PERSISTENCE", "PERSISTENCE_FAILED"),
    failure("UNEXPECTED", "UNEXPECTED_FAILURE"),
  ])(
    "keeps $classification failed even when earlier profiles produced data",
    (classifiedFailure) => {
      const decision = evaluateGithubIngestionRun({
        statistics: statistics(),
        failure: classifiedFailure,
      });

      expect(decision.outcome).toBe("failed");
    },
  );

  it("requires actual repository data before rate limit can be partial", () => {
    const decision = evaluateGithubIngestionRun({
      statistics: statistics({
        profilesCompleted: 1,
        candidatesCount: 0,
        uniqueRepositoriesCount: 0,
        updatedRepositoriesCount: 0,
        metricsPersistedCount: 0,
      }),
      failure: failure(
        "PRIMARY_RATE_LIMIT",
        "PRIMARY_RATE_LIMIT_RESET_UNAVAILABLE",
      ),
    });

    expect(decision.outcome).toBe("failed");
  });

  it("preserves one coherent rate limit snapshot in statistics and DB mapping", () => {
    const decision = evaluateGithubIngestionRun({ statistics: statistics() });
    const terminal = toGithubIngestionRunTerminalInput(decision, finishedAt);

    expect(decision.statistics.rateLimit).toEqual(rateLimit);
    expect(decision.statistics.rateLimit).not.toBe(rateLimit);
    expect(terminal).toEqual({
      status: "succeeded",
      input: {
        finished_at: finishedAt,
        requests_count: 5,
        candidates_count: 6,
        unique_repositories_count: 4,
        updated_repositories_count: 4,
        ranked_repositories_count: 0,
        rate_limit_remaining: 19,
        rate_limit_reset_at: "2026-08-12T01:00:00.000Z",
      },
    });
  });

  it("maps partial and failed decisions onto the frozen terminal input", () => {
    const partial = evaluateGithubIngestionRun({
      statistics: statistics({ profilesCompleted: 1 }),
      failure: failure("NETWORK_TRANSIENT", "RETRY_BUDGET_EXHAUSTED"),
    });
    const failed = evaluateGithubIngestionRun({
      statistics: statistics(),
      failure: failure("PERSISTENCE", "PERSISTENCE_FAILED"),
    });

    expect(toGithubIngestionRunTerminalInput(partial, finishedAt)).toMatchObject({
      status: "partial",
      input: {
        finished_at: finishedAt,
        failure_code: "GITHUB_INGESTION_NETWORK_TRANSIENT_EXHAUSTED",
      },
    });
    expect(toGithubIngestionRunTerminalInput(failed, finishedAt)).toMatchObject({
      status: "failed",
      input: {
        finished_at: finishedAt,
        failure_code: "GITHUB_INGESTION_PERSISTENCE_FAILED",
      },
    });
  });

  it.each([
    { uniqueRepositoriesCount: 7 },
    { updatedRepositoriesCount: 5 },
    { metricsPersistedCount: 5 },
    { retryCount: 6 },
    { pagesRequested: 6 },
    { profilesCompleted: 3 },
  ])("rejects inconsistent statistics: %o", (override) => {
    expect(() =>
      evaluateGithubIngestionRun({
        statistics: statistics(override),
      }),
    ).toThrow(GithubIngestionRunPolicyError);
  });

  it("rejects an incompatible failure classification and stop reason", () => {
    expect(() =>
      evaluateGithubIngestionRun({
        statistics: statistics(),
        failure: failure("AUTHENTICATION", "RETRY_BUDGET_EXHAUSTED"),
      }),
    ).toThrow(GithubIngestionRunPolicyError);
  });

  it("exposes only stable bounded failure data", () => {
    const token = "github_pat_b6_should_never_serialize";
    const decision = evaluateGithubIngestionRun({
      statistics: statistics(),
      failure: failure("UNEXPECTED", "UNEXPECTED_FAILURE"),
    });
    const serialized = JSON.stringify({ decision, ignoredRawError: undefined });

    expect(serialized).not.toContain(token);
    expect(serialized).not.toContain("Authorization");
    expect(serialized).not.toContain("query");
    expect(serialized).not.toContain("response");
    expect(decision.failureSummary).toBe("GitHub ingestion failed.");
  });
});
