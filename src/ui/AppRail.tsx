"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore, type ReactElement } from "react";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Button } from "@astryxdesign/core/Button";
import { Drawer } from "@astryxdesign/core/Drawer";
import { HStack } from "@astryxdesign/core/HStack";
import { Popover } from "@astryxdesign/core/Popover";
import { SideNav, SideNavItem, SideNavSection } from "@astryxdesign/core/SideNav";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { NewMenu } from "@/features/library/NewMenu";
import { clearDeviceData } from "@/canvas/device-data";
import { t } from "@/i18n/en";
import { IconButton } from "./Button";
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

type Dest = { href: string; label: string; icon: IconName; on: (a: RailSection) => boolean };

const DESTINATIONS: Dest[] = [
  { href: "/app", label: t("navHome"), icon: "home", on: (a) => a === "home" },
  { href: "/app/notes", label: t("navNotes"), icon: "book", on: (a) => a === "notes" },
  { href: "/app/timetable", label: t("navTimetable"), icon: "calendar", on: (a) => a === "timetable" },
  { href: "/app/flashcards", label: t("navFlashcards"), icon: "cards", on: (a) => a === "flashcards" },
  { href: "/app/quiz", label: t("navQuiz"), icon: "trophy", on: (a) => a === "quiz" },
];

/** Account panel in an Astryx Popover: the signed-in email, a link to Settings, and sign-out (which first clears what the canvas keeps on this device: the clipboard and tool settings). */
function AccountMenu({ account, trigger, onNavigate }: { account?: RailAccount; trigger: ReactElement; onNavigate: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover isOpen={open} onOpenChange={setOpen} label={t("navAccount")} placement="above" alignment="start" width="15rem"
      content={
        <VStack gap={3}>
          {account ? (
            <>
              <Text type="supporting" maxLines={1}>{account.email}</Text>
              <Button href="/app/settings" variant="secondary" size="lg" label={t("navSettings")} onClick={() => { setOpen(false); onNavigate(); }} width="100%" className={styles.item} />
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

/**
 * The sidebar's contents, shared by the drawer (phones and small tablets) and the docked column (wide screens).
 * `onClose` is only given in the drawer, where the header carries a close button.
 */
function NavBody({ active, account, who, close, onClose }: { active: RailSection; account?: RailAccount; who: string; close: () => void; onClose?: () => void }) {
  return (
    <SideNav
      aria-label={t("navMain")}
      header={
        <HStack align="center" justify="between" gap={2}>
          <Link href="/app" aria-label={t("navHomeLogo")} className={styles.logo} onClick={close}>
            <Wordmark size={32} />
          </Link>
          {onClose && <IconButton icon="close" label={t("navCloseMenu")} tone="panel" onClick={onClose} />}
        </HStack>
      }
      topContent={<NewMenu onNavigate={close} />}
      footer={
        <AccountMenu
          account={account}
          onNavigate={close}
          trigger={
            <Button
              variant={active === "settings" ? "secondary" : "ghost"}
              size="lg"
              label={t("navSettings")}
              // The person's own avatar (their initials) stands in for a settings cog: Settings is their account. The button's
              // name stays "Settings", so the avatar is hidden from assistive tech.
              icon={<span aria-hidden="true" className={styles.avatar}><Avatar name={who} size="sm" tooltip={false} /></span>}
              className={styles.item}
            />
          }
        />
      }
      className={styles.sideNav}
    >
      <SideNavSection title={t("navMain")} isHeaderHidden>
        {DESTINATIONS.map((d) => (
          <SideNavItem
            key={d.href}
            href={d.href}
            label={d.label}
            size="lg"
            icon={<Icon name={d.icon} />}
            isSelected={d.on(active)}
            onClick={close}
          />
        ))}
      </SideNavSection>
    </SideNav>
  );
}

/**
 * Navigation: a slim top bar with the menu button and the Studiesphere wordmark, on every screen size. The menu
 * button opens the sidebar (an Astryx SideNav in a Drawer from the start edge): New page, Home, My Notes, Timetable,
 * Flashcards, Quiz rooms, and at the bottom Settings, shown with the person's own avatar. From 64em the same sidebar
 * stays docked beside the page instead, and the top bar steps aside.
 */
export function AppRail({ active, account }: { active: RailSection; account?: RailAccount }) {
  const path = usePathname();
  // The sidebar remembers the page it was opened on, so arriving on another page closes it (a tap on the current
  // page's own item closes it too).
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn !== null && openOn === path;
  const setOpen = (o: boolean) => setOpenOn(o ? path : null);
  const close = () => setOpen(false);
  const who = account?.name?.trim() || account?.email || t("navAccount");
  const wide = useSyncExternalStore(subscribeWide, readWide, serverWide);

  return (
    <>
      <header data-shell-bar className={styles.bar}>
        <HStack align="center" gap={2}>
          <IconButton icon="menu" label={t("navOpenMenu")} tone="panel" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(true)} />
          <Link href="/app" aria-label={t("navHomeLogo")} className={styles.logo}>
            <Wordmark size={28} />
          </Link>
        </HStack>
      </header>

      <Drawer isOpen={open} onOpenChange={setOpen} side="start" width={300} label={t("navMenu")} padding={0}>
        <NavBody active={active} account={account} who={who} close={close} onClose={close} />
      </Drawer>

      {/* Wide screens keep the sidebar open beside the page, so every screen is one tap away. CSS shows it from 64em. */}
      {wide && (
        <aside data-shell-dock className={styles.dock} aria-label={t("navMenu")}>
          <NavBody active={active} account={account} who={who} close={() => {}} />
        </aside>
      )}
    </>
  );
}
