/*
 * Tailwind class helpers kept only so the screens that are not converted to Astryx yet keep their look and their
 * 44px touch sizes. They return the same strings as before the migration. Each later task stops using them as it
 * converts a screen; they are deleted in Task 13. This file is deliberately not in the styling guard's MIGRATED list.
 */

/** @deprecated removed in Task 13 */
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-control font-medium no-underline " +
  "transition-[background-color,color,box-shadow,transform] duration-150 ease-[var(--ease-out-soft)] active:scale-[0.98] " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink " +
  "disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100";
const variants: Record<Variant, string> = {
  primary: "bg-ink text-white hover:bg-night",
  secondary: "bg-card text-ink shadow-[inset_0_0_0_1px_var(--color-hairline)] hover:bg-paper",
  ghost: "bg-transparent text-ink hover:bg-panel",
  danger: "bg-card text-margin-ink shadow-[inset_0_0_0_1px_var(--color-hairline)] hover:bg-[#fbeceb]",
};
const sizes: Record<Size, string> = {
  sm: "h-9 px-3 text-[13px]",
  md: "h-11 px-4 text-sm",
  lg: "h-12 px-5 text-[15px]",
};

/** @deprecated removed in Task 13 */
export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cx(base, variants[variant], sizes[size], className);
}

/** @deprecated removed in Task 13 */
export const inputClass =
  "h-11 w-full min-w-0 rounded-control border-[1.5px] border-field-line bg-field px-3.5 text-base text-ink outline-none " +
  "placeholder:text-muted transition-[border-color,box-shadow,background-color] duration-150 " +
  "focus:border-ink focus:bg-card focus:ring-4 focus:ring-lavender md:text-[15px]";

/** @deprecated removed in Task 13 */
export const textareaClass = inputClass.replace("h-11", "min-h-24 py-2.5 leading-6");
