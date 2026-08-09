import type { Metadata } from "next";

import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";

export const metadata: Metadata = {
  title: "找回密码 | AI 工作台",
  description: "通过安全恢复邮件重设 AI 工作台密码",
};

export default function ForgotPasswordPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-[radial-gradient(circle_at_top_right,_#164e63_0%,_transparent_28%),linear-gradient(145deg,_#09090b_0%,_#111827_100%)] px-5 py-10">
      <section className="w-full max-w-md rounded-3xl border border-white/10 bg-white/[0.05] p-7 shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-9">
        <p className="text-sm font-medium tracking-[0.16em] text-cyan-300">
          PASSWORD RECOVERY
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">
          找回密码
        </h1>
        <p className="mt-3 text-sm leading-6 text-zinc-400">
          提交邮箱后，如该地址可用于此工作台，你将收到一封恢复邮件。
        </p>

        <ForgotPasswordForm />
      </section>
    </main>
  );
}
