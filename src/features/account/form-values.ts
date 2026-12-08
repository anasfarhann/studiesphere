import { LIMITS } from "@/lib/site";
import { HEARD_FROM } from "./copy";

/** A form field as a string ("" when missing). */
export const formText = (form: FormData, key: string) => String(form.get(key) ?? "");

/**
 * Trimmed, cut to at most `max` characters, then trimmed again (no trailing space). Counts code points as Postgres's
 * char_length does, so an emoji is never split into a lone surrogate (which Postgres refuses).
 */
export const cutText = (value: string, max: number) => Array.from(value.trim()).slice(0, max).join("").trim();

/** Cut as `cutText`; empty becomes null. */
export const optionalText = (value: string, max: number) => cutText(value, max) || null;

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
