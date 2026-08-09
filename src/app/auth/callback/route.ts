import { type EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";

import { getRecoveryOwnerAuthState } from "@/lib/auth/recovery";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function loginErrorRedirect(request: NextRequest) {
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "?error=recovery_failed";
  url.hash = "";
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const flowId = request.nextUrl.searchParams.get("sb_flow_id");
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type") as EmailOtpType | null;

  try {
    const supabase = await createSupabaseServerClient();
    let recoverySessionEstablished = false;

    if (code) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(
        code,
        flowId ? { flowId } : undefined,
      );
      const redirectType =
        "redirectType" in data ? data.redirectType : null;
      recoverySessionEstablished = !error && redirectType === "recovery";
    } else if (tokenHash && type === "recovery") {
      const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type,
      });
      recoverySessionEstablished = !error;
    }

    if (!recoverySessionEstablished) {
      return loginErrorRedirect(request);
    }

    const recoveryState = await getRecoveryOwnerAuthState(supabase);

    if (recoveryState.status !== "recovery_owner") {
      await supabase.auth.signOut({ scope: "local" });
      return loginErrorRedirect(request);
    }

    const url = request.nextUrl.clone();
    url.pathname = "/reset-password";
    url.search = "";
    url.hash = "";
    return NextResponse.redirect(url);
  } catch {
    return loginErrorRedirect(request);
  }
}
