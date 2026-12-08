import type { Metadata, Viewport } from "next";
import "./globals.css"; // first: declares the cascade-layer order
import "@fontsource-variable/dm-sans";
// Text-tool fonts: latin only, regular and bold (plus italics where the family has them). The browser
// downloads a face only when a note uses it.
import "@fontsource/lora/latin-400.css";
import "@fontsource/lora/latin-400-italic.css";
import "@fontsource/lora/latin-700.css";
import "@fontsource/lora/latin-700-italic.css";
import "@fontsource/caveat/latin-400.css";
import "@fontsource/caveat/latin-700.css";
import "@fontsource/jetbrains-mono/latin-400.css";
import "@fontsource/jetbrains-mono/latin-400-italic.css";
import "@fontsource/jetbrains-mono/latin-700.css";
import "@fontsource/jetbrains-mono/latin-700-italic.css";
import { t } from "@/i18n/en";
import { readThemePref } from "@/lib/read-theme-pref";
import type { ThemePref } from "@/lib/theme-pref";
import { RecoveryForwarder } from "./RecoveryForwarder";
import { Providers } from "./providers";
import styles from "./layout.module.css";
import { THEME_COLOR_DARK, THEME_COLOR_LIGHT } from "./theme-color";

export const metadata: Metadata = {
  title: t("appName"),
  description: t("tagline"),
  openGraph: { siteName: t("appName"), title: t("appName"), description: t("tagline"), type: "website" },
  appleWebApp: { capable: true, title: t("appName"), statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

const COLOR_SCHEME = { light: "light", dark: "dark", system: "light dark" } as const;

const THEME_COLOR: Record<ThemePref, Viewport["themeColor"]> = {
  light: THEME_COLOR_LIGHT,
  dark: THEME_COLOR_DARK,
  system: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLOR_LIGHT },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLOR_DARK },
  ],
};

// Page zoom stays enabled (accessibility). Safe-area insets are applied on <body> in globals.css. The colour scheme and
// browser chrome colour follow the reader's theme cookie, so UA controls and the first paint match it.
export async function generateViewport(): Promise<Viewport> {
  const pref = await readThemePref();
  return { themeColor: THEME_COLOR[pref], viewportFit: "cover", colorScheme: COLOR_SCHEME[pref] };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const pref = await readThemePref();
  // data-theme on the server HTML sets color-scheme (reset.css) for the first paint, before Theme hydrates; system
  // leaves it off, so the page follows the OS with no script.
  return (
    <html lang="en" className={styles.rootHtml} data-theme={pref === "system" ? undefined : pref}>
      <body className={styles.rootBody}>
        <Providers mode={pref}>
          <RecoveryForwarder />
          {children}
        </Providers>
      </body>
    </html>
  );
}
