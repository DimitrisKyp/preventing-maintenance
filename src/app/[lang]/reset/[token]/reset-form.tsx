"use client";

import { useActionState } from "react";
import { resetPassword } from "@/app/actions/account";
import { PasswordInput, SubmitButton, useFields, useFormFocus } from "@/components/client";
import { Field, FormMessage, FormNotice } from "@/components/ui";
import { PASSWORD_MIN_LENGTH } from "@/lib/auth/constants";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";

export function ResetForm({
  lang,
  token,
  username,
  accountLabel,
  t,
  errors,
  saving,
}: {
  lang: Locale;
  token: string;
  username: string;
  saving: string;
  accountLabel: string;
  t: Dictionary["auth"];
  errors: Dictionary["errors"];
}) {
  const [state, action] = useActionState(resetPassword, undefined);
  const focusRef = useFormFocus(state);
  const { fieldProps, fieldId } = useFields();
  if (state?.notice) {
    return (
      <div ref={focusRef}>
        <FormNotice message={state.notice} />
      </div>
    );
  }

  const error = state?.errors?.password;
  const help = errors.passwordTooShort.replace("{n}", String(PASSWORD_MIN_LENGTH));
  return (
    <form ref={focusRef} action={action} className="flex flex-col gap-4">
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="token" value={token} />
      {/* Lets password managers save the new password for the right account. */}
      <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
      <p className="text-sm text-neutral-600">{accountLabel}</p>
      <FormMessage message={state?.message} />
      <Field label={t.newPassword} name="password" id={fieldId("password")} error={error} help={help}>
        <PasswordInput
          {...fieldProps("password", error, help)}
          required
          minLength={PASSWORD_MIN_LENGTH}
          autoComplete="new-password"
          showLabel={t.showPassword}
          hideLabel={t.hidePassword}
        />
      </Field>
      <SubmitButton label={t.resetSubmit} pendingLabel={saving} />
    </form>
  );
}
