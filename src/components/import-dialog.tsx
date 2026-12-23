"use client";

import { CircleCheck, CirclePlus, Copy, TriangleAlert, Upload, X } from "lucide-react";
import { useActionState, useEffect, useId, useRef, useState, useTransition } from "react";
import {
  commitImport,
  previewImport,
  type CommitResult,
  type ImportPreview,
  type PreviewState,
} from "@/app/actions/import";
import { chunkBySize, fmt, MAX_COMMIT_BYTES, MAX_IMPORT_BYTES, type RowStatus } from "@/lib/import/shared";
import type { ImportKind } from "@/lib/spreadsheet-columns";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { SubmitButton } from "./client";
import { buttonStyles, FormMessage, iconButtonStyles } from "./ui";

type T = Dictionary["import"];

/**
 * "Import" button + native <dialog>. showModal() gives us, for free: focus
 * moved into the dialog, the page behind made inert, Esc to close, a
 * ::backdrop, and correct screen-reader semantics.
 */
export function ImportDialog({
  kind,
  lang,
  t,
  cancelLabel,
}: {
  kind: ImportKind;
  lang: Locale;
  t: T;
  cancelLabel: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // Bumped on close -> the flow remounts, so reopening starts from scratch.
  const [session, setSession] = useState(0);

  return (
    <>
      <button type="button" className={buttonStyles.secondary} onClick={() => dialogRef.current?.showModal()}>
        <Upload aria-hidden />
        {t.button}
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onClose={() => setSession((s) => s + 1)}
        className="m-auto max-h-[calc(100dvh-2rem-2*max(var(--safe-t),var(--safe-b)))] max-w-[calc(100vw-2rem-2*max(var(--safe-l),var(--safe-r)))] overflow-hidden rounded-2xl border border-neutral-200 bg-white p-0 text-neutral-900 shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm"
      >
        <ImportFlow
          key={session}
          kind={kind}
          lang={lang}
          t={t}
          cancelLabel={cancelLabel}
          titleId={titleId}
          onClose={() => dialogRef.current?.close()}
        />
      </dialog>
    </>
  );
}

type FlowProps = {
  kind: ImportKind;
  lang: Locale;
  t: T;
  cancelLabel: string;
  titleId: string;
  onClose: () => void;
};

function ImportFlow(props: FlowProps) {
  const { kind, lang, t, cancelLabel, titleId, onClose } = props;
  const [state, previewAction] = useActionState<PreviewState, FormData>(previewImport, null);
  // "Another file" hides the current preview without needing to reset the action state.
  const [dismissed, setDismissed] = useState<string | null>(null);
  const title = kind === "equipment" ? t.titleEquipment : t.titleServices;

  if (state?.ok && state.previewId !== dismissed) {
    return (
      <PreviewStep
        key={state.previewId}
        {...props}
        title={title}
        preview={state}
        onOtherFile={() => setDismissed(state.previewId)}
      />
    );
  }

  return (
    <form action={previewAction} className="flex w-[34rem] max-w-full flex-col">
      <DialogHeader title={title} titleId={titleId} onClose={onClose} closeLabel={t.close} />
      <div className="space-y-4 px-6 py-5">
        <input type="hidden" name="lang" value={lang} />
        <input type="hidden" name="kind" value={kind} />
        <p className="text-sm text-neutral-600">{t.help}</p>
        <div>
          <label htmlFor={`${titleId}-file`} className="mb-1 block text-sm font-medium text-neutral-800">
            {t.file}
          </label>
          <input
            id={`${titleId}-file`}
            name="file"
            type="file"
            required
            accept=".xlsx,.xlsm,.csv"
            // Check the size before uploading: bigger bodies are rejected by
            // Next before our action even runs, with a less friendly error.
            onChange={(e) => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.setCustomValidity(file && file.size > MAX_IMPORT_BYTES ? t.errTooLarge : "");
              e.currentTarget.reportValidity();
            }}
            className="block w-full text-sm text-neutral-700 file:mr-3 file:rounded-lg file:border file:border-neutral-200 file:bg-neutral-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-neutral-800 hover:file:bg-neutral-100"
          />
        </div>
        {state && !state.ok && <FormMessage message={state.message} />}
      </div>
      <DialogFooter>
        <button type="button" className={buttonStyles.ghost} onClick={onClose}>
          {cancelLabel}
        </button>
        <SubmitButton label={t.check} pendingLabel={t.checking} />
      </DialogFooter>
    </form>
  );
}

