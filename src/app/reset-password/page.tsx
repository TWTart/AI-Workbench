import type { Metadata } from "next";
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
    <main className="grid min-h-screen place-items-center bg-[radial-gradient(circle_at_top_right,_#164e63_0%,_transparent_28%),linear-gradient(145deg,_#09090b_0%,_#111827_100%)] px-5 py-10">
      <section className="w-full max-w-md rounded-3xl border border-white/10 bg-white/[0.05] p-7 shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-9">
        <p className="text-sm font-medium tracking-[0.16em] text-cyan-300">
          SECURE RECOVERY
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">
          设置新密码
        </h1>
        <p className="mt-3 text-sm leading-6 text-zinc-400">
          新密码至少需要 8 个字符。完成后需要重新登录。
        </p>

        <ResetPasswordForm />
      </section>
    </main>
  );
}
