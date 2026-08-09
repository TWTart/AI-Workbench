import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { getOwnerAuthState } from "@/lib/auth/owner";
import { hasRecoveryAuthenticationMethod } from "@/lib/auth/recovery-method";
import type { Database } from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type RecoveryOwnerAuthState =
  | { status: "unauthenticated" }
  | { status: "forbidden" }
  | { status: "not_recovery" }
  | { status: "recovery_owner"; userId: string };

export class RecoveryOwnerAccessError extends Error {
  readonly status: Exclude<RecoveryOwnerAuthState["status"], "recovery_owner">;

  constructor(status: Exclude<RecoveryOwnerAuthState["status"], "recovery_owner">) {
    super("A valid owner password-recovery session is required.");
    this.name = "RecoveryOwnerAccessError";
    this.status = status;
  }
}

/** Requires both the existing server-only Owner check and a recovery AMR claim. */
export async function getRecoveryOwnerAuthState(
  client?: SupabaseClient<Database>,
): Promise<RecoveryOwnerAuthState> {
  const supabase = client ?? (await createSupabaseServerClient());
  const ownerState = await getOwnerAuthState(supabase);

  if (ownerState.status !== "owner") {
    return ownerState;
  }

  const { data, error } = await supabase.auth.getClaims();
  const authenticationMethods = data?.claims.amr;

  if (error || !hasRecoveryAuthenticationMethod(authenticationMethods)) {
    return { status: "not_recovery" };
  }

  return { status: "recovery_owner", userId: ownerState.userId };
}

export async function requireRecoveryOwner(client?: SupabaseClient<Database>) {
  const state = await getRecoveryOwnerAuthState(client);

  if (state.status !== "recovery_owner") {
    throw new RecoveryOwnerAccessError(state.status);
  }

  return state;
}
