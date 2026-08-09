import "server-only";

import {
  isAuthError,
  isAuthRetryableFetchError,
  type SupabaseClient,
} from "@supabase/supabase-js";

import { getOwnerUserId } from "@/lib/auth/config";
import type { Database } from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type OwnerAuthState =
  | { status: "unauthenticated" }
  | { status: "forbidden" }
  | { status: "owner"; userId: string };

export class OwnerAccessError extends Error {
  readonly status: "unauthenticated" | "forbidden";

  constructor(status: "unauthenticated" | "forbidden") {
    super(status === "unauthenticated" ? "Authentication required." : "Owner access required.");
    this.name = "OwnerAccessError";
    this.status = status;
  }
}

export class OwnerAuthUnavailableError extends Error {
  constructor() {
    super("Owner authentication is temporarily unavailable.");
    this.name = "OwnerAuthUnavailableError";
  }
}

function isUnavailableAuthError(error: unknown) {
  if (!isAuthError(error)) {
    return true;
  }

  return isAuthRetryableFetchError(error) || (error.status ?? 0) >= 500;
}

/** Verifies the Supabase JWT and classifies it against the server-only owner ID. */
export async function getOwnerAuthState(
  client?: SupabaseClient<Database>,
): Promise<OwnerAuthState> {
  const supabase = client ?? (await createSupabaseServerClient());
  const { data, error } = await supabase.auth.getClaims();
  const subject = data?.claims.sub;

  if (error) {
    if (isUnavailableAuthError(error)) {
      throw new OwnerAuthUnavailableError();
    }

    return { status: "unauthenticated" };
  }

  if (typeof subject !== "string") {
    return { status: "unauthenticated" };
  }

  if (subject.toLowerCase() !== getOwnerUserId()) {
    return { status: "forbidden" };
  }

  return { status: "owner", userId: subject };
}

/** Provides a single reusable guard for future pages, APIs and Server Actions. */
export async function requireOwner(client?: SupabaseClient<Database>) {
  const state = await getOwnerAuthState(client);

  if (state.status !== "owner") {
    throw new OwnerAccessError(state.status);
  }

  return state;
}
