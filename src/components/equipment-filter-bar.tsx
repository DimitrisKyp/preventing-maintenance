import { Search, X } from "lucide-react";
import Link from "next/link";
import { useId } from "react";
import { AutoSubmitSelect } from "@/components/client";
import { buttonStyles, inputClass } from "@/components/ui";
import { EQUIPMENT_STATUSES } from "@/lib/equipment-status";
import { hasActiveFilters, type EquipmentFilters } from "@/lib/equipment-filters";
import type { Dictionary } from "@/i18n/dictionaries";

const label = "mb-1 block text-xs font-medium text-neutral-600";

/**
 * Plain GET form: the filters live in the URL, so they survive refresh,
 * can be bookmarked/shared, and work without JavaScript (Filter button).
 * With JS, choosing a dropdown value submits immediately.
 */
export function EquipmentFilterBar({
  filters,
  options,
  d,
  clearHref,
  hidden = {},
}: {
  filters: EquipmentFilters;
  options: { models: string[]; customers: string[] };
  d: Dictionary;
  clearHref: string;
  hidden?: Record<string, string>;
}) {
  const uid = useId(); // unique ids: Next may keep another page's filters mounted (hidden)
  // `key` on the form remounts it when the URL changes, so uncontrolled
  // inputs (defaultValue) reset correctly after "Clear filters".
  return (
    <form
      key={JSON.stringify(filters)}
      role="search"
      aria-label={d.common.filter}
      className="mb-4 grid grid-cols-2 items-end gap-3 md:flex md:flex-wrap"
    >
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <div>
        <label htmlFor={`${uid}f-model`} className={label}>
          {d.equipment.model}
        </label>
        <AutoSubmitSelect id={`${uid}f-model`} name="model" defaultValue={filters.model} className={`${inputClass} md:w-48`}>
          <option value="">{d.common.all}</option>
          {options.models.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </AutoSubmitSelect>
      </div>
      <div>
        <label htmlFor={`${uid}f-customer`} className={label}>
          {d.equipment.customer}
        </label>
        <AutoSubmitSelect id={`${uid}f-customer`} name="customer" defaultValue={filters.customer} className={`${inputClass} md:w-64`}>
          <option value="">{d.common.all}</option>
          {options.customers.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </AutoSubmitSelect>
      </div>
      <div>
        <label htmlFor={`${uid}f-status`} className={label}>
          {d.equipment.status}
        </label>
        <AutoSubmitSelect id={`${uid}f-status`} name="status" defaultValue={filters.status} className={`${inputClass} md:w-36`}>
          <option value="">{d.common.all}</option>
          {EQUIPMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {d.equipment.statuses[s]}
            </option>
          ))}
        </AutoSubmitSelect>
      </div>
      <div className="md:min-w-56 md:flex-1">
        <label htmlFor={`${uid}f-q`} className={label}>
          {d.common.search}
        </label>
        <input
          id={`${uid}f-q`}
          name="q"
          type="search"
          defaultValue={filters.q}
          placeholder={d.common.searchPlaceholder}
          className={inputClass}
        />
      </div>
      <button type="submit" className={buttonStyles.secondary}>
        <Search aria-hidden />
        {d.common.filter}
      </button>
      {hasActiveFilters(filters) && (
        <Link href={clearHref} className={buttonStyles.ghost}>
          <X aria-hidden />
          {d.common.clearFilters}
        </Link>
      )}
    </form>
  );
}
