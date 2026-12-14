import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { buttonStyles, inputClass } from "./ui";

/** Plain GET form: the query lives in the URL (?q=...), no client JS needed. */
export function SearchForm({
  q,
  t,
  hidden = {},
}: {
  q: string;
  t: Dictionary["common"];
  hidden?: Record<string, string>;
}) {
  return (
    <form role="search" className="flex gap-2">
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <label htmlFor="q" className="sr-only">
        {t.search}
      </label>
      <input
        id="q"
        name="q"
        type="search"
        defaultValue={q}
        placeholder={t.searchPlaceholder}
        className={`${inputClass} w-64`}
      />
      <button type="submit" className={buttonStyles.secondary}>
        {t.search}
      </button>
    </form>
  );
}

export function ExportLinks({
  lang,
  kind,
  t,
}: {
  lang: Locale;
  kind: "equipment" | "services" | "upcoming";
  t: Dictionary["common"];
}) {
  const href = (format: string) =>
    `/api/export/${kind}?format=${format}&lang=${lang}`;
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="text-neutral-600">{t.export}:</span>
      <a href={href("xlsx")} download className={buttonStyles.secondary}>
        {t.exportXlsx}
      </a>
      <a href={href("csv")} download className={buttonStyles.secondary}>
        {t.exportCsv}
      </a>
    </div>
  );
}

export function firstParam(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}
