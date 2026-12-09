"use client";

import { StatusDot } from "@astryxdesign/core/StatusDot";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { useState } from "react";
import { t, type en } from "@/i18n/en";
import { Card } from "@/ui/kit";
import { motion } from "@/ui/motion";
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
  // The dot pulses once each time the state turns to "saved" (not on first render): the key bump restarts the animation.
  const [seen, setSeen] = useState({ state, pulses: 0 });
  if (seen.state !== state) setSeen({ state, pulses: state === "saved" ? seen.pulses + 1 : seen.pulses });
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
        <StatusDot key={seen.pulses} aria-hidden="true" variant={DOT[state]} label={text} className={seen.pulses > 0 ? motion.pulseOnce : undefined} />
        <Text type="label">{text}</Text>
      </HStack>
    </Card>
  );
}
