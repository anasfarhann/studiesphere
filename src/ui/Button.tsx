import type { ButtonHTMLAttributes, Ref } from "react";
import { Children } from "react";
import { Button as AstryxButton } from "@astryxdesign/core/Button";
import { Icon, type IconName } from "./icons";
import styles from "./Button.module.css";

type PillProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "dark" | "light"; icon?: IconName };

/** Text button: dark is Astryx's primary, light its secondary. */
export function PillButton({ variant = "dark", icon, children, type = "button", disabled, className, ...rest }: PillProps) {
  const label = Children.toArray(children)
    .map((c) => (typeof c === "string" || typeof c === "number" ? String(c) : ""))
    .join("");
  return (
    <AstryxButton
      {...rest}
      type={type}
      variant={variant === "dark" ? "primary" : "secondary"}
      size="lg"
      className={[styles.pill, className].filter(Boolean).join(" ")}
      label={label || rest["aria-label"] || ""}
      isDisabled={disabled}
      icon={icon && <Icon name={icon} size={16} />}
    >
      {children}
    </AstryxButton>
  );
}

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> & {
  icon: IconName;
  label: string;
  active?: boolean;
  size?: 44 | 52;
  /** Resting look: a bordered button (default) or the quiet ghost one, for use on cards. */
  tone?: "card" | "panel";
  ref?: Ref<HTMLButtonElement>;
};

/** Icon-only button named by `label`. `active` is a pressed toggle and shows the primary fill. */
export function IconButton({ icon, label, active, size = 44, tone = "card", type = "button", disabled, className, ...rest }: IconButtonProps) {
  return (
    <AstryxButton
      {...rest}
      isIconOnly
      type={type}
      label={label}
      aria-pressed={active === undefined ? undefined : active}
      variant={active ? "primary" : tone === "panel" ? "ghost" : "secondary"}
      size="lg"
      className={[size === 52 ? styles.icon52 : styles.icon44, className].filter(Boolean).join(" ")}
      isDisabled={disabled}
      icon={<Icon name={icon} size={size === 52 ? 22 : 20} />}
    />
  );
}
