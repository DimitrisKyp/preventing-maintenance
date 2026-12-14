import { Download, Search } from "lucide-react";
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
        <Search aria-hidden />
        {t.search}
      </button>
    </form>
  );
}

export function ExportLinks({
  lang,
  kind,
  t,
  query = "",
}: {
  lang: Locale;
  kind: "equipment" | "services" | "upcoming";
  t: Dictionary["common"];
  /** Extra URL params (e.g. active filters) so the export matches the screen. */
  query?: string;
}) {
  const href = (format: string) =>
    `/api/export/${kind}?format=${format}&lang=${lang}${query ? `&${query}` : ""}`;
  return (
    <div role="group" aria-label={t.export} className="flex items-center gap-2">
      <a href={href("xlsx")} download className={buttonStyles.secondary}>
        <Download aria-hidden />
        {t.exportXlsx}
      </a>
      <a href={href("csv")} download className={buttonStyles.secondary}>
        <Download aria-hidden />
        {t.exportCsv}
      </a>
    </div>
  );
}

export function firstParam(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}
