import type { en } from "@/i18n/en";
import { PASTELS, toPastel } from "@/ui/pastel";

const LABELS = {
  pink: "colorPink",
  peach: "colorPeach",
  lavender: "colorLavender",
  mint: "colorMint",
  sky: "colorSky",
  butter: "colorButter",
} as const satisfies Record<string, keyof typeof en>;

/** Swatches offered for new subjects: the six design pastels (the stored value is the pastel hex). */
export const SUBJECT_COLORS: { hex: string; label: keyof typeof en }[] = PASTELS.map((p) => ({
  hex: p.hex,
  label: LABELS[p.id],
}));

/** The Astryx hue each design pastel is shown as. */
const HUES = {
  pink: "pink",
  peach: "orange",
  lavender: "purple",
  mint: "green",
  sky: "blue",
  butter: "yellow",
} as const satisfies Record<(typeof PASTELS)[number]["id"], string>;

/**
 * A stored subject colour (a pastel hex, or an older colour) as the Astryx hue background token to paint it with,
 * e.g. `var(--color-background-pink)`. An unknown value shows the first palette colour.
 */
export function subjectHueToken(color: string): string {
  const hex = toPastel(color).toLowerCase();
  const pastel = PASTELS.find((p) => p.hex.toLowerCase() === hex) ?? PASTELS[0];
  return `var(--color-background-${HUES[pastel.id]})`;
}
