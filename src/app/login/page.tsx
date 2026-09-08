import type { Metadata } from "next";
import { AuthScene } from "@/components/layout/auth-scene";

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
    <AuthScene>
        <p className="text-sm font-medium tracking-[0.16em] text-accent">
          旅程入口 · WELCOME BACK
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink">
          开启今日的旅程
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          登录私人账户，继续你的探索与日常。
        </p>

        {recoveryFailed ? (
          <p
            className="mt-6 rounded-sm border border-negative/30 bg-negative/10 px-4 py-3 text-sm text-negative"
            role="alert"
          >
            密码恢复链接无效或已过期，请重新发起恢复流程。
          </p>
        ) : null}

        {recoverySessionRequired ? (
          <p
            className="mt-6 rounded-sm border border-negative/30 bg-negative/10 px-4 py-3 text-sm text-negative"
            role="alert"
          >
            需要有效的密码恢复 Session。请从最新的恢复邮件重新进入。
          </p>
        ) : null}

        {passwordUpdated ? (
          <p
            className="mt-6 rounded-sm border border-accent/30 bg-accent/10 px-4 py-3 text-sm text-accent"
            role="status"
          >
            密码已更新，请使用新密码登录。
          </p>
        ) : null}

        <LoginForm />
      </AuthScene>
  );
}
