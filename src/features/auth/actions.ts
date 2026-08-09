"use server";

import { redirect } from "next/navigation";

import type {
  LoginActionState,
  PasswordActionState,
} from "@/features/auth/types";
import { getOwnerAuthState } from "@/lib/auth/owner";
import { requireRecoveryOwner } from "@/lib/auth/recovery";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const genericLoginError = "无法登录，请检查凭据或稍后重试。";
const genericPasswordError = "无法更新密码，请重新打开恢复邮件或稍后重试。";

function loginError(): LoginActionState {
  return { status: "error", message: genericLoginError };
}

async function clearLocalSession(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
) {
  try {
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // Login failures intentionally expose one generic response.
  }
}

export async function login(
  _previousState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const email = formData.get("email");
  const password = formData.get("password");

  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    email.length > 320 ||
    password.length > 1024 ||
    !email.trim() ||
    !password
  ) {
    return loginError();
  }

  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>> | undefined;

  try {
    supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      return loginError();
    }

    const ownerState = await getOwnerAuthState(supabase);

    if (ownerState.status !== "owner") {
      await clearLocalSession(supabase);
      return loginError();
    }
  } catch {
    if (supabase) {
      await clearLocalSession(supabase);
    }
    return loginError();
  }

  redirect("/");
}

export async function logout() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

export async function updatePassword(
  _previousState: PasswordActionState,
  formData: FormData,
): Promise<PasswordActionState> {
  const password = formData.get("password");
  const confirmation = formData.get("passwordConfirmation");

  if (
    typeof password !== "string" ||
    typeof confirmation !== "string" ||
    password.length < 8 ||
    password.length > 1024 ||
    password !== confirmation
  ) {
    return { status: "error", message: genericPasswordError };
  }

  try {
    const supabase = await createSupabaseServerClient();
    await requireRecoveryOwner(supabase);

    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      return { status: "error", message: genericPasswordError };
    }

    await supabase.auth.signOut({ scope: "local" });
  } catch {
    return { status: "error", message: genericPasswordError };
  }

  redirect("/login?password=updated");
}
