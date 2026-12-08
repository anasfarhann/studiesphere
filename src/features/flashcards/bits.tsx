import { subjectHueToken } from "@/features/library/colors";

/** The deck's spine: the linked folder's colour as its Astryx hue, or a neutral edge when it has no folder. */
export function spineColor(color: string | null): string {
  return color ? subjectHueToken(color) : "var(--color-border-emphasized)";
}
