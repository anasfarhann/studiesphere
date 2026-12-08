"use client";

import Link from "next/link";
import { useState, type ReactElement } from "react";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { VStack } from "@astryxdesign/core/VStack";
import { Popover } from "@astryxdesign/core/Popover";
import { SideNav, SideNavItem, SideNavSection } from "@astryxdesign/core/SideNav";
import { Text } from "@astryxdesign/core/Text";
import { NewPageForm } from "@/features/library/NewPageForm";
import { clearDeviceClipboard } from "@/canvas/clipboard";
import { t } from "@/i18n/en";
import { Icon, type IconName } from "./icons";
import { Wordmark } from "./Logo";
import styles from "./AppRail.module.css";

export type RailAccount = { email: string; signOut: () => void | Promise<void> };

/** "settings" matches no destination: on /app/settings nothing in the rail is current and the Settings trigger is shown pressed. */
export type RailSection = "home" | "folders" | "timetable" | "flashcards" | "quiz" | "settings";

type Dest = { href: string; label: string; icon: IconName; on: (a: RailSection) => boolean };

// Home and Folders point at the same place, so they are one item (keeps the phone bar inside 320 px).
const DESTINATIONS: Dest[] = [
  { href: "/app", label: t("navHome"), icon: "home", on: (a) => a === "home" || a === "folders" },
  { href: "/app/timetable", label: t("navTimetable"), icon: "calendar", on: (a) => a === "timetable" },
  { href: "/app/flashcards", label: t("navFlashcards"), icon: "cards", on: (a) => a === "flashcards" },
  { href: "/app/quiz", label: t("navQuiz"), icon: "trophy", on: (a) => a === "quiz" },
];

/** Account panel in an Astryx Popover: the signed-in email, a link to Settings, and sign-out (which first clears the device clipboard). */
function AccountMenu({ account, trigger, placement }: { account?: RailAccount; trigger: ReactElement; placement: "above" | "end" }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover isOpen={open} onOpenChange={setOpen} label={t("navAccount")} placement={placement} alignment="end" width="15rem"
      content={
        <VStack gap={3}>
          {account ? (
            <>
              <Text type="supporting" maxLines={1}>{account.email}</Text>
              <Button href="/app/settings" variant="secondary" size="lg" label={t("navSettings")} onClick={() => setOpen(false)} width="100%" className={styles.item} />
              <form action={account.signOut} onSubmit={() => clearDeviceClipboard()} className={styles.menuForm}>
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
 * Navigation: an Astryx SideNav column on >= md, a bottom bar built from Astryx buttons below it.
 * Sign-out lives in the Settings popover.
 */
export function AppRail({ active, account }: { active: RailSection; account?: RailAccount }) {
  return (
    <>
      <div className={styles.wide}>
        <SideNav
          aria-label={t("navMain")}
          header={
            <Link href="/app" aria-label={t("navHomeLogo")} className={styles.item}>
              <Wordmark size={32} />
            </Link>
          }
          topContent={<NewPageForm variant="pill" />}
          footer={
            <AccountMenu
              account={account}
              placement="end"
              trigger={<Button variant={active === "settings" ? "secondary" : "ghost"} size="lg" label={t("navSettings")} icon={<Icon name="settings" />} className={styles.item} />}
            />
          }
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
              />
            ))}
          </SideNavSection>
        </SideNav>
      </div>

      <nav aria-label={t("navMain")} data-shell-bar className={styles.phone}>
        <HStack gap={1} hAlign="around" vAlign="center">
          <NewPageForm variant="rail" className={styles.item} />
          {DESTINATIONS.map((d) => (
            <Button
              key={d.href}
              isIconOnly
              href={d.href}
              label={d.label}
              size="lg"
              variant={d.on(active) ? "primary" : "secondary"}
              aria-current={d.on(active) ? "page" : undefined}
              icon={<Icon name={d.icon} size={20} />}
              className={styles.item}
            />
          ))}
          <AccountMenu
            account={account}
            placement="above"
            trigger={<Button isIconOnly variant={active === "settings" ? "primary" : "secondary"} size="lg" label={t("navSettings")} icon={<Icon name="settings" size={20} />} className={styles.item} />}
          />
        </HStack>
      </nav>
    </>
  );
}
