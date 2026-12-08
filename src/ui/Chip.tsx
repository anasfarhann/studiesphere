import type { ButtonHTMLAttributes } from "react";
import { Children } from "react";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import styles from "./Chip.module.css";

/** Filter chip with a colour dot; `selected` shows the pressed state. */
export function Chip({
  dot,
  selected,
  children,
  disabled,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "value"> & { dot?: string; selected?: boolean }) {
  const label = Children.toArray(children)
    .map((c) => (typeof c === "string" || typeof c === "number" ? String(c) : ""))
    .join("");
  return (
    <ToggleButton
      {...rest}
      label={label}
      size="lg"
      className={styles.chip}
      isPressed={!!selected}
      isDisabled={disabled}
      icon={dot ? <span className={styles.dot} style={{ background: dot }} /> : undefined}
    >
      {children}
    </ToggleButton>
  );
}
