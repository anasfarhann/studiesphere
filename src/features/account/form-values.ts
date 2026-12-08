import { LIMITS } from "@/lib/site";
import { HEARD_FROM } from "./copy";

/** A form field as a string ("" when missing). */
export const formText = (form: FormData, key: string) => String(form.get(key) ?? "");

/** Trimmed and cut to `max`; empty becomes null. */
export const optionalText = (value: string, max: number) => value.trim().slice(0, max) || null;

/**
 * The `heard_from` answer posted by HeardFromField: one of HEARD_FROM, or for "Other" the person's own words
 * (`heard_from_other`, falling back to "Other"). Anything that is not one of the choices is dropped.
 */
export function parseHeardFrom(form: FormData): string | null {
  const choice = formText(form, "heard_from");
  if (!HEARD_FROM.includes(choice)) return null;
  if (choice === "Other") return optionalText(formText(form, "heard_from_other"), LIMITS.heardFrom) ?? choice;
  return choice;
}
