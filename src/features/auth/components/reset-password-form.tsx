"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { updatePassword } from "@/features/auth/actions";
import type { PasswordActionState } from "@/features/auth/types";

const initialState: PasswordActionState = { status: "idle", message: "" };

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      className="h-12 w-full rounded-xl bg-cyan-300 font-medium text-zinc-950 transition hover:bg-cyan-200 disabled:cursor-wait disabled:opacity-60"
      disabled={pending}
      type="submit"
    >
      {pending ? "正在更新…" : "保存新密码"}
    </button>
  );
}

export function ResetPasswordForm() {
  const [state, formAction] = useActionState(updatePassword, initialState);

  return (
    <form action={formAction} className="mt-8 space-y-5">
      <div>
        <label className="block text-sm text-zinc-300" htmlFor="password">
          新密码
        </label>
        <input
          autoComplete="new-password"
          className="mt-2 h-12 w-full rounded-xl border border-white/10 bg-black/20 px-4 text-white outline-none transition focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/10"
          id="password"
          minLength={8}
          name="password"
          required
          type="password"
        />
      </div>

      <div>
        <label
          className="block text-sm text-zinc-300"
          htmlFor="passwordConfirmation"
        >
          确认新密码
        </label>
        <input
          autoComplete="new-password"
          className="mt-2 h-12 w-full rounded-xl border border-white/10 bg-black/20 px-4 text-white outline-none transition focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/10"
          id="passwordConfirmation"
          minLength={8}
          name="passwordConfirmation"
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
