"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const genericResult = "如该邮箱可用于此工作台，恢复邮件将很快到达。";

export function ForgotPasswordForm() {
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);

    const formData = new FormData(event.currentTarget);
    const email = formData.get("email");

    try {
      if (typeof email === "string" && email.trim() && email.length <= 320) {
        const supabase = createSupabaseBrowserClient();
        await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/auth/callback`,
        });
      }
    } catch {
      // The public response intentionally does not reveal account or provider state.
    } finally {
      setSubmitted(true);
      setPending(false);
    }
  }

  return (
    <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
      <div>
        <label className="block text-sm text-zinc-300" htmlFor="email">
          邮箱
        </label>
        <input
          autoComplete="email"
          className="mt-2 h-12 w-full rounded-xl border border-white/10 bg-black/20 px-4 text-white outline-none transition placeholder:text-zinc-600 focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/10"
          disabled={pending || submitted}
          id="email"
          name="email"
          placeholder="name@example.com"
          required
          type="email"
        />
      </div>

      <button
        className="h-12 w-full rounded-xl bg-cyan-300 font-medium text-zinc-950 transition hover:bg-cyan-200 disabled:cursor-wait disabled:opacity-60"
        disabled={pending || submitted}
        type="submit"
      >
        {pending ? "正在提交…" : "发送恢复邮件"}
      </button>

      {submitted ? (
        <p
          className="rounded-xl border border-cyan-300/20 bg-cyan-300/10 px-4 py-3 text-sm text-cyan-100"
          role="status"
        >
          {genericResult}
        </p>
      ) : null}

      <Link
        className="block text-center text-sm text-zinc-400 transition hover:text-white"
        href="/login"
      >
        返回登录
      </Link>
    </form>
  );
}
