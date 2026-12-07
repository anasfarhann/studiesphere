"use client";

import { StatusDot } from "@astryxdesign/core/StatusDot";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { t, type en } from "@/i18n/en";
import { Card } from "@/ui/kit";
import type { SaveState } from "../persistence/store";
import styles from "./Notices.module.css";

const LABEL: Record<SaveState, keyof typeof en> = {
  saved: "saveSaved",
  saving: "saveSaving",
  offline: "saveOffline",
  error: "saveError",
};

const DOT: Record<SaveState, "success" | "accent" | "warning" | "error"> = {
  saved: "success",
  saving: "accent",
  offline: "warning",
  error: "error",
};

/** `parked`: some batches were refused by the server and set aside (kept on this device). */
export function SaveStatus({ state, parked = false }: { state: SaveState; parked?: boolean }) {
  const text = t(parked && state === "error" ? "saveParked" : LABEL[state]);
  return (
    <Card
      role="status"
      aria-live="polite"
      aria-label={t("saveStatusLabel")}
      data-testid="save-status"
      data-state={state}
      elevation="med"
      padding={3}
      className={styles.notice}
    >
      <HStack align="center" gap={2}>
        {/* The text next to it says the same thing, so the dot is hidden from assistive tech. */}
        <StatusDot aria-hidden="true" variant={DOT[state]} label={text} />
        <Text type="label">{text}</Text>
      </HStack>
    </Card>
  );
}
