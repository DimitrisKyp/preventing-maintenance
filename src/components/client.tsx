"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/lib/forms";
import { buttonStyles, FormMessage } from "./ui";

/** Disables itself while the parent form's Server Action is running. */
export function SubmitButton({
  label,
  pendingLabel,
  variant = "primary",
}: {
  label: string;
  pendingLabel: string;
  variant?: keyof typeof buttonStyles;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonStyles[variant]}>
      {pending ? pendingLabel : label}
    </button>
  );
}

/** A small form that asks for confirmation, then calls a Server Action. */
export function DeleteButton({
  action,
  fields,
  label,
  confirmText,
}: {
  // Unbound Server Action; context goes in `fields` as hidden inputs.
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  fields: Record<string, string | number>;
  label: string;
  confirmText: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!confirm(confirmText)) e.preventDefault();
      }}
      className="inline-flex flex-col items-end gap-2"
    >
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <button type="submit" disabled={pending} className={buttonStyles.danger}>
        {label}
      </button>
      <FormMessage message={state?.message} />
    </form>
  );
}
