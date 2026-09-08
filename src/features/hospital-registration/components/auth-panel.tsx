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
      <section className="w-full rounded-md border border-line bg-soft p-7 shadow-sm  backdrop-blur-xl">
        <div className="mb-7 grid size-12 place-items-center rounded-md bg-accent/10 text-xl text-accent ring-1 ring-accent/30">✦</div>
        <p className="text-sm font-medium text-accent">安全访问</p>
        <h1 className="mt-2 text-2xl font-semibold text-ink">登录医院挂号中心</h1>
        <p className="mt-3 text-sm leading-6 text-muted">输入邮箱，我们会发送一次性登录链接。登录后只能访问属于你的数据。</p>
        <form className="mt-7 space-y-4" onSubmit={handleSubmit}>
          <label className="block text-sm text-ink" htmlFor="email">邮箱地址</label>
          <input
            className="h-12 w-full rounded-sm border border-line bg-soft px-4 text-ink outline-none transition placeholder:text-muted focus:border-accent/30 focus:ring-2 focus:ring-accent/30"
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            required
          />
          <button className="h-12 w-full rounded-sm bg-gold font-medium text-ink transition hover:bg-gold disabled:cursor-not-allowed disabled:opacity-60" disabled={isSending} type="submit">
            {isSending ? "正在发送…" : "发送登录链接"}
          </button>
        </form>
        {message ? <p className="mt-4 text-sm text-ink" role="status">{message}</p> : null}
      </section>
    </div>
  );
}
