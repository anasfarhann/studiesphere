import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { Children, useId } from "react";
import { Button as AstryxButton } from "@astryxdesign/core/Button";
import { Card as AstryxCard } from "@astryxdesign/core/Card";
import { EmptyState as AstryxEmptyState } from "@astryxdesign/core/EmptyState";
import { Field as AstryxField, FieldStatus } from "@astryxdesign/core/Field";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { Icon, type IconName } from "./icons";
import styles from "./kit.module.css";

/*
 * Shared kit, rendered by Astryx (Neutral theme). The export names and props are the ones the screens already use,
 * so screens keep compiling while they are converted one by one; each export maps to an Astryx component.
 */

// Tailwind class helpers for the screens that are not converted yet (see legacy-classes.ts).
export { buttonClass, cx, inputClass, textareaClass } from "./legacy-classes";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const astryxVariant = { primary: "primary", secondary: "secondary", ghost: "ghost", danger: "destructive" } as const;

/** The plain text of a button's children: Astryx names a Button by its `label`. */
function textOf(node: ReactNode): string {
  return Children.toArray(node)
    .map((c) => (typeof c === "string" || typeof c === "number" ? String(c) : ""))
    .join("");
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; icon?: IconName; /** "100%" for a full-width button. */ width?: string };

export function Button({ variant = "primary", size = "md", icon, children, type = "button", disabled, className, ...rest }: ButtonProps) {
  return (
    <AstryxButton
      {...rest}
      type={type}
      variant={astryxVariant[variant]}
      size={size}
      className={[styles[size], className].filter(Boolean).join(" ")}
      label={textOf(children) || rest["aria-label"] || ""}
      isDisabled={disabled}
      icon={icon && <Icon name={icon} size={size === "sm" ? 15 : 17} />}
    >
      {children}
    </AstryxButton>
  );
}

type ButtonLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; variant?: Variant; size?: Size; icon?: IconName; width?: string };

/** A button that navigates: Astryx Button with an href renders the app's Link through LinkProvider. */
export function ButtonLink({ href, variant = "primary", size = "md", icon, children, className, ...rest }: ButtonLinkProps) {
  return (
    <AstryxButton
      {...(rest as object)}
      href={href}
      variant={astryxVariant[variant]}
      size={size}
      className={[styles[size], className].filter(Boolean).join(" ")}
      label={textOf(children) || rest["aria-label"] || ""}
      icon={icon && <Icon name={icon} size={size === "sm" ? 15 : 17} />}
    >
      {children}
    </AstryxButton>
  );
}

type CardProps = { className?: string; children: ReactNode; as?: "div" | "section" | "article" | "li" } & Record<string, unknown>;

/** A bordered card. `as` other than div puts the Astryx card inside that element, which takes the aria and data props. */
export function Card({ className, children, as: As = "div", ...rest }: CardProps) {
  if (As === "div") {
    return (
      <AstryxCard {...rest} className={className}>
        {children}
      </AstryxCard>
    );
  }
  return (
    <As {...rest}>
      <AstryxCard className={className}>{children}</AstryxCard>
    </As>
  );
}

/** Page title block: the page's h1, one plain sentence, and up to two actions on the right. */
export function PageHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <HStack as="header" wrap="wrap" justify="between" align="end" gap={4} paddingBlockEnd={2}>
      <VStack gap={1.5}>
        <Heading level={1}>{title}</Heading>
        {description && <Text type="supporting">{description}</Text>}
      </VStack>
      {actions && (
        <HStack wrap="wrap" align="center" gap={2}>
          {actions}
        </HStack>
      )}
    </HStack>
  );
}

/** Section heading (h2) with an optional action on the right. */
export function SectionHeading({ id, children, action }: { id?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <HStack justify="between" align="center" gap={3}>
      <Heading level={2} id={id}>
        {children}
      </Heading>
      {action}
    </HStack>
  );
}

/** Label above a control, with an optional hint or error below it. The control keeps its own id; `htmlFor` names it. */
export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string | null; children: ReactNode; htmlFor?: string }) {
  const fallbackId = useId();
  return (
    <AstryxField label={label} inputID={htmlFor ?? fallbackId} description={error ? undefined : hint}>
      {children}
      {error && (
        <div role="alert">
          <FieldStatus type="error" message={error} variant="detached" />
        </div>
      )}
    </AstryxField>
  );
}

/** Empty state: a figure from the product's world, what is missing, and the one action that fixes it. */
export function EmptyState({ figure, title, body, action }: { figure?: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return <AstryxEmptyState icon={figure && <div className={styles.figure}>{figure}</div>} title={title} description={body} actions={action} />;
}

/** Small meta text: counts, times, codes. Tabular figures so columns line up. `className` lands on a wrapper. */
export function Meta({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={[styles.meta, className].filter(Boolean).join(" ")}>
      <Text type="supporting" hasTabularNumbers>
        {children}
      </Text>
    </span>
  );
}
