"use client";

import { Check, Copy, Link2 } from "lucide-react";
import { useActionState, useState } from "react";
import { approveSignup, createResetLink } from "@/app/actions/users";
import { SubmitButton, useFormFocus } from "@/components/client";
import { buttonStyles, FormMessage, inputClass } from "@/components/ui";
import type { Role } from "@/db/schema";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";

// Local copy so the DB schema (and Drizzle) never ends up in the browser bundle.
const ROLES = ["viewer", "tech", "admin"] as const satisfies readonly Role[];

/** Role picker + Approve for one pending sign-up. */
export function ApproveSignup({
  lang,
  id,
  username,
  d,
}: {
  lang: Locale;
  id: number;
  username: string;
  d: Pick<Dictionary, "users" | "roles" | "common">;
}) {
  const [state, action] = useActionState(approveSignup, undefined);
  const focusRef = useFormFocus(state);
  const roleId = `role-${id}`;
  return (
    <form ref={focusRef} action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="recordId" value={id} />
      <label htmlFor={roleId} className="sr-only">
        {`${d.users.role}: ${username}`}
      </label>
      <select id={roleId} name="role" defaultValue="viewer" className={`${inputClass} w-auto`}>
        {ROLES.map((r) => (
          <option key={r} value={r}>
            {d.roles[r]}
          </option>
        ))}
      </select>
      <SubmitButton label={d.users.approve} pendingLabel={d.common.saving} />
      <FormMessage message={state?.message} />
    </form>
  );
}

/** "Create link" -> shows the one-time reset URL to copy and send. */
export function CreateResetLink({
  lang,
  id,
  hasLink,
  minutes,
  d,
}: {
  lang: Locale;
  id: number;
  hasLink: boolean;
  minutes: number;
  d: Pick<Dictionary, "users" | "common">;
}) {
  const [state, action, pending] = useActionState(createResetLink, undefined);
  const focusRef = useFormFocus(state);
  const [copied, setCopied] = useState(false);

  if (state?.path) {
    // The server sends only the path; the origin is the one in the address bar.
    const url = typeof window === "undefined" ? state.path : new URL(state.path, window.location.origin).href;
    return (
      <div ref={focusRef} className="grid w-full gap-2">
        <p className="text-sm text-neutral-600">{d.users.linkReady.replace("{n}", String(minutes))}</p>
        <div className="flex gap-2">
          <input
            readOnly
            value={url}
            data-focus-after-submit // the button just pressed is gone: land here
            aria-label={d.users.createLink}
            onFocus={(e) => e.currentTarget.select()}
            className={`${inputClass} font-mono text-xs`}
          />
          <button
            type="button"
            className={buttonStyles.secondary}
            onClick={async () => {
              await navigator.clipboard.writeText(url);
              setCopied(true);
            }}
          >
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
            <span aria-live="polite">{copied ? d.users.copied : d.users.copy}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <form ref={focusRef} action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="recordId" value={id} />
      {hasLink && <span className="text-xs text-neutral-500">{d.users.linkCreated}</span>}
      <button type="submit" disabled={pending} className={buttonStyles.primary}>
        <Link2 aria-hidden />
        {d.users.createLink}
      </button>
      <FormMessage message={state?.message} />
    </form>
  );
}
