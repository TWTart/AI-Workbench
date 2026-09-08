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
      className="h-12 w-full rounded-sm bg-gold font-medium text-ink transition hover:bg-gold disabled:cursor-wait disabled:opacity-60"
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
        <label className="block text-sm text-ink" htmlFor="password">
          新密码
        </label>
        <input
          autoComplete="new-password"
          className="mt-2 h-12 w-full rounded-sm border border-line bg-soft px-4 text-ink outline-none transition focus:border-accent/30 focus:ring-2 focus:ring-accent/30"
          id="password"
          minLength={8}
          name="password"
          required
          type="password"
        />
      </div>

      <div>
        <label
          className="block text-sm text-ink"
          htmlFor="passwordConfirmation"
        >
          确认新密码
        </label>
        <input
          autoComplete="new-password"
          className="mt-2 h-12 w-full rounded-sm border border-line bg-soft px-4 text-ink outline-none transition focus:border-accent/30 focus:ring-2 focus:ring-accent/30"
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
          className="rounded-sm border border-negative/30 bg-negative/10 px-4 py-3 text-sm text-negative"
          role="alert"
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
