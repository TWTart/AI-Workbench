import "server-only";

import { getOwnerUserId } from "@/lib/auth/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";

type RepositoryTable = Database["public"]["Tables"]["github_ai_repositories"];
type RepositoryInsert = RepositoryTable["Insert"];

export type GithubRepositoryPersistenceInput = Required<
  Pick<
    RepositoryInsert,
    | "github_repository_id"
    | "owner_login"
    | "repository_name"
    | "full_name"
    | "html_url"
    | "description"
    | "language"
    | "github_topics"
    | "license_spdx"
    | "is_archived"
    | "is_fork"
    | "github_created_at"
    | "github_updated_at"
    | "github_pushed_at"
    | "last_seen_at"
  >
>;

export class GithubRepositoryPersistenceError extends Error {
  constructor() {
    super("GitHub repository persistence failed.");
    this.name = "GithubRepositoryPersistenceError";
  }
}

const repositoryConflictTarget = "owner_id,github_repository_id";

function toRepositoryInsert(
  input: GithubRepositoryPersistenceInput,
  ownerId: string,
  firstSeenAt?: string,
): RepositoryInsert {
  return {
    owner_id: ownerId,
    github_repository_id: input.github_repository_id,
    owner_login: input.owner_login,
    repository_name: input.repository_name,
    full_name: input.full_name,
    html_url: input.html_url,
    description: input.description,
    language: input.language,
    github_topics: input.github_topics,
    license_spdx: input.license_spdx,
    is_archived: input.is_archived,
    is_fork: input.is_fork,
    github_created_at: input.github_created_at,
    github_updated_at: input.github_updated_at,
    github_pushed_at: input.github_pushed_at,
    last_seen_at: input.last_seen_at,
    ...(firstSeenAt === undefined ? {} : { first_seen_at: firstSeenAt }),
  };
}

export async function upsertGithubRepositories(
  inputs: readonly GithubRepositoryPersistenceInput[],
): Promise<RepositoryTable["Row"][]> {
  if (inputs.length === 0) {
    return [];
  }

  const ownerId = getOwnerUserId();
  const client = createSupabaseAdminClient();
  const uniqueInputs = [...new Map(inputs.map((input) => [input.github_repository_id, input])).values()];

  try {
    const { data: existingRows, error: readError } = await client
      .from("github_ai_repositories")
      .select("github_repository_id, first_seen_at")
      .eq("owner_id", ownerId)
      .in(
        "github_repository_id",
        uniqueInputs.map((input) => input.github_repository_id),
      );

    if (readError) {
      throw new GithubRepositoryPersistenceError();
    }

    const firstSeenByRepositoryId = new Map(
      (existingRows ?? []).map((row) => [row.github_repository_id, row.first_seen_at]),
    );
    const records = uniqueInputs.map((input) =>
      toRepositoryInsert(
        input,
        ownerId,
        firstSeenByRepositoryId.get(input.github_repository_id),
      ),
    );
    const { data, error } = await client
      .from("github_ai_repositories")
      .upsert(records, {
        onConflict: repositoryConflictTarget,
        defaultToNull: false,
      })
      .select("*");

    if (error || !data) {
      throw new GithubRepositoryPersistenceError();
    }

    return data;
  } catch (error) {
    if (error instanceof GithubRepositoryPersistenceError) {
      throw error;
    }

    throw new GithubRepositoryPersistenceError();
  }
}

export async function upsertGithubRepository(
  input: GithubRepositoryPersistenceInput,
): Promise<RepositoryTable["Row"]> {
  const [repository] = await upsertGithubRepositories([input]);

  if (!repository) {
    throw new GithubRepositoryPersistenceError();
  }

  return repository;
}

export async function findGithubRepositoryByGithubRepositoryId(
  githubRepositoryId: number,
): Promise<RepositoryTable["Row"] | null> {
  const ownerId = getOwnerUserId();
  const client = createSupabaseAdminClient();

  try {
    const { data, error } = await client
      .from("github_ai_repositories")
      .select("*")
      .eq("owner_id", ownerId)
      .eq("github_repository_id", githubRepositoryId)
      .limit(1);

    if (error) {
      throw new GithubRepositoryPersistenceError();
    }

    return data?.[0] ?? null;
  } catch (error) {
    if (error instanceof GithubRepositoryPersistenceError) {
      throw error;
    }

    throw new GithubRepositoryPersistenceError();
  }
}

export async function findGithubRepositoryById(
  repositoryId: string,
): Promise<RepositoryTable["Row"] | null> {
  const ownerId = getOwnerUserId();
  const client = createSupabaseAdminClient();

  try {
    const { data, error } = await client
      .from("github_ai_repositories")
      .select("*")
      .eq("owner_id", ownerId)
      .eq("id", repositoryId)
      .limit(1);

    if (error) {
      throw new GithubRepositoryPersistenceError();
    }

    return data?.[0] ?? null;
  } catch (error) {
    if (error instanceof GithubRepositoryPersistenceError) {
      throw error;
    }

    throw new GithubRepositoryPersistenceError();
  }
}
