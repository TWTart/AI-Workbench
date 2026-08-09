import { createClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  GithubCategoryPersistenceError,
  type GithubCategoryPersistenceInput,
  replaceGithubRepositoryCategories,
} from "@/features/ai-intelligence-center/repositories/github-category-repository";
import {
  GithubRankingPersistenceError,
  type GithubRankingPersistenceInput,
  publishGithubRanking,
} from "@/features/ai-intelligence-center/repositories/github-ranking-repository";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";

vi.mock("server-only", () => ({}));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: vi.fn(),
}));

const ownerA = "11111111-1111-4111-8111-111111111111";
const ownerB = "22222222-2222-4222-8222-222222222222";
const repositoryA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const repositoryA2 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
const repositoryB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1";

type RpcName =
  | "replace_github_ai_repository_categories"
  | "publish_github_ai_rankings";

type CapturedRpc = {
  name: RpcName;
  body: Record<string, unknown>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function recordValue(value: unknown): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new Error("Expected an RPC object payload.");
  }

  return value;
}

function recordArray(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value) || !value.every(isRecord)) {
    throw new Error("Expected an RPC array payload.");
  }

  return value;
}

function stringValue(record: Record<string, unknown>, key: string) {
  const value = record[key];

  if (typeof value !== "string") {
    throw new Error(`Expected ${key} to be a string.`);
  }

  return value;
}

function numberValue(record: Record<string, unknown>, key: string) {
  const value = record[key];

  if (typeof value !== "number") {
    throw new Error(`Expected ${key} to be a number.`);
  }

  return value;
}

function booleanValue(record: Record<string, unknown>, key: string) {
  const value = record[key];

  if (typeof value !== "boolean") {
    throw new Error(`Expected ${key} to be a boolean.`);
  }

  return value;
}

function jsonResponse(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" },
  });
}

class AtomicPublicationApi {
  readonly requests: CapturedRpc[] = [];
  readonly categories = new Map<string, Record<string, unknown>[]>();
  readonly rankings = new Map<string, Record<string, unknown>[]>();

  private readonly repositoryOwners = new Map([
    [repositoryA, ownerA],
    [repositoryA2, ownerA],
    [repositoryB, ownerB],
  ]);
  private failingRpc: RpcName | null = null;

  failNext(rpc: RpcName) {
    this.failingRpc = rpc;
  }

  readonly fetch: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const rpcName = url.pathname.split("/").at(-1);

    if (
      rpcName !== "replace_github_ai_repository_categories" &&
      rpcName !== "publish_github_ai_rankings"
    ) {
      return jsonResponse({ message: "Direct table operation is not allowed." }, 405);
    }

    const body = recordValue(await request.json());
    this.requests.push({ name: rpcName, body });

    if (this.failingRpc === rpcName) {
      this.failingRpc = null;
      return jsonResponse(
        {
          message: "transaction failed SUPABASE_SERVICE_ROLE_KEY=secret-value",
          details: "Authorization: Bearer secret-value",
        },
        400,
      );
    }

