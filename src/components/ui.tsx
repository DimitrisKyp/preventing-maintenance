import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import type { ServiceStatus } from "@/lib/maintenance";

// Small presentational building blocks (Server Components, no client JS).

export function PageHeader({
  title,
  back,
  actions,
}: {
  title: ReactNode;
  /** A "back" link shown before the title, kept OUTSIDE the <h1> so the
   * heading is read (and listed in screen-reader heading menus) as text only. */
  back?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      {back ? (
        <div className="flex items-center gap-3">
          {back}
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        </div>
      ) : (
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      )}
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

// Below md, controls are at least 44px tall (comfortable touch targets).
const buttonBase =
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 min-h-11 md:min-h-0 text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0";
export const buttonStyles = {
  primary: `${buttonBase} bg-brand-700 text-white shadow-sm hover:bg-brand-800`,
  secondary: `${buttonBase} border border-neutral-200 bg-white text-neutral-800 shadow-sm hover:border-neutral-300 hover:bg-neutral-50`,
  ghost: `${buttonBase} text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900`,
  danger: `${buttonBase} border border-red-200 bg-white text-red-700 shadow-sm hover:bg-red-50`,
};

/** Square, icon-only button. Always pair with a text label (aria-label/sr-only). */
const iconBase =
  "relative inline-flex size-11 md:size-9 shrink-0 items-center justify-center rounded-lg transition-colors [&_svg]:size-4";
export const iconButtonStyles = {
  secondary: `${iconBase} border border-neutral-200 bg-white text-neutral-700 shadow-sm hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-900`,
  ghost: `${iconBase} text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900`,
  danger: `${iconBase} border border-red-200 bg-white text-red-700 shadow-sm hover:bg-red-50`,
};

export function ButtonLink({
  variant = "secondary",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: keyof typeof buttonStyles }) {
  return <Link className={`${buttonStyles[variant]} ${className}`} {...props} />;
}

/**
 * Icon-only link (e.g. Edit). The label is announced by screen readers and
 * shown as a tooltip, so the icon is never the only way to know what it does.
 * `relative z-10` keeps it clickable above a stretched row link.
 */
export function IconLink({
  label,
  children,
  variant = "ghost",
  className = "",
  ...props
}: Omit<ComponentProps<typeof Link>, "children" | "aria-label"> & {
  label: string;
  children: ReactNode;
  variant?: keyof typeof iconButtonStyles;
}) {
  return (
    <Link
      aria-label={label}
      title={label}
      className={`${iconButtonStyles[variant]} z-10 ${className}`}
      {...props}
    >
      {children}
    </Link>
  );
}

export function Card({
  title,
  action,
  children,
  className = "",
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-xl border border-neutral-200 bg-white p-5 shadow-sm ${className}`}
    >
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          {title && <h2 className="text-base font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/**
 * On phones each row becomes a compact two-line item: mark the <td>s (with role="cell") to keep
 * with `data-m` (see .stack-table in globals.css); the others are hidden.
 */
export function Table({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="relative overflow-x-auto rounded-xl border border-neutral-200 bg-white shadow-sm">
      {/* Explicit ARIA roles on the table and on every row/cell (in the views):
          the phone layout (.stack-table) changes their CSS display, and Safari
          then drops table semantics, so VoiceOver would lose rows/headers. */}
      <table role="table" className="stack-table w-full text-left text-sm" aria-label={label}>
        {children}
      </table>
    </div>
  );
}
export const th =
  "whitespace-nowrap border-b border-neutral-200 bg-neutral-50 px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-neutral-500";
export const td = "border-b border-neutral-100 px-4 py-3 align-middle";

/*
 * Clickable rows ("stretched link"): the row keeps ONE real <Link>, and its
 * ::after pseudo-element is stretched over the whole row (the <tr> is the
 * positioned ancestor). Keyboard, screen readers, Ctrl/middle-click and
 * prefetching all keep working, with zero client JS. An onClick on <tr>
 * would lose all of that. Other controls in the row need `relative z-10`.
 */
export const rowLink =
  "relative cursor-pointer transition-colors hover:bg-neutral-50 focus-within:bg-neutral-50";
export const stretchedLink =
  "font-medium text-neutral-900 after:absolute after:inset-0 after:content-['']";

export function EmptyRow({ colSpan, text }: { colSpan: number; text: string }) {
  return (
    <tr role="row">
      <td role="cell" colSpan={colSpan} className="px-4 py-10 text-center text-neutral-500">
        {text}
      </td>
    </tr>
  );
}

// Status: colour + icon + text, so meaning never depends on colour alone.
export const statusStyle: Record<
  ServiceStatus,
  { swatch: string; badge: string; icon: string }
> = {
  overdue: {
    swatch: "bg-status-critical",
    badge: "bg-red-50 text-red-800 ring-red-200",
    icon: "!",
  },
  upcoming: {
    swatch: "bg-status-warning",
    badge: "bg-amber-50 text-amber-900 ring-amber-200",
    icon: "◷",
  },
  normal: {
    swatch: "bg-status-good",
    badge: "bg-green-50 text-green-800 ring-green-200",
    icon: "✓",
  },
  never: {
    swatch: "bg-status-none",
    badge: "bg-neutral-100 text-neutral-700 ring-neutral-200",
    icon: "–",
  },
};

export function StatusBadge({
  status,
  label,
}: {
  status: ServiceStatus;
  label: string;
}) {
  const s = statusStyle[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${s.badge}`}
    >
      <span
        aria-hidden
        className={`inline-flex size-4 items-center justify-center rounded-full text-[10px] font-bold ${s.swatch} ${status === "upcoming" ? "text-[#171717]" : "text-[#fff]"}`}
      >
        {s.icon}
      </span>
      {label}
    </span>
  );
}

// IDs: Next keeps recently visited pages mounted (hidden) in the DOM, so an id
// like "username" can exist twice, and label/aria-describedby would then point
// at the hidden page's input. Forms therefore pass a unique `id` per field,
// made with useFields() (components/client.tsx). Without it, `name` is used.
export function Field({
  label,
  name,
  id = name,
  error,
  help,
  children,
}: {
  label: string;
  name: string;
  /** The input's id; must match what fieldProps() put on the input. */
  id?: string;
  error?: string;
  help?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-neutral-800">
        {label}
      </label>
      {children}
      {help && (
        <p id={`${id}-help`} className="text-xs text-neutral-500">
          {help}
        </p>
      )}
      {error && (
        // No role="alert": after a submit, useFormFocus focuses the first
        // invalid field and its error is read from aria-describedby. Alerts
        // here would read every field's error at once.
        <p id={`${id}-error`} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

// 16px text on phones: iOS Safari zooms the page when a smaller input is focused.
export const inputClass =
  "scroll-mt-24 w-full min-h-11 md:min-h-0 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-base md:text-sm shadow-sm transition-colors hover:border-neutral-300 aria-[invalid=true]:border-red-500";

/** Accessible props for an input inside <Field>. */
export function fieldProps(name: string, error?: string, help?: string, id: string = name) {
  const describedBy = [error && `${id}-error`, help && `${id}-help`]
    .filter(Boolean)
    .join(" ");
  return {
    id,
    name,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy || undefined,
  } as const;
}

export function FormMessage({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      tabIndex={-1} // focusable from code only (useFormFocus), not with Tab
      data-focus-after-submit
      className="scroll-mt-24 focus:outline-none rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
    >
      {message}
    </p>
  );
}

/** Success counterpart of FormMessage. role="status" is announced politely. */
export function FormNotice({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p
      role="status"
      tabIndex={-1} // focusable from code only (useFormFocus), not with Tab
      data-focus-after-submit
      className="scroll-mt-24 focus:outline-none rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800"
    >
      {message}
    </p>
  );
}

export function TableSkeleton() {
  return (
    <div aria-busy="true" className="animate-pulse space-y-3">
      <div className="h-8 w-56 rounded bg-neutral-200" />
      <div className="h-64 rounded-xl bg-neutral-200" />
    </div>
  );
}
