"use client";

import Link from "next/link";
import { LayerProvider } from "@astryxdesign/core/Layer";
import { LinkProvider } from "@astryxdesign/core/Link";
import { Theme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";
import type { ThemePref } from "@/lib/theme-pref";
import { AnchorPositioningPolyfill } from "./AnchorPositioningPolyfill";

// Astryx theme + Next.js client-side routing for every Astryx link + the layer host that mounts the toast viewport
// (FlashNotice and later toasts). `mode` is the reader's theme (the ss-theme cookie, read by the root layout). Toasts
// and anchored layers clear the phone bottom bar by its height (--app-bar-inset, zero from 48em up, where the bar is a
// side nav; see globals.css).
export function Providers({ mode, children }: { mode: ThemePref; children: React.ReactNode }) {
  return (
    <Theme theme={neutralTheme} mode={mode}>
      <LinkProvider component={Link}>
        <LayerProvider inset={{ blockEnd: "var(--app-bar-inset)" }}>
          {children}
          <AnchorPositioningPolyfill />
        </LayerProvider>
      </LinkProvider>
    </Theme>
  );
}
