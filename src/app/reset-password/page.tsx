import type { Metadata } from "next";
import { AuthScene } from "@/components/layout/auth-scene";
import { redirect } from "next/navigation";

import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";
import { getRecoveryOwnerAuthState } from "@/lib/auth/recovery";

export const metadata: Metadata = {
  title: "设置新密码 | AI 工作台",
  description: "为 AI 工作台设置新的登录密码",
};

export default async function ResetPasswordPage() {
  const recoveryState = await getRecoveryOwnerAuthState();

  if (recoveryState.status !== "recovery_owner") {
    redirect("/login?error=recovery_session_required");
  }

  return (
    <AuthScene>
        <p className="text-sm font-medium tracking-[0.16em] text-accent">
          SECURE RECOVERY
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink">
          设置新密码
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          新密码至少需要 8 个字符。完成后需要重新登录。
        </p>

        <ResetPasswordForm />
      </AuthScene>
  );
}
