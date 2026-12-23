"use client";

import { useActionState } from "react";
import { saveUser } from "@/app/actions/users";
import { PasswordInput, SubmitButton, useFields } from "@/components/client";
import { ButtonLink, Field, FormMessage, inputClass } from "@/components/ui";
import type { Role } from "@/db/schema";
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
  d: Pick<Dictionary, "auth" | "users" | "roles" | "common">;
  initial?: PublicUser;
}) {
  const [state, action] = useActionState(saveUser, undefined);
  const { fieldProps, fieldId } = useFields();
  const t = d.users;
  const err = state?.errors ?? {};
  const v = (k: "username" | "name" | "role") =>
    state?.values?.[k] ?? (initial ? initial[k] : undefined);
  const activeDefault = state?.values
    ? state.values.active === "on"
    : (initial?.active ?? true);

  return (
    <form action={action} className="grid max-w-xl gap-4">
      <input type="hidden" name="lang" value={lang} />
      {initial && <input type="hidden" name="recordId" value={initial.id} />}
      <FormMessage message={state?.message} />
      <Field label={t.username} name="username" id={fieldId("username")} error={err.username}>
        <input {...fieldProps("username", err.username)} required autoComplete="off" autoCapitalize="none" pattern="[a-zA-Z0-9._\-]{3,32}" defaultValue={v("username")} className={inputClass} />
      </Field>
      <Field label={t.name} name="name" id={fieldId("name")} error={err.name}>
        <input {...fieldProps("name", err.name)} required defaultValue={v("name")} className={inputClass} />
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
        help={initial ? t.passwordKeep : undefined}
      >
        <PasswordInput
          {...fieldProps("password", err.password, initial ? t.passwordKeep : undefined)}
          autoComplete="new-password"
          required={!initial}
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
