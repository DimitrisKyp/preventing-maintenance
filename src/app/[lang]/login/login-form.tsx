"use client";

import { useActionState } from "react";
import { login } from "@/app/actions/auth";
import { PasswordInput, SubmitButton } from "@/components/client";
import { Field, FormMessage, inputClass } from "@/components/ui";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";

export function LoginForm({ lang, t }: { lang: Locale; t: Dictionary["auth"] }) {
  // useActionState: the Server Action return value becomes `state`.
  const [state, action] = useActionState(login, undefined);

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="lang" value={lang} />
      <FormMessage message={state?.message} />
      <Field label={t.username} name="username">
        <input
          id="username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          required
          defaultValue={state?.values?.username}
          className={inputClass}
        />
      </Field>
      <Field label={t.password} name="password">
        <PasswordInput
          id="password"
          name="password"
          autoComplete="current-password"
          required
          showLabel={t.showPassword}
          hideLabel={t.hidePassword}
        />
      </Field>
      <SubmitButton label={t.submit} pendingLabel={t.submitting} />
    </form>
  );
}
