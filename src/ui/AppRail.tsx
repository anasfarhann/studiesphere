"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, type ReactElement } from "react";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Popover } from "@astryxdesign/core/Popover";
import { SideNav, SideNavItem, SideNavSection } from "@astryxdesign/core/SideNav";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { NewMenu } from "@/features/library/NewMenu";
import { clearDeviceData } from "@/canvas/device-data";
import { t } from "@/i18n/en";
import { Icon, type IconName } from "./icons";
import { Wordmark } from "./Logo";
import styles from "./AppRail.module.css";

const WIDE = "(min-width: 64em)";
const subscribeWide = (onChange: () => void) => {
  if (typeof window.matchMedia !== "function") return () => {};
  const q = window.matchMedia(WIDE);
  q.addEventListener("change", onChange);
  return () => q.removeEventListener("change", onChange);
};
const readWide = () => typeof window.matchMedia === "function" && window.matchMedia(WIDE).matches;
// The server renders the dock too: CSS hides it below 64em, so a wide screen shows it from the first paint, and a
// narrow one drops it after hydration without anything moving.
const serverWide = () => true;

/** The signed-in account: its email, the name the avatar's initials come from, and sign-out. */
export type RailAccount = { email: string; name?: string | null; signOut: () => void | Promise<void> };

/** "settings" matches no destination: on /app/settings nothing in the nav is current and the Settings trigger is shown pressed. */
export type RailSection = "home" | "notes" | "timetable" | "flashcards" | "quiz" | "settings";

type Dest = { href: string; label: string; /** What the bottom bar shows, where a full name does not fit; the link keeps its full name. */ short?: string; icon: IconName; on: (a: RailSection) => boolean };

const DESTINATIONS: Dest[] = [
  { href: "/app", label: t("navHome"), icon: "home", on: (a) => a === "home" },
  { href: "/app/notes", label: t("navNotes"), short: t("navNotesShort"), icon: "book", on: (a) => a === "notes" },
  { href: "/app/timetable", label: t("navTimetable"), icon: "calendar", on: (a) => a === "timetable" },
  { href: "/app/flashcards", label: t("navFlashcards"), icon: "cards", on: (a) => a === "flashcards" },
  { href: "/app/quiz", label: t("navQuiz"), short: t("navQuizShort"), icon: "trophy", on: (a) => a === "quiz" },
];

/** Account panel in an Astryx Popover: the signed-in email, a link to Settings, and sign-out (which first clears what the canvas keeps on this device: the clipboard and tool settings). */
function AccountMenu({ account, trigger, placement }: { account?: RailAccount; trigger: ReactElement; placement: "above" | "below" }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover isOpen={open} onOpenChange={setOpen} label={t("navAccount")} placement={placement} alignment={placement === "above" ? "start" : "end"} width="15rem"
      content={
        <VStack gap={3}>
          {account ? (
            <>
              <Text type="supporting" maxLines={1}>{account.email}</Text>
              <Button href="/app/settings" variant="secondary" size="lg" label={t("navSettings")} onClick={() => setOpen(false)} width="100%" className={styles.item} />
              <form action={account.signOut} onSubmit={() => clearDeviceData()} className={styles.menuForm}>
                <Button type="submit" variant="primary" size="lg" label={t("signOut")} width="100%" className={styles.item} />
              </form>
            </>
          ) : (
            <Text type="supporting">{t("navSettings")}</Text>
          )}
        </VStack>
      }
    >
      {trigger}
    </Popover>
  );
}

/** The person's own avatar (their initials) stands in for a settings cog: Settings is their account. Hidden from assistive tech; the button is named "Settings". */
const face = (who: string) => (
  <span aria-hidden="true" className={styles.avatar}>
    <Avatar name={who} size="sm" tooltip={false} />
  </span>
);

/** The docked sidebar's contents (wide screens). */
function NavBody({ active, account, who }: { active: RailSection; account?: RailAccount; who: string }) {
  return (
    <SideNav
      aria-label={t("navMain")}
      header={
        <Link href="/app" aria-label={t("navHomeLogo")} className={styles.logo}>
          <Wordmark size={32} />
        </Link>
      }
      topContent={<NewMenu />}
      footer={
        <AccountMenu
          account={account}
          placement="above"
          trigger={<Button variant={active === "settings" ? "secondary" : "ghost"} size="lg" label={t("navSettings")} icon={face(who)} className={styles.item} />}
        />
      }
      className={styles.sideNav}
    >
      <SideNavSection title={t("navMain")} isHeaderHidden>
        {DESTINATIONS.map((d) => (
          <SideNavItem key={d.href} href={d.href} label={d.label} size="lg" icon={<Icon name={d.icon} />} isSelected={d.on(active)} />
        ))}
      </SideNavSection>
    </SideNav>
  );
}

/**
 * Navigation. On phones and upright tablets: a slim top bar (the wordmark, New and Settings, shown with the person's
 * own avatar) and a bar along the bottom with the five places, so each is one tap from anywhere. From 64em a sidebar
 * with all of it stays docked beside the page instead, and both bars step aside.
 */
export function AppRail({ active, account }: { active: RailSection; account?: RailAccount }) {
  const who = account?.name?.trim() || account?.email || t("navAccount");
  const wide = useSyncExternalStore(subscribeWide, readWide, serverWide);

  return (
    <>
      <header data-shell-bar className={styles.bar}>
        <HStack align="center" justify="between" gap={2}>
          <Link href="/app" aria-label={t("navHomeLogo")} className={styles.logo}>
            <Wordmark size={28} />
          </Link>
          <HStack align="center" gap={2}>
            <NewMenu alignment="end" />
            <AccountMenu
              account={account}
              placement="below"
              trigger={<Button isIconOnly variant={active === "settings" ? "secondary" : "ghost"} size="lg" label={t("navSettings")} icon={face(who)} className={styles.item} />}
            />
          </HStack>
        </HStack>
      </header>

      {/* The five places. Astryx has no tab bar, so this is a plain nav of links. */}
      <nav data-shell-tabs aria-label={t("navMain")} className={styles.tabs}>
        {DESTINATIONS.map((d) => (
          <Link key={d.href} href={d.href} aria-label={d.label} aria-current={d.on(active) ? "page" : undefined} className={styles.tab}>
            <Icon name={d.icon} size={22} />
            <span aria-hidden="true">{d.short ?? d.label}</span>
          </Link>
        ))}
      </nav>

      {/* Wide screens keep the sidebar open beside the page, so every screen is one tap away. CSS shows it from 64em. */}
      {wide && (
        <aside data-shell-dock className={styles.dock} aria-label={t("navMenu")}>
          <NavBody active={active} account={account} who={who} />
        </aside>
      )}
    </>
  );
}
