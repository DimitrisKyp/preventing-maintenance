import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import type { ServiceStatus } from "@/lib/maintenance";

// Small presentational building blocks (Server Components, no client JS).

export function PageHeader({
  title,
  actions,
}: {
  title: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

const buttonBase =
  "inline-flex items-center justify-center gap-1 rounded-md px-3 py-2 text-sm font-medium transition-colors disabled:opacity-50";
export const buttonStyles = {
  primary: `${buttonBase} bg-blue-700 text-white hover:bg-blue-800`,
  secondary: `${buttonBase} border border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-100`,
  danger: `${buttonBase} border border-red-300 bg-white text-red-700 hover:bg-red-50`,
};

export function ButtonLink({
  variant = "secondary",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: keyof typeof buttonStyles }) {
  return <Link className={`${buttonStyles[variant]} ${className}`} {...props} />;
}

export function Card({
  title,
  children,
  className = "",
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-lg border border-neutral-200 bg-white p-4 shadow-sm ${className}`}
    >
      {title && <h2 className="mb-3 text-base font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

/** Tables scroll horizontally on phones instead of breaking the layout. */
export function Table({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white shadow-sm">
      <table className="w-full text-left text-sm" aria-label={label}>
        {children}
      </table>
    </div>
  );
}
export const th =
  "whitespace-nowrap border-b border-neutral-200 bg-neutral-100 px-3 py-2 font-semibold text-neutral-700";
export const td = "border-b border-neutral-100 px-3 py-2 align-top";

export function EmptyRow({ colSpan, text }: { colSpan: number; text: string }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-3 py-8 text-center text-neutral-500">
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
        className={`inline-flex size-4 items-center justify-center rounded-full text-[10px] font-bold text-white ${s.swatch} ${status === "upcoming" ? "text-neutral-900" : ""}`}
      >
        {s.icon}
      </span>
      {label}
    </span>
  );
}

export function Field({
  label,
  name,
  error,
  help,
  children,
}: {
  label: string;
  name: string;
  error?: string;
  help?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={name} className="text-sm font-medium text-neutral-800">
        {label}
      </label>
      {children}
      {help && (
        <p id={`${name}-help`} className="text-xs text-neutral-500">
          {help}
        </p>
      )}
      {error && (
        <p id={`${name}-error`} className="text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export const inputClass =
  "w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm shadow-sm aria-[invalid=true]:border-red-500";

/** Accessible props for an input inside <Field>. */
export function fieldProps(name: string, error?: string, help?: string) {
  const describedBy = [error && `${name}-error`, help && `${name}-help`]
    .filter(Boolean)
    .join(" ");
  return {
    id: name,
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
      className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
    >
      {message}
    </p>
  );
}

export function TableSkeleton() {
  return (
    <div aria-busy="true" className="animate-pulse space-y-3">
      <div className="h-8 w-56 rounded bg-neutral-200" />
      <div className="h-64 rounded-lg bg-neutral-200" />
    </div>
  );
}
