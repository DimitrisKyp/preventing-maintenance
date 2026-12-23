"use client";

import { Eye, EyeOff, Trash2 } from "lucide-react";
import { useActionState, useId, useState, type ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/lib/forms";
import { buttonStyles, fieldProps as baseFieldProps, FormMessage, iconButtonStyles, inputClass } from "./ui";

/**
 * Per-form field ids. Use instead of importing fieldProps directly:
 *   const { fieldProps, fieldId } = useFields();
 *   <Field name="x" id={fieldId("x")}><input {...fieldProps("x", err.x)} /></Field>
 * useId() makes them unique even when Next keeps another page with the same
 * field names mounted (hidden) in the DOM.
 */
export function useFields() {
  const prefix = useId();
  const fieldId = (name: string) => `${prefix}${name}`;
  return {
    fieldId,
    fieldProps: (name: string, error?: string, help?: string) =>
      baseFieldProps(name, error, help, fieldId(name)),
  };
}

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

/** Text field that suggests existing values; any other text is allowed. */
export function SuggestInput({
  suggestions,
  ...props
}: Omit<ComponentProps<"input">, "list" | "className"> & { suggestions: string[] }) {
  // useId, not a fixed id: Next keeps recently visited pages hidden in the
  // DOM, and a repeated id would show another page's suggestions.
  const listId = useId();
  return (
    <>
      <input {...props} list={listId} autoComplete="off" className={inputClass} />
      <datalist id={listId}>
        {suggestions.map((value) => (
          <option key={value} value={value} />
        ))}
      </datalist>
    </>
  );
}

/** Password field with a show/hide button. Always starts hidden. */
export function PasswordInput({
  showLabel,
  hideLabel,
  ...props
}: Omit<ComponentProps<"input">, "type" | "className"> & { showLabel: string; hideLabel: string }) {
  const [visible, setVisible] = useState(false);
  const label = visible ? hideLabel : showLabel;
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="relative">
      <input
        {...props}
        type={visible ? "text" : "password"}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        // Edge draws its own reveal icon; hide it so there is only one.
        className={`${inputClass} pr-10 [&::-ms-reveal]:hidden`}
      />
      <button
        type="button"
        aria-label={label}
        title={label}
        onClick={() => setVisible((shown) => !shown)}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-neutral-500 hover:text-neutral-900"
      >
        <Icon aria-hidden className="size-4" />
      </button>
    </div>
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
