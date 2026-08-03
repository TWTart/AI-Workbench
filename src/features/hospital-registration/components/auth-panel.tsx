"use client";

import { useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database.types";

type AuthPanelProps = {
  client: SupabaseClient<Database>;
};

export function AuthPanel({ client }: AuthPanelProps) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [isSending, setIsSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSending(true);
    setMessage("");

    const { error } = await client.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/hospital-registration` },
    });

    setMessage(error ? `发送失败：${error.message}` : "登录链接已发送，请前往邮箱完成登录。 ");
    setIsSending(false);
  }

  return (
    <div className="mx-auto grid min-h-[70vh] max-w-md place-items-center px-5">
      <section className="w-full rounded-3xl border border-white/10 bg-white/[0.05] p-7 shadow-2xl shadow-black/30 backdrop-blur-xl">
        <div className="mb-7 grid size-12 place-items-center rounded-2xl bg-cyan-400/15 text-xl text-cyan-300 ring-1 ring-cyan-300/30">✦</div>
        <p className="text-sm font-medium text-cyan-300">安全访问</p>
        <h1 className="mt-2 text-2xl font-semibold text-white">登录医院挂号中心</h1>
        <p className="mt-3 text-sm leading-6 text-zinc-400">输入邮箱，我们会发送一次性登录链接。登录后只能访问属于你的数据。</p>
        <form className="mt-7 space-y-4" onSubmit={handleSubmit}>
          <label className="block text-sm text-zinc-300" htmlFor="email">邮箱地址</label>
          <input
            className="h-12 w-full rounded-xl border border-white/10 bg-black/20 px-4 text-white outline-none transition placeholder:text-zinc-600 focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/10"
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            required
          />
          <button className="h-12 w-full rounded-xl bg-cyan-300 font-medium text-zinc-950 transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:opacity-60" disabled={isSending} type="submit">
            {isSending ? "正在发送…" : "发送登录链接"}
          </button>
        </form>
        {message ? <p className="mt-4 text-sm text-zinc-300" role="status">{message}</p> : null}
      </section>
    </div>
  );
}
