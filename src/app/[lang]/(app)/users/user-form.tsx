"use client";

import { useActionState } from "react";
import { saveUser } from "@/app/actions/users";
import { PasswordInput, SubmitButton, useFields, useFormFocus } from "@/components/client";
import { ButtonLink, Field, FormMessage, inputClass } from "@/components/ui";
import type { Role } from "@/db/schema";
import { PASSWORD_MIN_LENGTH, USERNAME_HTML_PATTERN } from "@/lib/auth/constants";
import type { PublicUser } from "@/lib/data/admin";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";

// Local copy so the DB schema (and Drizzle) never ends up in the browser bundle.
const ROLES = ["admin", "tech", "viewer"] as const satisfies readonly Role[];

export function UserForm({
  lang,
  d,
  initial,
}: {
  lang: Locale;
  d: Pick<Dictionary, "auth" | "users" | "roles" | "common" | "errors">;
  initial?: PublicUser;
}) {
  const [state, action] = useActionState(saveUser, undefined);
  const focusRef = useFormFocus(state);
  const { fieldProps, fieldId } = useFields();
  const t = d.users;
  const err = state?.errors ?? {};
  const v = (k: "username" | "name" | "role") =>
    state?.values?.[k] ?? (initial ? initial[k] : undefined);
  const activeDefault = state?.values
    ? state.values.active === "on"
    : (initial?.active ?? true);
  // Same hints and limits as the sign-up form and the server's schema,
  // so an admin learns the rules before submitting, not after.
  const tooShort = d.errors.passwordTooShort.replace("{n}", String(PASSWORD_MIN_LENGTH));
  const passwordHelp = initial ? `${t.passwordKeep} ${tooShort}` : tooShort;

  return (
    <form ref={focusRef} action={action} className="grid max-w-xl gap-4">
      <input type="hidden" name="lang" value={lang} />
      {initial && <input type="hidden" name="recordId" value={initial.id} />}
      <FormMessage message={state?.message} />
      <Field label={t.username} name="username" id={fieldId("username")} error={err.username} help={d.auth.usernameHelp}>
        <input {...fieldProps("username", err.username, d.auth.usernameHelp)} required autoComplete="off" autoCapitalize="none" pattern={USERNAME_HTML_PATTERN} defaultValue={v("username")} className={inputClass} />
      </Field>
      <Field label={t.name} name="name" id={fieldId("name")} error={err.name}>
        <input {...fieldProps("name", err.name)} required maxLength={100} defaultValue={v("name")} className={inputClass} />
      </Field>
      <Field label={t.role} name="role" id={fieldId("role")} error={err.role}>
        <select {...fieldProps("role", err.role)} defaultValue={v("role") ?? "viewer"} className={inputClass}>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {d.roles[r]}
            </option>
          ))}
        </select>
      </Field>
      <Field
        label={t.password}
        name="password" id={fieldId("password")}
        error={err.password}
        help={passwordHelp}
      >
        <PasswordInput
          {...fieldProps("password", err.password, passwordHelp)}
          autoComplete="new-password"
          required={!initial}
          minLength={PASSWORD_MIN_LENGTH}
          maxLength={200}
          showLabel={d.auth.showPassword}
          hideLabel={d.auth.hidePassword}
        />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="active" defaultChecked={activeDefault} className="size-4" />
        {t.active}
      </label>
      <div className="flex gap-2">
        <SubmitButton label={d.common.save} pendingLabel={d.common.saving} />
        <ButtonLink href={`/${lang}/users`}>{d.common.cancel}</ButtonLink>
      </div>
    </form>
  );
}