const statusUi: Record<RowStatus, { badge: string; Icon: typeof CirclePlus }> = {
  new: { badge: "bg-green-50 text-green-800 ring-green-200", Icon: CirclePlus },
  duplicate: { badge: "bg-amber-50 text-amber-900 ring-amber-200", Icon: Copy },
  invalid: { badge: "bg-red-50 text-red-800 ring-red-200", Icon: TriangleAlert },
};

function StatusPill({ status, t, count }: { status: RowStatus; t: T; count?: number }) {
  const { badge, Icon } = statusUi[status];
  const label =
    count === undefined
      ? { new: t.statusNew, duplicate: t.statusDuplicate, invalid: t.statusInvalid }[status]
      : `${count} ${{ new: t.summaryNew, duplicate: t.summaryDuplicate, invalid: t.summaryInvalid }[status]}`;
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${badge}`}
    >
      <Icon aria-hidden className="size-3.5" />
      {label}
    </span>
  );
}

function PreviewStep({
  lang,
  t,
  cancelLabel,
  titleId,
  title,
  preview,
  onClose,
  onOtherFile,
}: FlowProps & { title: string; preview: ImportPreview; onOtherFile: () => void }) {
  const rows: ImportPreview["rows"] = preview.rows;
  // Only new rows can be picked: duplicates and errors are listed, not selectable.
  const [selected, setSelected] = useState<Set<number>>(
    () => new Set(rows.filter((r) => r.status === "new").map((r) => r.line)),
  );
  const [result, setResult] = useState<CommitResult | null>(null);
  const [pending, startTransition] = useTransition();
  const selectAllRef = useRef<HTMLInputElement>(null);

  const selectable = rows.filter((r) => r.status === "new");
  const count = (s: RowStatus) => rows.filter((r) => r.status === s).length;
  const allSelected = selectable.length > 0 && selectable.every((r) => selected.has(r.line));
  const someSelected = selectable.some((r) => selected.has(r.line));

  // "indeterminate" is a DOM property only (no HTML attribute), so set it imperatively.
  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = someSelected && !allSelected;
  }, [someSelected, allSelected]);

  const toggle = (line: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(line)) next.delete(line);
      else next.add(line);
      return next;
    });

  const confirm = () =>
    startTransition(async () => {
      const chosen = rows.filter((r) => r.data && selected.has(r.line)).map((r) => r.data);
      // Batches stay under the Server Action body limit (see MAX_COMMIT_BYTES).
      // Each batch is its own transaction; that's safe because the server skips
      // rows that already exist, so re-running after a failure adds only the rest.
      let inserted = 0;
      let skipped = 0;
      for (const batch of chunkBySize(chosen, MAX_COMMIT_BYTES)) {
        const fd = new FormData();
        fd.set("lang", lang);
        fd.set("kind", preview.kind);
        fd.set("rows", JSON.stringify(batch));
        let res: CommitResult;
        try {
          res = await commitImport(fd); // the server re-validates everything
        } catch {
          res = { ok: false, message: "" }; // network drop or server crash
        }
        if (!res.ok) {
          // A failure after earlier batches succeeded: say what was saved.
          const message =
            inserted > 0 || !res.message ? fmt(t.errCommitFailed, { n: inserted }) : res.message;
          setResult({ ok: false, message });
          return;
        }
        inserted += res.inserted;
        skipped += res.skipped;
      }
      setResult({ ok: true, inserted, skipped });
    });

  if (result?.ok) {
    return (
      <div className="flex w-[34rem] max-w-full flex-col">
        <DialogHeader title={title} titleId={titleId} onClose={onClose} closeLabel={t.close} />
        <div className="flex items-start gap-3 px-6 py-6" role="status">
          <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-green-800" />
          <div className="space-y-1 text-sm">
            <p className="font-medium">{fmt(t.done, { n: result.inserted })}</p>
            {result.skipped > 0 && <p className="text-neutral-600">{fmt(t.skipped, { n: result.skipped })}</p>}
          </div>
        </div>
        <DialogFooter>
          <button type="button" className={buttonStyles.primary} onClick={onClose} autoFocus>
            {t.close}
          </button>
        </DialogFooter>
      </div>
    );
  }

  return (
    <div className="flex max-h-[calc(100dvh-2rem-2*max(var(--safe-t),var(--safe-b)))] w-[72rem] max-w-full flex-col">
      <DialogHeader title={title} titleId={titleId} onClose={onClose} closeLabel={t.close} subtitle={preview.fileName} />

      <div className="flex flex-wrap items-center gap-2 border-b border-neutral-100 px-6 py-3">
        <StatusPill status="new" t={t} count={count("new")} />
        <StatusPill status="duplicate" t={t} count={count("duplicate")} />
        <StatusPill status="invalid" t={t} count={count("invalid")} />
        <span className="ml-auto text-sm text-neutral-600">
          {selected.size} {t.selected}
        </span>
        {count("duplicate") > 0 && <p className="w-full text-xs text-neutral-500">{t.duplicateHint}</p>}
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 z-10 bg-neutral-50">
            <tr className="text-xs font-medium uppercase tracking-wide text-neutral-500">
              <th className="w-10 border-b border-neutral-200 px-4 py-2.5">
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  aria-label={t.selectAll}
                  checked={allSelected}
                  disabled={selectable.length === 0}
                  onChange={() =>
                    setSelected(allSelected ? new Set() : new Set(selectable.map((r) => r.line)))
                  }
                  className="size-4 accent-brand-700"
                />
              </th>
              <th className="whitespace-nowrap border-b border-neutral-200 px-3 py-2.5">{t.line}</th>
              <th className="whitespace-nowrap border-b border-neutral-200 px-3 py-2.5">{t.result}</th>
              {preview.columns.map((c) => (
                <th key={c.key} className="whitespace-nowrap border-b border-neutral-200 px-3 py-2.5">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const disabled = r.status !== "new";
              return (
                <tr
                  key={r.line}
                  // Row click is a mouse convenience; the checkbox stays the real control.
                  onClick={disabled ? undefined : () => toggle(r.line)}
                  className={`border-b border-neutral-100 align-top ${
                    disabled
                      ? `text-neutral-500 ${r.status === "invalid" ? "bg-red-50/40" : "bg-amber-50/40"}`
                      : "cursor-pointer hover:bg-neutral-50"
                  }`}
                >
                  <td className="px-4 py-2.5">
                    <input
                      type="checkbox"
                      aria-label={fmt(t.selectRow, { line: r.line })}
                      checked={selected.has(r.line)}
                      disabled={disabled}
                      onClick={(e) => e.stopPropagation()}
                      onChange={() => toggle(r.line)}
                      className="size-4 accent-brand-700"
                    />
                  </td>
                  <td className="px-3 py-2.5 tabular-nums text-neutral-500">{r.line}</td>
                  <td className="min-w-[14rem] px-3 py-2.5">
                    <StatusPill status={r.status} t={t} />
                    {r.messages.length > 0 && (
                      <ul className="mt-1 max-w-[20rem] space-y-0.5 text-xs text-neutral-600">
                        {r.messages.map((m) => (
                          <li key={m}>{m}</li>
                        ))}
                      </ul>
                    )}
                  </td>
                  {preview.columns.map((c) => (
                    <td key={c.key} className="max-w-[14rem] truncate px-3 py-2.5" title={r.cells[c.key]}>
                      {r.cells[c.key] ?? ""}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {result && !result.ok && (
        <div className="px-6 pt-3">
          <FormMessage message={result.message} />
        </div>
      )}
      <DialogFooter>
        <button type="button" className={`${buttonStyles.ghost} mr-auto`} onClick={onOtherFile}>
          {t.otherFile}
        </button>
        <button type="button" className={buttonStyles.ghost} onClick={onClose}>
          {cancelLabel}
        </button>
        <button
          type="button"
          className={buttonStyles.primary}
          disabled={pending || selected.size === 0}
          onClick={confirm}
        >
          {pending ? t.adding : fmt(t.confirm, { n: selected.size })}
        </button>
      </DialogFooter>
    </div>
  );
}

function DialogHeader({
  title,
  subtitle,
  titleId,
  closeLabel,
  onClose,
}: {
  title: string;
  subtitle?: string;
  titleId: string;
  closeLabel: string;
  onClose: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-neutral-200 px-6 py-4">
      <div className="min-w-0">
        <h2 id={titleId} className="text-lg font-semibold tracking-tight">
          {title}
        </h2>
        {subtitle && <p className="truncate text-sm text-neutral-500">{subtitle}</p>}
      </div>
      <button type="button" aria-label={closeLabel} title={closeLabel} className={iconButtonStyles.ghost} onClick={onClose}>
        <X aria-hidden />
      </button>
    </div>
  );
}

function DialogFooter({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-neutral-200 bg-neutral-50 px-6 py-4">
      {children}
    </div>
  );
}
