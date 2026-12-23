"use client";

import { useActionState } from "react";
import { changePassword } from "@/app/actions/account";
import { PasswordInput, SubmitButton, useFields, useFormFocus } from "@/components/client";
import { Field, FormMessage, FormNotice } from "@/components/ui";
import { PASSWORD_MIN_LENGTH } from "@/lib/auth/constants";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";

export function ChangePasswordForm({
  lang,
  username,
  d,
}: {
  lang: Locale;
  username: string;
  d: Pick<Dictionary, "auth" | "errors" | "common">;
}) {
  // React resets the (uncontrolled) inputs after each submission.
  const [state, action] = useActionState(changePassword, undefined);
  const focusRef = useFormFocus(state);
  const { fieldProps, fieldId } = useFields();
  const t = d.auth;
  const err = state?.errors ?? {};
  const help = d.errors.passwordTooShort.replace("{n}", String(PASSWORD_MIN_LENGTH));

  return (
    <form ref={focusRef} action={action} className="grid gap-4">
      <input type="hidden" name="lang" value={lang} />
      <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
      <FormNotice message={state?.notice} />
      <FormMessage message={state?.message} />
      <Field label={t.currentPassword} name="currentPassword" id={fieldId("currentPassword")} error={err.currentPassword}>
        <PasswordInput
          {...fieldProps("currentPassword", err.currentPassword)}
          required
          autoComplete="current-password"
          showLabel={t.showPassword}
          hideLabel={t.hidePassword}
        />
      </Field>
      <Field label={t.newPassword} name="password" id={fieldId("password")} error={err.password} help={help}>
        <PasswordInput
          {...fieldProps("password", err.password, help)}
          required
          minLength={PASSWORD_MIN_LENGTH}
          autoComplete="new-password"
          showLabel={t.showPassword}
          hideLabel={t.hidePassword}
        />
      </Field>
      <div>
        <SubmitButton label={t.changePassword} pendingLabel={d.common.saving} />
      </div>
    </form>
  );
}
