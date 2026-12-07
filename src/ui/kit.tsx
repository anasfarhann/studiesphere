import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { Icon, type IconName } from "./icons";

/*
 * Shared kit for the revamp. Direction: a student's desk (paper, ink, index cards). Quiet chrome: ink for the
 * primary action, white and hairlines for everything else; colour lives in content (subjects, cards, classes).
 * One radius per level: controls 12, cards 16, panels 24. Transitions name their properties.
 */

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

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cx(base, variants[variant], sizes[size], className);
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; icon?: IconName };

export function Button({ variant = "primary", size = "md", icon, className, children, type = "button", ...rest }: ButtonProps) {
  return (
    <button type={type} {...rest} className={buttonClass(variant, size, className)}>
      {icon && <Icon name={icon} size={size === "sm" ? 15 : 17} />}
      {children}
    </button>
  );
}

type ButtonLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; variant?: Variant; size?: Size; icon?: IconName };

export function ButtonLink({ href, variant = "primary", size = "md", icon, className, children, ...rest }: ButtonLinkProps) {
  return (
    <Link href={href} {...rest} className={buttonClass(variant, size, className)}>
      {icon && <Icon name={icon} size={size === "sm" ? 15 : 17} />}
      {children}
    </Link>
  );
}

/** White card on the paper ground, with a hairline edge. */
export function Card({ className, children, as: As = "div", ...rest }: { className?: string; children: ReactNode; as?: "div" | "section" | "article" | "li" } & Record<string, unknown>) {
  return (
    <As {...rest} className={cx("rounded-card bg-card shadow-[inset_0_0_0_1px_var(--color-hairline)]", className)}>
      {children}
    </As>
  );
}

/** Page title block: the page's h1, one plain sentence, and up to two actions on the right. */
export function PageHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 pb-2">
      <div className="flex min-w-0 flex-col gap-1.5">
        <h1 className="m-0 text-[32px] leading-[1.08] font-medium tracking-[-0.03em] break-words md:text-[40px]">{title}</h1>
        {description && <p className="m-0 max-w-[60ch] text-[15px] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** Section heading (h2) with an optional action on the right. */
export function SectionHeading({ id, children, action }: { id?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <h2 id={id} className="m-0 text-[15px] font-medium text-muted">
        {children}
      </h2>
      {action}
    </div>
  );
}

export const inputClass =
  "h-11 w-full min-w-0 rounded-control border-[1.5px] border-field-line bg-field px-3.5 text-base text-ink outline-none " +
  "placeholder:text-muted transition-[border-color,box-shadow,background-color] duration-150 " +
  "focus:border-ink focus:bg-card focus:ring-4 focus:ring-lavender md:text-[15px]";

export const textareaClass = inputClass.replace("h-11", "min-h-24 py-2.5 leading-6");

/** Label above a control, with an optional hint or error below it. */
export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string | null; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="m-0 text-[13px] text-margin-ink">
          {error}
        </p>
      ) : (
        hint && <p className="m-0 text-[13px] text-muted">{hint}</p>
      )}
    </div>
  );
}

/** Empty state: a figure from the product's world, what is missing, and the one action that fixes it. */
export function EmptyState({ figure, title, body, action }: { figure?: ReactNode; title: string; body: string; action?: ReactNode }) {
  return (
    <Card className="grid items-center gap-6 overflow-hidden p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,280px)] md:p-8">
      <div className="flex flex-col items-start gap-3">
        <h3 className="m-0 text-xl font-medium tracking-[-0.01em]">{title}</h3>
        <p className="m-0 max-w-[48ch] text-[15px] leading-6 text-muted">{body}</p>
        {action && <div className="pt-2">{action}</div>}
      </div>
      {figure && <div className="mx-auto w-full max-w-[280px]">{figure}</div>}
    </Card>
  );
}

/** Small mono-free meta text: counts, times, codes. Tabular figures so columns line up. */
export function Meta({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx("text-[13px] text-muted tabular-nums", className)}>{children}</span>;
}
