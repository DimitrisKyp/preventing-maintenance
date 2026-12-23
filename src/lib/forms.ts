import type { z } from "zod";
import { toLocale, type Locale } from "@/i18n/config";

// Shape returned by every Server Action used with useActionState.
export type FormState =
  | {
      errors?: Record<string, string>; // field name -> message
      message?: string; // form-level error
      notice?: string; // form-level success
      values?: Record<string, string>; // echo input back so it isn't lost
    }
  | undefined;

export function formValues(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of formData.entries()) {
    if (typeof v === "string" && !k.startsWith("$") && k !== "lang" && k !== "recordId") out[k] = v;
  }
  return out;
}

export function firstErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_");
    out[key] ??= issue.message;
  }
  return out;
}

/** Prevents open redirects: only allow paths inside this app's locale. */
export function safeReturnTo(value: unknown, lang: Locale, fallback: string) {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith(`/${lang}/`) || value.startsWith("//")) return fallback;
  return value;
}

/**
 * Context that used to be passed with `action.bind(null, lang, id)`.
 * It now travels as hidden form fields, because bound actions + useActionState
 * hang server rendering on no-JS submissions in this Next/React version.
 * Like bound args, these come from the client: always validate them.
 */
export function actionContext(formData: FormData) {
  const rawId = Number(formData.get("recordId"));
  return {
    lang: toLocale(formData.get("lang")),
    recordId: Number.isInteger(rawId) && rawId > 0 ? rawId : null,
    returnTo: formData.get("returnTo"),
  };
}
