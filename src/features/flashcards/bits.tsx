import { cx } from "@/ui/kit";

/** A small keyboard key, for shortcut hints. Decorative: the shortcut is also in the control's accessible name. */
export function Keycap({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd
      aria-hidden="true"
      className={cx(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-[5px] bg-card px-1 font-sans text-[11px] leading-none font-medium text-muted tabular-nums shadow-[inset_0_0_0_1px_var(--color-hairline),0_1px_0_var(--color-hairline)]",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

/** The deck's spine: the linked folder's pastel, or a neutral paper tone. */
export function spineColor(color: string | null): string {
  return color ?? "var(--color-dashed-line)";
}
