/*
 * Astryx TextInput and TextArea have no props for the native `required`, `minlength` or (TextInput) `maxlength`
 * constraints, but forward unknown props to the <input>/<textarea>. This is the one place that spread lives, so the
 * browser's own validation and typing limits stay exactly as before. Spell checking has a real Astryx prop.
 */

type Rules = { required?: boolean; minLength?: number; maxLength?: number; spellCheck?: boolean };

/**
 * Props to spread on an Astryx TextInput (default) or TextArea.
 * On a TextArea, `maxLength` is the native limit via `htmlMaxLength`; Astryx's own `maxLength` is a soft counter.
 */
export function nativeInputProps(rules: Rules, element: "input" | "textarea" = "input"): object {
  const { required, minLength, maxLength, spellCheck } = rules;
  const props: Record<string, unknown> = {};
  if (required) props.required = true;
  if (minLength !== undefined) props.minLength = minLength;
  if (maxLength !== undefined) props[element === "textarea" ? "htmlMaxLength" : "maxLength"] = maxLength;
  if (spellCheck !== undefined) props.hasSpellCheck = spellCheck;
  return props;
}

/** Attributes (aria-*, data-*) that an Astryx component forwards to its element but its prop types do not list. */
export function forwardedAttrs(attrs: Record<string, string | number | boolean | undefined>): object {
  return attrs;
}
