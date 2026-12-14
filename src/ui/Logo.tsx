import styles from "./Logo.module.css";

/** The "Orbit S" stroke width (viewBox units) grows at small sizes so the mark stays legible. */
export function logoStrokeWidth(size: number): number {
  if (size <= 16) return 15;
  if (size <= 32) return 13;
  if (size <= 48) return 12;
  return 11;
}

export const LOGO_RING = { cx: 50, cy: 50, r: 40 } as const;
export const LOGO_S_PATH = "M50 10 A20 20 0 0 0 50 50 A20 20 0 0 1 50 90";

/**
 * Studiesphere mark: a ring with an S running through it, flat in biro blue (the theme accent, so it lightens in dark
 * mode). Decorative unless `title` is set.
 */
export function LogoMark({ size = 32, className, title }: { size?: number; className?: string; title?: string }) {
  const stroke = "currentColor";
  const width = logoStrokeWidth(size);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={className ? `${styles.mark} ${className}` : styles.mark}
      {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}
    >
      <circle {...LOGO_RING} fill="none" stroke={stroke} strokeWidth={width} />
      <path d={LOGO_S_PATH} fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="butt" />
    </svg>
  );
}

/** Mark + lowercase "studiesphere" (600 weight, tight tracking), sized from the mark. */
export function Wordmark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <span className={className ? `${styles.wordmark} ${className}` : styles.wordmark} style={{ gap: Math.round(size * 0.3) }}>
      <LogoMark size={size} />
      <span className={styles.name} style={{ fontSize: Math.round(size * 0.62) }}>
        studiesphere
      </span>
    </span>
  );
}