    return rpcName === "replace_github_ai_repository_categories"
      ? this.replaceCategories(body)
      : this.publishRankings(body);
  };

  private replaceCategories(body: Record<string, unknown>) {
    const ownerId = stringValue(body, "p_owner_id");
    const repositoryId = stringValue(body, "p_repository_id");
    const entries = recordArray(body.p_categories);

    if (this.repositoryOwners.get(repositoryId) !== ownerId) {
      return jsonResponse({ message: "repository owner foreign key failed" }, 409);
    }

    const categories = new Set(entries.map((entry) => stringValue(entry, "category")));
    const primaryCount = entries.filter((entry) =>
      booleanValue(entry, "is_primary"),
    ).length;
    const valid =
      categories.size === entries.length &&
      (entries.length === 0 || primaryCount === 1) &&
      entries.every((entry) => {
        const confidence = numberValue(entry, "confidence");
        return confidence >= 0 && confidence <= 1;
      });

    if (!valid) {
      return jsonResponse({ message: "category constraint failed" }, 400);
    }

    this.categories.set(`${ownerId}:${repositoryId}`, structuredClone(entries));
    return jsonResponse(entries.length);
  }

  private publishRankings(body: Record<string, unknown>) {
    const ownerId = stringValue(body, "p_owner_id");
    const rankingDate = stringValue(body, "p_ranking_date");
    const category = stringValue(body, "p_category");
    const entries = recordArray(body.p_rankings);
    const ranks = new Set(entries.map((entry) => numberValue(entry, "rank")));
    const repositories = new Set(
      entries.map((entry) => stringValue(entry, "repository_id")),
    );
    const valid =
      ranks.size === entries.length &&
      repositories.size === entries.length &&
      entries.every((entry) => {
        const repositoryId = stringValue(entry, "repository_id");
        const rank = numberValue(entry, "rank");
        const score = numberValue(entry, "score");
        return (
          this.repositoryOwners.get(repositoryId) === ownerId &&
          rank > 0 &&
          score >= 0 &&
          score <= 100
        );
      });

    if (!valid) {
      return jsonResponse({ message: "ranking constraint failed" }, 400);
    }

    this.rankings.set(
      `${ownerId}:${rankingDate}:${category}`,
      structuredClone(entries),
    );
    return jsonResponse(entries.length);
  }
}

function categoryInput(
  category: string,
  isPrimary: boolean,
  overrides: Partial<GithubCategoryPersistenceInput> = {},
): GithubCategoryPersistenceInput {
  return {
    category,
    is_primary: isPrimary,
    confidence: isPrimary ? 0.95 : 0.8,
    matched_signals: [category],
    taxonomy_version: "v1",
    ...overrides,
  };
}

function rankingInput(
  repositoryId: string,
  rank: number,
  overrides: Partial<GithubRankingPersistenceInput> = {},
): GithubRankingPersistenceInput {
  return {
    repository_id: repositoryId,
    rank,
    score: 100 - rank,
    score_breakdown: { rank },
    algorithm_version: "v1",
    ...overrides,
  };
}

