"use client";

import { Trash2 } from "lucide-react";
import { useActionState, type ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/lib/forms";
import { buttonStyles, FormMessage, iconButtonStyles } from "./ui";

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
  iconOnly = false,
}: {
  // Unbound Server Action; context goes in `fields` as hidden inputs.
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  fields: Record<string, string | number>;
  label: string;
  confirmText: string;
  /** Trash icon only; `label` becomes the accessible name + tooltip. */
  iconOnly?: boolean;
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
      {iconOnly ? (
        <button
          type="submit"
          disabled={pending}
          aria-label={label}
          title={label}
          className={iconButtonStyles.danger}
        >
          <Trash2 aria-hidden />
        </button>
      ) : (
        <button type="submit" disabled={pending} className={buttonStyles.danger}>
          <Trash2 aria-hidden />
          {label}
        </button>
      )}
      <FormMessage message={state?.message} />
    </form>
  );
}

/**
 * A <select> that submits its form on change (progressive enhancement:
 * without JS the form's own submit button still works).
 */
export function AutoSubmitSelect(props: ComponentProps<"select">) {
  return (
    <select
      {...props}
      onChange={(e) => {
        props.onChange?.(e);
        e.currentTarget.form?.requestSubmit();
      }}
    />
  );
}
