import { defineTheme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";

/**
 * StudieSphere's notebook palette, on top of Neutral: warm paper, ink for reading, biro blue for doing and margin red
 * for "now" (errors, due, the timetable's time line). The subject pastels stay in src/ui/pastel.ts.
 * Contrast (light): blue on white 6.5:1, red on paper 4.9:1, secondary text on paper 6.1:1.
 * Dark mode: paper #121214 with lighter blue and red, both above 7:1. Each value is [light, dark].
 */
export const notebookTheme = defineTheme({
  name: "notebook",
  extends: neutralTheme,
  tokens: {
    "--color-background-body": ["#FAF8F4", "#121214"],
    "--color-background-muted": ["#F3F0EA", "#1A1A1D"],
    "--color-background-surface": ["#FFFFFF", "#26262A"],
    "--color-background-card": ["#FFFFFF", "#1C1C20"],
    "--color-background-popover": ["#FFFFFF", "#1C1C20"],

    "--color-text-primary": ["#1A1A1F", "#FFFFFF"],
    "--color-text-secondary": ["#5E5D63", "#9E9E9E"],
    "--color-icon-primary": ["#1A1A1F", "#FFFFFF"],
    "--color-icon-secondary": ["#6A6970", "#9E9E9E"],

    "--color-accent": ["#2F4FD8", "#8EA2FF"],
    "--color-accent-muted": ["#DCE2FA", "#2A3566"],
    "--color-text-accent": ["#2F4FD8", "#8EA2FF"],
    "--color-icon-accent": ["#2F4FD8", "#8EA2FF"],
    "--color-on-accent": ["#FFFFFF", "#121214"],

    "--color-text-error": ["#C8372E", "#FF8A80"],

    "--color-border": ["#E2DDD3", "#FFFFFF1A"],
  },
  adaptations: {
    rules: [
      {
        // iPad Safari zooms into any field under 16px when it gets focus. Neutral already raises body text to 1rem on
        // touch screens below 1024px; this keeps fields at 1rem on a large iPad too.
        when: { pointer: "coarse" },
        value: {
          components: {
            "text-input": { base: { fontSize: "1rem" } },
            "text-area": { base: { fontSize: "1rem" } },
            "number-input": { base: { fontSize: "1rem" } },
            "selector-search": { base: { fontSize: "1rem" } },
          },
        },
      },
    ],
  },
});
