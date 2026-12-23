"use client";

import { useActionState, useRef, useState } from "react";
import { matchesQuery } from "@/lib/text";
import { saveService } from "@/app/actions/services";
import { SubmitButton, SuggestInput, useFields, useFormFocus } from "@/components/client";
import {
  ButtonLink,
  Field,
  FormMessage,
  inputClass,
} from "@/components/ui";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";

// Minimal shape sent to the browser (a DTO), not the whole equipment row.
export type EquipmentOption = {
  id: number;
  label: string;
  /** Model, S/N, customer and city, for the search box. */
  search: string;
  serviceType: string;
};

type Props = {
  lang: Locale;
  d: Pick<Dictionary, "service" | "common">;
  options: EquipmentOption[];
  /** Service types already in use; any other text is allowed. */
  serviceTypes: string[];
  initial?: {
    id: number;
    equipmentId: number;
    serviceDate: string;
    serviceType: string;
    technician: string;
    notes: string;
  };
  defaultEquipmentId?: number;
  /** Logged-in user's name: the editable default on new records. */
  defaultTechnician?: string;
  today: string;
  returnTo: string;
};

export function ServiceForm({
  lang,
  d,
  options,
  serviceTypes,
  initial,
  defaultEquipmentId,
  defaultTechnician,
  today,
  returnTo,
}: Props) {
  const [state, action] = useActionState(saveService, undefined);
  const focusRef = useFormFocus(state);
  const { fieldProps, fieldId } = useFields();
  const typeRef = useRef<HTMLInputElement>(null);
  const t = d.service;
  const err = state?.errors ?? {};
  const technicianHelp = initial ? undefined : t.technicianHelp;
  const v = (k: keyof NonNullable<Props["initial"]>, fallback = "") =>
    state?.values?.[k] ?? (initial ? String(initial[k]) : fallback);

  const preselected = defaultEquipmentId
    ? options.find((o) => o.id === defaultEquipmentId)
    : undefined;

  // Controlled so the search box can pick an analyser and filtering never
  // drops the current choice.
  const [equipmentId, setEquipmentId] = useState(
    v("equipmentId", defaultEquipmentId ? String(defaultEquipmentId) : ""),
  );
  const [query, setQuery] = useState("");
  const matches = options.filter((o) => matchesQuery(query, o.search));
  const shown = matches.some((o) => String(o.id) === equipmentId)
    ? matches
    : [...options.filter((o) => String(o.id) === equipmentId), ...matches];

  // Like the Excel macro: when an analyser is picked, fill an empty type
  // with its default (the server applies the same rule as a fallback).
  function onEquipmentChange(id: string) {
    setEquipmentId(id);
    const opt = options.find((o) => String(o.id) === id);
    if (!opt) return;
    if (typeRef.current && !typeRef.current.value) typeRef.current.value = opt.serviceType;
  }

  function onSearch(value: string) {
    setQuery(value);
    const found = options.filter((o) => matchesQuery(value, o.search));
    // Exactly one analyser left: choose it, like typing a full S/N.
    if (value.trim() && found.length === 1) onEquipmentChange(String(found[0].id));
  }

  return (
    <form ref={focusRef} action={action} className="grid max-w-3xl gap-4 sm:grid-cols-2">
      <input type="hidden" name="returnTo" value={returnTo} />
      <input type="hidden" name="lang" value={lang} />
      {initial && <input type="hidden" name="recordId" value={initial.id} />}
      <div className="sm:col-span-2">
        <FormMessage message={state?.message} />
      </div>

      <div className="sm:col-span-2">
        <Field label={t.equipment} name="equipmentId" id={fieldId("equipmentId")} error={err.equipmentId}>
          <input
            type="search"
            value={query}
            onChange={(e) => onSearch(e.target.value)}
            // Enter here means "search", not "save the form".
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            placeholder={t.findEquipment}
            aria-label={t.findEquipment}
            autoComplete="off"
            className={inputClass}
          />
          <select
            {...fieldProps("equipmentId", err.equipmentId)}
            required
            value={equipmentId}
            onChange={(e) => onEquipmentChange(e.target.value)}
            className={inputClass}
          >
            <option value="" disabled>
              {query.trim() && matches.length === 0 ? t.noEquipmentMatch : t.chooseEquipment}
            </option>
            {shown.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label={t.date} name="serviceDate" id={fieldId("serviceDate")} error={err.serviceDate}>
        <input
          {...fieldProps("serviceDate", err.serviceDate)}
          type="date"
          required
          min="2000-01-01"
          max={today}
          defaultValue={v("serviceDate", today)}
          className={inputClass}
        />
      </Field>
      <Field label={t.type} name="serviceType" id={fieldId("serviceType")} error={err.serviceType} help={t.prefillHelp}>
        <SuggestInput
          ref={typeRef}
          {...fieldProps("serviceType", err.serviceType, t.prefillHelp)}
          defaultValue={v("serviceType", preselected?.serviceType)}
          suggestions={serviceTypes}
        />
      </Field>
      <Field label={t.technician} name="technician" id={fieldId("technician")} error={err.technician} help={technicianHelp}>
        <input
          {...fieldProps("technician", err.technician, technicianHelp)}
          defaultValue={v("technician", defaultTechnician)}
          className={inputClass}
        />
      </Field>
      <div className="sm:col-span-2">
        <Field label={t.notes} name="notes" id={fieldId("notes")} error={err.notes}>
          <textarea {...fieldProps("notes", err.notes)} rows={3} defaultValue={v("notes")} className={inputClass} />
        </Field>
      </div>
      <div className="flex gap-2 sm:col-span-2">
        <SubmitButton label={d.common.save} pendingLabel={d.common.saving} />
        <ButtonLink href={returnTo}>{d.common.cancel}</ButtonLink>
      </div>
    </form>
  );
}
