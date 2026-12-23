"use client";

import { Eye, EyeOff, Trash2 } from "lucide-react";
import { useActionState, useCallback, useEffect, useId, useRef, useState, type ComponentProps } from "react";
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

/**
 * Moves keyboard focus after a Server Action answers, so keyboard and
 * screen-reader users land on the result instead of the button they pressed
 * (which may have disappeared):
 *   1. the first invalid field (its error is read via aria-describedby), else
 *   2. an element marked `data-focus-after-submit` (FormMessage, FormNotice,
 *      a freshly created link...).
 * Usage: `const focusRef = useFormFocus(state);` then `ref={focusRef}` on the
 * <form>, or on a wrapper when the form is replaced by a success message.
 * Searching inside that element only matters: Next may keep other pages,
 * with their own alerts, mounted but hidden.
 */
export function useFormFocus(state: unknown) {
  const root = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!state) return; // first render: no submit yet, leave focus alone
    const el = root.current;
    const target =
      el?.querySelector<HTMLElement>('[aria-invalid="true"]') ??
      el?.querySelector<HTMLElement>("[data-focus-after-submit]");
    target?.focus();
  }, [state]); // a new state object per submit, even with the same message
  // A callback ref typed for any HTMLElement fits <form>, <div>, ...
  return useCallback((node: HTMLElement | null) => {
    root.current = node;
  }, []);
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
  const focusRef = useFormFocus(state);
  return (
    <form
      ref={focusRef}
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
