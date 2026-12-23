"use client";

import { useActionState } from "react";
import { signup } from "@/app/actions/account";
import { PasswordInput, SubmitButton, useFields, useFormFocus } from "@/components/client";
import { Field, FormMessage, FormNotice, inputClass } from "@/components/ui";
import { PASSWORD_MIN_LENGTH, USERNAME_HTML_PATTERN } from "@/lib/auth/constants";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";

export function SignupForm({ lang, d }: { lang: Locale; d: Pick<Dictionary, "auth" | "users" | "errors" | "common"> }) {
  const [state, action] = useActionState(signup, undefined);
  const focusRef = useFormFocus(state);
  const { fieldProps, fieldId } = useFields();
  if (state?.notice) {
    return (
      <div ref={focusRef}>
        <FormNotice message={state.notice} />
      </div>
    );
  }

  const t = d.auth;
  const err = state?.errors ?? {};
  const tooShort = d.errors.passwordTooShort.replace("{n}", String(PASSWORD_MIN_LENGTH));
  return (
    <form ref={focusRef} action={action} className="flex flex-col gap-4">
      <input type="hidden" name="lang" value={lang} />
      <p className="text-sm text-neutral-600">{t.signupHelp}</p>
      <FormMessage message={state?.message} />
      <Field label={d.users.name} name="name" id={fieldId("name")} error={err.name}>
        <input {...fieldProps("name", err.name)} required autoComplete="name" maxLength={100} defaultValue={state?.values?.name} className={inputClass} />
      </Field>
      <Field label={t.username} name="username" id={fieldId("username")} error={err.username} help={t.usernameHelp}>
        <input
          {...fieldProps("username", err.username, t.usernameHelp)}
          required
          autoComplete="username"
          autoCapitalize="none"
          pattern={USERNAME_HTML_PATTERN}
          defaultValue={state?.values?.username}
          className={inputClass}
        />
      </Field>
      <Field label={t.password} name="password" id={fieldId("password")} error={err.password} help={tooShort}>
        <PasswordInput
          {...fieldProps("password", err.password, tooShort)}
          required
          minLength={PASSWORD_MIN_LENGTH}
          autoComplete="new-password"
          showLabel={t.showPassword}
          hideLabel={t.hidePassword}
        />
      </Field>
      <SubmitButton label={t.signupSubmit} pendingLabel={d.common.saving} />
    </form>
  );
}
