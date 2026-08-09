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
      className="h-12 w-full rounded-xl bg-cyan-300 font-medium text-zinc-950 transition hover:bg-cyan-200 disabled:cursor-wait disabled:opacity-60"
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
        <label className="block text-sm text-zinc-300" htmlFor="email">
          邮箱
        </label>
        <input
          autoComplete="email"
          className="mt-2 h-12 w-full rounded-xl border border-white/10 bg-black/20 px-4 text-white outline-none transition placeholder:text-zinc-600 focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/10"
          id="email"
          name="email"
          placeholder="name@example.com"
          required
          type="email"
        />
      </div>

      <div>
        <div className="flex items-center justify-between gap-4">
          <label className="block text-sm text-zinc-300" htmlFor="password">
            密码
          </label>
          <Link
            className="text-sm text-cyan-300 transition hover:text-cyan-200"
            href="/forgot-password"
          >
            忘记密码？
          </Link>
        </div>
        <input
          autoComplete="current-password"
          className="mt-2 h-12 w-full rounded-xl border border-white/10 bg-black/20 px-4 text-white outline-none transition placeholder:text-zinc-600 focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/10"
          id="password"
          name="password"
          required
          type="password"
        />
      </div>

      <SubmitButton />

      {state.status === "error" ? (
        <p
          className="rounded-xl border border-rose-300/20 bg-rose-300/10 px-4 py-3 text-sm text-rose-200"
          role="alert"
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
