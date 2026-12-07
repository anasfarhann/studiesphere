import type { ButtonHTMLAttributes } from "react";

/** Filter chip with a colour dot; `selected` shows the dark state. */
export function Chip({
  dot,
  selected,
  className,
  children,
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { dot?: string; selected?: boolean }) {
  return (
    <button
      type={type}
      aria-pressed={!!selected}
      {...rest}
      className={`inline-flex h-10 max-w-full cursor-pointer items-center gap-2 rounded-full pr-4 pl-3.5 text-sm font-medium transition-[background-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
        selected ? "bg-ink text-white" : "bg-card text-ink shadow-[inset_0_0_0_1px_var(--color-hairline)] hover:bg-paper"
      } ${className ?? ""}`}
    >
      {dot && <span className="size-2.5 shrink-0 rounded-full" style={{ background: dot }} />}
      <span className="truncate">{children}</span>
    </button>
  );
}
