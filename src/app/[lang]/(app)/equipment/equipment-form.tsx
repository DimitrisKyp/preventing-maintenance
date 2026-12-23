"use client";

import { useActionState } from "react";
import { saveEquipment } from "@/app/actions/equipment";
import { SubmitButton, SuggestInput, useFields, useFormFocus } from "@/components/client";
import {
  ButtonLink,
  Field,
  FormMessage,
  inputClass,
} from "@/components/ui";
import type { Equipment } from "@/db/schema";
import { DEFAULT_SERVICE_TYPE } from "@/lib/service-type";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";

type Props = {
  lang: Locale;
  d: Pick<Dictionary, "equipment" | "common">;
  initial?: Equipment;
  /** Values already in use, offered as suggestions; any other text is allowed. */
  suggestions: Record<"models" | "customers" | "cities" | "technicians" | "serviceTypes", string[]>;
  cancelHref: string;
};

export function EquipmentForm({ lang, d, initial, suggestions, cancelHref }: Props) {
  const [state, action] = useActionState(saveEquipment, undefined);
  const focusRef = useFormFocus(state);
  const { fieldProps, fieldId } = useFields();
  const t = d.equipment;
  // After a failed submit, show what the user typed; otherwise the DB values.
  const v = (k: keyof Equipment) =>
    state?.values?.[k] ?? (initial ? String(initial[k] ?? "") : undefined);
  const err = state?.errors ?? {};

  return (
    <form ref={focusRef} action={action} className="grid max-w-3xl gap-4 sm:grid-cols-2">
      <input type="hidden" name="lang" value={lang} />
      {initial && <input type="hidden" name="recordId" value={initial.id} />}
      <div className="sm:col-span-2">
        <FormMessage message={state?.message} />
      </div>

      {!initial && (
        <Field label={t.id} name="id" id={fieldId("id")} error={err.id} help={t.idHelp}>
          <input
            {...fieldProps("id", err.id, t.idHelp)}
            type="number"
            min={1}
            inputMode="numeric"
            defaultValue={v("id")}
            className={inputClass}
          />
        </Field>
      )}
      <Field label={t.model} name="model" id={fieldId("model")} error={err.model}>
        <SuggestInput {...fieldProps("model", err.model)} required defaultValue={v("model")} suggestions={suggestions.models} />
      </Field>
      <Field label={t.customer} name="customer" id={fieldId("customer")} error={err.customer}>
        <SuggestInput {...fieldProps("customer", err.customer)} defaultValue={v("customer")} suggestions={suggestions.customers} />
      </Field>
      <Field label={t.city} name="city" id={fieldId("city")} error={err.city}>
        <SuggestInput {...fieldProps("city", err.city)} defaultValue={v("city")} suggestions={suggestions.cities} />
      </Field>
      <Field label={t.serialNumber} name="serialNumber" id={fieldId("serialNumber")} error={err.serialNumber}>
        <input {...fieldProps("serialNumber", err.serialNumber)} required defaultValue={v("serialNumber")} className={inputClass} />
      </Field>
      <Field label={t.status} name="status" id={fieldId("status")} error={err.status}>
        <select {...fieldProps("status", err.status)} defaultValue={v("status") ?? "active"} className={inputClass}>
          <option value="active">{t.statuses.active}</option>
          <option value="inactive">{t.statuses.inactive}</option>
        </select>
      </Field>
      <Field label={t.frequencyMonths} name="frequencyMonths" id={fieldId("frequencyMonths")} error={err.frequencyMonths}>
        <input
          {...fieldProps("frequencyMonths", err.frequencyMonths)}
          type="number"
          min={1}
          max={120}
          defaultValue={v("frequencyMonths") ?? "12"}
          className={inputClass}
        />
      </Field>
      <Field label={t.technician} name="technician" id={fieldId("technician")} error={err.technician} help={t.technicianHelp}>
        <SuggestInput
          {...fieldProps("technician", err.technician, t.technicianHelp)}
          defaultValue={v("technician")}
          suggestions={suggestions.technicians}
        />
      </Field>
      <Field label={t.serviceType} name="serviceType" id={fieldId("serviceType")} error={err.serviceType} help={t.defaultsHelp}>
        <SuggestInput
          {...fieldProps("serviceType", err.serviceType, t.defaultsHelp)}
          defaultValue={v("serviceType") ?? DEFAULT_SERVICE_TYPE}
          suggestions={suggestions.serviceTypes}
        />
      </Field>
      <div className="sm:col-span-2">
        <Field label={t.notes} name="notes" id={fieldId("notes")} error={err.notes}>
          <textarea {...fieldProps("notes", err.notes)} rows={3} defaultValue={v("notes")} className={inputClass} />
        </Field>
      </div>

      <div className="flex gap-2 sm:col-span-2">
        <SubmitButton label={d.common.save} pendingLabel={d.common.saving} />
        <ButtonLink href={cancelHref}>{d.common.cancel}</ButtonLink>
      </div>
    </form>
  );
}