describe("atomic category and ranking persistence", () => {
  let api: AtomicPublicationApi;

  beforeEach(() => {
    api = new AtomicPublicationApi();
    const client = createClient<Database>(
      "https://test.supabase.co",
      "test-service-role-key",
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
        global: { fetch: api.fetch },
      },
    );

    vi.stubEnv("OWNER_USER_ID", ownerA);
    vi.mocked(createSupabaseAdminClient).mockReturnValue(client);
  });

  it("replaces primary and secondary categories through one atomic RPC", async () => {
    await replaceGithubRepositoryCategories(repositoryA, [
      categoryInput("ai-coding", true),
      categoryInput("agent", false),
    ]);
    const count = await replaceGithubRepositoryCategories(repositoryA, [
      categoryInput("skill-discovery", true),
      categoryInput("ai-coding", false),
      categoryInput("automation", false),
    ]);
    const state = api.categories.get(`${ownerA}:${repositoryA}`);

    expect(count).toBe(3);
    expect(state?.map((entry) => entry.category)).toEqual([
      "skill-discovery",
      "ai-coding",
      "automation",
    ]);
    expect(state?.filter((entry) => entry.is_primary)).toHaveLength(1);
    expect(api.requests.every((request) => request.name.includes("categories"))).toBe(
      true,
    );
  });

  it("atomically clears categories and ignores spoofed owner fields", async () => {
    const spoofedCategory = {
      ...categoryInput("ai-art", true),
      owner_id: ownerB,
      repository_id: repositoryB,
    };
    await replaceGithubRepositoryCategories(repositoryA, [spoofedCategory]);
    const count = await replaceGithubRepositoryCategories(repositoryA, []);
    const firstRequest = api.requests[0];
    const firstEntry = recordArray(firstRequest?.body.p_categories)[0];

    expect(count).toBe(0);
    expect(api.categories.get(`${ownerA}:${repositoryA}`)).toEqual([]);
    expect(firstRequest?.body.p_owner_id).toBe(ownerA);
    expect(firstEntry).not.toHaveProperty("owner_id");
    expect(firstEntry).not.toHaveProperty("repository_id");
  });

  it("keeps the previous categories on RPC and cross-owner failures", async () => {
    await replaceGithubRepositoryCategories(repositoryA, [
      categoryInput("ai-coding", true),
    ]);
    const previous = structuredClone(api.categories.get(`${ownerA}:${repositoryA}`));
    api.failNext("replace_github_ai_repository_categories");

    await expect(
      replaceGithubRepositoryCategories(repositoryA, [
        categoryInput("automation", true),
      ]),
    ).rejects.toEqual(new GithubCategoryPersistenceError());
    expect(api.categories.get(`${ownerA}:${repositoryA}`)).toEqual(previous);
    await expect(
      replaceGithubRepositoryCategories(repositoryB, [
        categoryInput("agent", true),
      ]),
    ).rejects.toBeInstanceOf(GithubCategoryPersistenceError);
    expect(new GithubCategoryPersistenceError().message).not.toContain("secret-value");
  });

  it("publishes reordered, larger, and smaller rankings through one RPC", async () => {
    await publishGithubRanking("2026-08-10", "ai-coding", [
      rankingInput(repositoryA, 1),
    ]);
    await publishGithubRanking("2026-08-10", "ai-coding", [
      rankingInput(repositoryA2, 1),
      rankingInput(repositoryA, 2),
    ]);
    const count = await publishGithubRanking("2026-08-10", "ai-coding", [
      rankingInput(repositoryA, 1),
    ]);
    const state = api.rankings.get(`${ownerA}:2026-08-10:ai-coding`);

    expect(count).toBe(1);
    expect(state?.map((entry) => entry.repository_id)).toEqual([repositoryA]);
    expect(api.requests.every((request) => request.name.includes("rankings"))).toBe(
      true,
    );
  });

  it("publishes an empty ranking with authoritative owner scope", async () => {
    const spoofedRanking = {
      ...rankingInput(repositoryA, 1),
      owner_id: ownerB,
      category: "agent",
    };
    await publishGithubRanking("2026-08-10", "ai-coding", [spoofedRanking]);
    const count = await publishGithubRanking("2026-08-10", "ai-coding", []);
    const firstRequest = api.requests[0];
    const firstEntry = recordArray(firstRequest?.body.p_rankings)[0];

    expect(count).toBe(0);
    expect(api.rankings.get(`${ownerA}:2026-08-10:ai-coding`)).toEqual([]);
    expect(firstRequest?.body).toMatchObject({
      p_owner_id: ownerA,
      p_ranking_date: "2026-08-10",
      p_category: "ai-coding",
    });
    expect(firstEntry).not.toHaveProperty("owner_id");
    expect(firstEntry).not.toHaveProperty("category");
  });

  it("keeps the previous ranking on transaction and cross-owner failures", async () => {
    await publishGithubRanking("2026-08-10", "ai-coding", [
      rankingInput(repositoryA, 1),
    ]);
    const previous = structuredClone(
      api.rankings.get(`${ownerA}:2026-08-10:ai-coding`),
    );
    api.failNext("publish_github_ai_rankings");

    await expect(
      publishGithubRanking("2026-08-10", "ai-coding", [
        rankingInput(repositoryA2, 1),
      ]),
    ).rejects.toEqual(new GithubRankingPersistenceError());
    expect(api.rankings.get(`${ownerA}:2026-08-10:ai-coding`)).toEqual(previous);
    await expect(
      publishGithubRanking("2026-08-10", "ai-coding", [
        rankingInput(repositoryB, 1),
      ]),
    ).rejects.toBeInstanceOf(GithubRankingPersistenceError);
    expect(api.rankings.get(`${ownerA}:2026-08-10:ai-coding`)).toEqual(previous);
  });

  it("uses only the two RPC endpoints and never direct category or ranking tables", async () => {
    const allowedNames: RpcName[] = [
      "replace_github_ai_repository_categories",
      "publish_github_ai_rankings",
    ];

    await replaceGithubRepositoryCategories(repositoryA, []);
    await publishGithubRanking("2026-08-10", "ai-coding", []);

    expect(api.requests.map((request) => request.name)).toEqual(allowedNames);
    expect(api.requests.every((request) => allowedNames.includes(request.name))).toBe(
      true,
    );
  });
});
