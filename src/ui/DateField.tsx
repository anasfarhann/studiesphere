"use client";

import { useState } from "react";
import type { ISODateString } from "@astryxdesign/core/Calendar";
import { DateInput } from "@astryxdesign/core/DateInput";
import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import styles from "./DateField.module.css";

/**
 * A date as an ISO `YYYY-MM-DD` string (`undefined` while empty or unreadable), posted as `name` through a hidden
 * input, because the Astryx DateInput has no form name. Typed dates are read day-first (`en-MY`, scoped to this field
 * only) and the committed date shows the month spelled out, so 03/04/2010 can't be mistaken for 4 March.
 * Text the field can't read (half-typed, 30 Feb) keeps the user's text on screen but is never posted: the hidden input
 * is emptied, `unreadableMessage` shows, and `onUnreadableChange(true)` tells a controlled form to refuse, so an older
 * valid date can't be submitted by mistake. No min/max on purpose: out-of-range dates reach the form's own validation,
 * which gives the specific message.
 */
export function DateField({
  label,
  name,
  value,
  onChange,
  placeholder,
  error,
  unreadableMessage,
  onUnreadableChange,
}: {
  label: string;
  name: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  placeholder?: string;
  error?: string;
  /** Shown while the typed text can't be read as a date. */
  unreadableMessage: string;
  /** Called with true while the typed text is rejected, false once it is readable or replaced. */
  onUnreadableChange?: (unreadable: boolean) => void;
}) {
  const [unreadable, setUnreadable] = useState(false);
  const message = unreadable ? unreadableMessage : error;
  return (
    <InternationalizationProvider locale="en-MY">
      <DateInput
        label={label}
        value={value as ISODateString | undefined}
        onChange={(v) => {
          setUnreadable(false);
          onUnreadableChange?.(false);
          onChange(v);
        }}
        onEntryErrorChange={(entry) => {
          setUnreadable(entry !== null);
          onUnreadableChange?.(entry !== null);
        }}
        placeholder={placeholder}
        format="date_long"
        controlClassName={styles.control}
        size="lg"
        status={message ? { type: "error", message } : undefined}
      />
      <input type="hidden" name={name} value={unreadable ? "" : (value ?? "")} />
    </InternationalizationProvider>
  );
}
