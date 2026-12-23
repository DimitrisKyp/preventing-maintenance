import { Download, Search } from "lucide-react";
import { useId } from "react";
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
  const id = useId(); // unique: another page's search box may still be mounted (hidden)
  return (
    <form role="search" className="flex w-full gap-2 md:w-auto">
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <label htmlFor={id} className="sr-only">
        {t.search}
      </label>
      <input
        id={id}
        name="q"
        type="search"
        defaultValue={q}
        placeholder={t.searchPlaceholder}
        className={`${inputClass} min-w-0 flex-1 md:w-64`}
      />
      <button type="submit" className={buttonStyles.secondary}>
        <Search aria-hidden />
        {t.search}
      </button>
    </form>
  );
}

export function ExportLink({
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
  return (
    <a
      href={`/api/export/${kind}?lang=${lang}${query ? `&${query}` : ""}`}
      download
      className={buttonStyles.secondary}
    >
      <Download aria-hidden />
      {t.exportXlsx}
    </a>
  );
}

export function firstParam(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}
