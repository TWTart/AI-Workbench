"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { login } from "@/features/auth/actions";
import type { LoginActionState } from "@/features/auth/types";

const initialState: LoginActionState = { status: "idle", message: "" };

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      className="h-12 w-full rounded-sm bg-gold font-medium text-ink transition hover:bg-gold disabled:cursor-wait disabled:opacity-60"
      disabled={pending}
      type="submit"
    >
      {pending ? "正在验证…" : "登录工作台"}
    </button>
  );
}

export function LoginForm() {
  const [state, formAction] = useActionState(login, initialState);

  return (
    <form action={formAction} className="mt-8 space-y-5">
      <div>
        <label className="block text-sm text-ink" htmlFor="email">
          邮箱
        </label>
        <input
          autoComplete="email"
          className="mt-2 h-12 w-full rounded-sm border border-line bg-soft px-4 text-ink outline-none transition placeholder:text-muted focus:border-accent/30 focus:ring-2 focus:ring-accent/30"
          id="email"
          name="email"
          placeholder="name@example.com"
          required
          type="email"
        />
      </div>

      <div>
        <div className="flex items-center justify-between gap-4">
          <label className="block text-sm text-ink" htmlFor="password">
            密码
          </label>
          <Link
            className="text-sm text-accent transition hover:text-accent"
            href="/forgot-password"
          >
            忘记密码？
          </Link>
        </div>
        <input
          autoComplete="current-password"
          className="mt-2 h-12 w-full rounded-sm border border-line bg-soft px-4 text-ink outline-none transition placeholder:text-muted focus:border-accent/30 focus:ring-2 focus:ring-accent/30"
          id="password"
          name="password"
          required
          type="password"
        />
      </div>

      <SubmitButton />

      {state.status === "error" ? (
        <p
          className="rounded-sm border border-negative/30 bg-negative/10 px-4 py-3 text-sm text-negative"
          role="alert"
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
