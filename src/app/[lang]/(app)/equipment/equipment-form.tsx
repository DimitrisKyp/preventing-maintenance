"use client";

import { useActionState } from "react";
import { saveEquipment } from "@/app/actions/equipment";
import { SubmitButton } from "@/components/client";
import {
  ButtonLink,
  Field,
  fieldProps,
  FormMessage,
  inputClass,
} from "@/components/ui";
import type { Equipment } from "@/db/schema";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";

type Props = {
  lang: Locale;
  d: Pick<Dictionary, "equipment" | "common">;
  initial?: Equipment;
  cancelHref: string;
};

export function EquipmentForm({ lang, d, initial, cancelHref }: Props) {
  const [state, action] = useActionState(saveEquipment, undefined);
  const t = d.equipment;
  // After a failed submit, show what the user typed; otherwise the DB values.
  const v = (k: keyof Equipment) =>
    state?.values?.[k] ?? (initial ? String(initial[k] ?? "") : undefined);
  const err = state?.errors ?? {};

  return (
    <form action={action} className="grid max-w-3xl gap-4 sm:grid-cols-2">
      <input type="hidden" name="lang" value={lang} />
      {initial && <input type="hidden" name="recordId" value={initial.id} />}
      <div className="sm:col-span-2">
        <FormMessage message={state?.message} />
      </div>

      {!initial && (
        <Field label={t.id} name="id" error={err.id} help={t.idHelp}>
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
      <Field label={t.model} name="model" error={err.model}>
        <input {...fieldProps("model", err.model)} required defaultValue={v("model")} className={inputClass} />
      </Field>
      <Field label={t.customer} name="customer" error={err.customer}>
        <input {...fieldProps("customer", err.customer)} required defaultValue={v("customer")} className={inputClass} />
      </Field>
      <Field label={t.city} name="city" error={err.city}>
        <input {...fieldProps("city", err.city)} defaultValue={v("city")} className={inputClass} />
      </Field>
      <Field label={t.serialNumber} name="serialNumber" error={err.serialNumber}>
        <input {...fieldProps("serialNumber", err.serialNumber)} defaultValue={v("serialNumber")} className={inputClass} />
      </Field>
      <Field label={t.status} name="status" error={err.status}>
        <select {...fieldProps("status", err.status)} defaultValue={v("status") ?? "active"} className={inputClass}>
          <option value="active">{t.statuses.active}</option>
          <option value="inactive">{t.statuses.inactive}</option>
        </select>
      </Field>
      <Field label={t.frequencyMonths} name="frequencyMonths" error={err.frequencyMonths}>
        <input
          {...fieldProps("frequencyMonths", err.frequencyMonths)}
          type="number"
          min={1}
          max={120}
          required
          defaultValue={v("frequencyMonths") ?? "12"}
          className={inputClass}
        />
      </Field>
      <Field label={t.technician} name="technician" error={err.technician} help={t.defaultsHelp}>
        <input {...fieldProps("technician", err.technician, t.defaultsHelp)} defaultValue={v("technician")} className={inputClass} />
      </Field>
      <Field label={t.serviceType} name="serviceType" error={err.serviceType}>
        <input {...fieldProps("serviceType", err.serviceType)} defaultValue={v("serviceType") ?? "Ετήσια Συντήρηση"} className={inputClass} />
      </Field>
      <div className="sm:col-span-2">
        <Field label={t.notes} name="notes" error={err.notes}>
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
