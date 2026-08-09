import type { Metadata } from "next";

import { LoginForm } from "@/features/auth/components/login-form";

export const metadata: Metadata = {
  title: "登录 | AI 工作台",
  description: "登录私人 AI 创作与生活工作台",
};

type LoginPageProps = {
  searchParams: Promise<{
    error?: string;
    password?: string;
  }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const recoveryFailed = params.error === "recovery_failed";
  const recoverySessionRequired = params.error === "recovery_session_required";
  const passwordUpdated = params.password === "updated";

  return (
    <main className="grid min-h-screen place-items-center bg-[radial-gradient(circle_at_top_right,_#164e63_0%,_transparent_28%),linear-gradient(145deg,_#09090b_0%,_#111827_100%)] px-5 py-10">
      <section className="w-full max-w-md rounded-3xl border border-white/10 bg-white/[0.05] p-7 shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-9">
        <div className="grid size-12 place-items-center rounded-2xl bg-cyan-400/15 text-xl text-cyan-300 ring-1 ring-cyan-300/30">
          ✦
        </div>
        <p className="mt-7 text-sm font-medium tracking-[0.16em] text-cyan-300">
          PRIVATE WORKBENCH
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">
          登录 AI 工作台
        </h1>
        <p className="mt-3 text-sm leading-6 text-zinc-400">
          使用私人账户继续访问你的工作台。
        </p>

        {recoveryFailed ? (
          <p
            className="mt-6 rounded-xl border border-rose-300/20 bg-rose-300/10 px-4 py-3 text-sm text-rose-200"
            role="alert"
          >
            密码恢复链接无效或已过期，请重新发起恢复流程。
          </p>
        ) : null}

        {recoverySessionRequired ? (
          <p
            className="mt-6 rounded-xl border border-rose-300/20 bg-rose-300/10 px-4 py-3 text-sm text-rose-200"
            role="alert"
          >
            需要有效的密码恢复 Session。请从最新的恢复邮件重新进入。
          </p>
        ) : null}

        {passwordUpdated ? (
          <p
            className="mt-6 rounded-xl border border-cyan-300/20 bg-cyan-300/10 px-4 py-3 text-sm text-cyan-100"
            role="status"
          >
            密码已更新，请使用新密码登录。
          </p>
        ) : null}

        <LoginForm />
      </section>
    </main>
  );
}
