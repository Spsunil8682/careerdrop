import { z } from "zod";
import { isSafeExternalUrl, isValidPhone, normalizePhone } from "@/lib/url";

/** Absolute https URL to a public host. */
export const safeUrl = z
  .string()
  .trim()
  .refine(isSafeExternalUrl, "Enter a full https:// link to a public website");

export const slugString = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens");

export const emailString = z
  .string()
  .trim()
  .max(254)
  .pipe(z.email("Enter a valid email address"))
  .transform((v) => v.toLowerCase());

export const phoneString = z
  .string()
  .trim()
  .refine(isValidPhone, "Enter a valid phone number, for example +91 98765 43210")
  .transform(normalizePhone);

/** ISO date ("2026-12-10") or date-time ("2026-12-10T09:30:00Z") to Date. */
export const dateInput = z
  .union([z.iso.datetime({ offset: true }), z.iso.date()])
  .transform((s) => new Date(s));

export const optionalText = (max: number) => z.string().trim().max(max).nullish();

export const stringList = (maxItems: number, maxLength: number) =>
  z
    .array(z.string().trim().min(1).max(maxLength))
    .max(maxItems);

/** Flattens a Zod error into `{ "field.path": "message" }`, first message per field. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    out[key] ??= issue.message;
  }
  return out;
}
