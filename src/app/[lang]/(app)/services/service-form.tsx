"use client";

import { useActionState, useRef } from "react";
import { saveService } from "@/app/actions/services";
import { SubmitButton, SuggestInput } from "@/components/client";
import {
  ButtonLink,
  Field,
  fieldProps,
  FormMessage,
  inputClass,
} from "@/components/ui";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";

// Minimal shape sent to the browser (a DTO), not the whole equipment row.
export type EquipmentOption = {
  id: number;
  label: string;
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
  const typeRef = useRef<HTMLInputElement>(null);
  const t = d.service;
  const err = state?.errors ?? {};
  const technicianHelp = initial ? undefined : t.technicianHelp;
  const v = (k: keyof NonNullable<Props["initial"]>, fallback = "") =>
    state?.values?.[k] ?? (initial ? String(initial[k]) : fallback);

  const preselected = defaultEquipmentId
    ? options.find((o) => o.id === defaultEquipmentId)
    : undefined;

  // Like the Excel macro: when an analyser is picked, fill an empty type
  // with its default (the server applies the same rule as a fallback).
  function onEquipmentChange(id: string) {
    const opt = options.find((o) => String(o.id) === id);
    if (!opt) return;
    if (typeRef.current && !typeRef.current.value) typeRef.current.value = opt.serviceType;
  }

  return (
    <form action={action} className="grid max-w-3xl gap-4 sm:grid-cols-2">
      <input type="hidden" name="returnTo" value={returnTo} />
      <input type="hidden" name="lang" value={lang} />
      {initial && <input type="hidden" name="recordId" value={initial.id} />}
      <div className="sm:col-span-2">
        <FormMessage message={state?.message} />
      </div>

      <div className="sm:col-span-2">
        <Field label={t.equipment} name="equipmentId" error={err.equipmentId}>
          <select
            {...fieldProps("equipmentId", err.equipmentId)}
            required
            defaultValue={v("equipmentId", defaultEquipmentId ? String(defaultEquipmentId) : "")}
            onChange={(e) => onEquipmentChange(e.target.value)}
            className={inputClass}
          >
            <option value="" disabled>
              {t.chooseEquipment}
            </option>
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label={t.date} name="serviceDate" error={err.serviceDate}>
        <input
          {...fieldProps("serviceDate", err.serviceDate)}
          type="date"
          required
          max="2100-12-31"
          defaultValue={v("serviceDate", today)}
          className={inputClass}
        />
      </Field>
      <Field label={t.type} name="serviceType" error={err.serviceType} help={t.prefillHelp}>
        <SuggestInput
          ref={typeRef}
          {...fieldProps("serviceType", err.serviceType, t.prefillHelp)}
          defaultValue={v("serviceType", preselected?.serviceType)}
          suggestions={serviceTypes}
        />
      </Field>
      <Field label={t.technician} name="technician" error={err.technician} help={technicianHelp}>
        <input
          {...fieldProps("technician", err.technician, technicianHelp)}
          defaultValue={v("technician", defaultTechnician)}
          className={inputClass}
        />
      </Field>
      <div className="sm:col-span-2">
        <Field label={t.notes} name="notes" error={err.notes}>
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
