import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

import {
  OwnerAccessError,
  requireOwner,
  type OwnerAuthState,
} from "@/lib/auth/owner";
import type { Database } from "@/lib/supabase/database.types";

export type OwnerApiErrorCode = "UNAUTHENTICATED" | "FORBIDDEN" | "AUTH_UNAVAILABLE";

export type OwnerApiErrorResponse = {
  error: string;
  code: OwnerApiErrorCode;
};

export type OwnerApiAuthorization =
  | { ok: true; owner: Extract<OwnerAuthState, { status: "owner" }> }
  | { ok: false; response: NextResponse<OwnerApiErrorResponse> };

function errorResponse(code: OwnerApiErrorCode, error: string, status: number) {
  return NextResponse.json<OwnerApiErrorResponse>(
    { code, error },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

/**
 * Authorizes cookie-backed browser API requests as the configured owner.
 * Incoming Authorization headers and service-role credentials are never used.
 */
export async function authorizeOwnerApi(
  client?: SupabaseClient<Database>,
): Promise<OwnerApiAuthorization> {
  try {
    return { ok: true, owner: await requireOwner(client) };
  } catch (error) {
    if (error instanceof OwnerAccessError) {
      if (error.status === "unauthenticated") {
        return {
          ok: false,
          response: errorResponse("UNAUTHENTICATED", "Authentication required.", 401),
        };
      }

      return {
        ok: false,
        response: errorResponse("FORBIDDEN", "Owner access required.", 403),
      };
    }

    return {
      ok: false,
      response: errorResponse(
        "AUTH_UNAVAILABLE",
        "Authentication service unavailable.",
        503,
      ),
    };
  }
}
