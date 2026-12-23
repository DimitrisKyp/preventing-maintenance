"use client";

import { useActionState } from "react";
import { forgotPassword } from "@/app/actions/account";
import { SubmitButton, useFields } from "@/components/client";
import { Field, FormNotice, inputClass } from "@/components/ui";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";

export function ForgotForm({ lang, t, sending }: { lang: Locale; t: Dictionary["auth"]; sending: string }) {
  const [state, action] = useActionState(forgotPassword, undefined);
  const { fieldProps, fieldId } = useFields();
  if (state?.notice) return <FormNotice message={state.notice} />;

  const error = state?.errors?.username;
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="lang" value={lang} />
      <p className="text-sm text-neutral-600">{t.forgotHelp}</p>
      <Field label={t.username} name="username" id={fieldId("username")} error={error}>
        <input {...fieldProps("username", error)} required autoComplete="username" autoCapitalize="none" className={inputClass} />
      </Field>
      <SubmitButton label={t.forgotSubmit} pendingLabel={sending} />
    </form>
  );
}
