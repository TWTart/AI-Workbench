import "server-only";

import { getOwnerUserId } from "@/lib/auth/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Database, Json } from "@/lib/supabase/database.types";

type CategoryInsert =
  Database["public"]["Tables"]["github_ai_repository_categories"]["Insert"];
type ReplaceCategoriesFunction =
  Database["public"]["Functions"]["replace_github_ai_repository_categories"];

export type GithubCategoryPersistenceInput = Required<
  Pick<
    CategoryInsert,
    | "category"
    | "is_primary"
    | "confidence"
    | "matched_signals"
    | "taxonomy_version"
  >
> &
  Pick<CategoryInsert, "classified_at">;

export class GithubCategoryPersistenceError extends Error {
  constructor() {
    super("GitHub repository category persistence failed.");
    this.name = "GithubCategoryPersistenceError";
  }
}

function toCategoryPayload(
  categories: readonly GithubCategoryPersistenceInput[],
): Json {
  return categories.map((category) => ({
    category: category.category,
    is_primary: category.is_primary,
    confidence: category.confidence,
    matched_signals: category.matched_signals,
    taxonomy_version: category.taxonomy_version,
    ...(category.classified_at === undefined
      ? {}
      : { classified_at: category.classified_at }),
  }));
}

export async function replaceGithubRepositoryCategories(
  repositoryId: string,
  categories: readonly GithubCategoryPersistenceInput[],
): Promise<number> {
  const args: ReplaceCategoriesFunction["Args"] = {
    p_owner_id: getOwnerUserId(),
    p_repository_id: repositoryId,
    p_categories: toCategoryPayload(categories),
  };
  const client = createSupabaseAdminClient();

  try {
    const { data, error } = await client.rpc(
      "replace_github_ai_repository_categories",
      args,
    );

    if (error || data === null) {
      throw new GithubCategoryPersistenceError();
    }

    return data;
  } catch (error) {
    if (error instanceof GithubCategoryPersistenceError) {
      throw error;
    }

    throw new GithubCategoryPersistenceError();
  }
}
