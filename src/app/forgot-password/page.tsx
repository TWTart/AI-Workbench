import type { Metadata } from "next";
import { AuthScene } from "@/components/layout/auth-scene";

import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";

export const metadata: Metadata = {
  title: "找回密码 | AI 工作台",
  description: "通过安全恢复邮件重设 AI 工作台密码",
};

export default function ForgotPasswordPage() {
  return (
    <AuthScene>
        <p className="text-sm font-medium tracking-[0.16em] text-accent">
          PASSWORD RECOVERY
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink">
          找回密码
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          提交邮箱后，如该地址可用于此工作台，你将收到一封恢复邮件。
        </p>

        <ForgotPasswordForm />
      </AuthScene>
  );
}
