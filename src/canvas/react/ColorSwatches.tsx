"use client";

import { useEffect, useRef, useState } from "react";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { VStack } from "@astryxdesign/core/VStack";
import { t } from "@/i18n/en";
import { IconButton } from "@/ui/Button";
import { Button } from "@/ui/kit";
import { ColorWheel } from "./ColorWheel";
import styles from "./ColorSwatches.module.css";

const LONG_PRESS_MS = 500;
const LONG_PRESS_SLOP = 10;

export interface ColorSwatchesProps {
  presets: string[];
  /** The current colour (`#rrggbb`), or "" when there is none (mixed selection). */
  value: string;
  /** A preset was tapped. */
  onPick: (hex: string) => void;
  /** Live colour-wheel changes (every drag move). */
  onWheelChange: (hex: string) => void;
  /** A colour-wheel change finished (pointer up, key, hex entry). */
  onWheelCommit?: () => void;
  /**
   * Preset editing (long-press to remove, "Add to presets", "Save preset", "Reset colours"); omitted, presets are
   * read-only. Each returns the status message. `isDefault` marks the protected slots; `save` replaces preset `index`.
   */
  editing?: {
    isDefault: (hex: string) => boolean;
    add: (hex: string) => string;
    remove: (hex: string) => string;
    save: (index: number, hex: string) => string;
    reset: () => string;
  };
  /** Shows the eyedropper button: `active` while armed, `onToggle` arms or cancels it. */
  eyedropper?: { active: boolean; onToggle: () => void };
  /**
   * "panel" (default): a column, as in the selection menu. "strip": the swatches sit in a row with a colour picker
   * button, for the tool strip; the wheel and preset editing open as a full-width row below, and only then.
   */
  layout?: "panel" | "strip";
}

/**
 * Preset swatches; tapping the selected swatch opens the colour wheel. Shared by the tool options
 * and the selection menu's Colour.
 */
export function ColorSwatches({ presets, value, onPick, onWheelChange, onWheelCommit, editing, eyedropper, layout = "panel" }: ColorSwatchesProps) {
  const strip = layout === "strip";
  const [wheelOpen, setWheelOpen] = useState(false);
  const [message, setMessage] = useState("");
  // The preset last tapped, by colour: "Save preset" replaces it, wherever it is now, with the wheel colour. Kept
  // as a colour (not an index) so removing another preset never retargets Save; gone from the presets, no Save.
  const [anchor, setAnchor] = useState<string | null>(null);
  const anchorIndex = anchor === null ? -1 : presets.findIndex((p) => p.toLowerCase() === anchor.toLowerCase());
  const press = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number } | null>(null);
  const longPressed = useRef(false);

  useEffect(
    () => () => {
      if (press.current) clearTimeout(press.current.timer);
    },
    [],
  );

  const cancelPress = () => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
  };
  const removable = (c: string) => editing !== undefined && !editing.isDefault(c);

  return (
    <>
      <HStack role="group" aria-label={t("colorPresets")} wrap="wrap" align="center" justify={strip ? "start" : "center"} className={strip ? styles.stripRow : undefined}>
        {presets.map((c) => {
          const selected = value.toLowerCase() === c.toLowerCase();
          return (
            <ToggleButton
              key={c}
              value={c}
              isIconOnly
              size="lg"
              label={t("colorPreset", { hex: c })}
              isPressed={selected}
              className={styles.swatch}
              // The swatch is the colour itself, set inline from the preset; the ring marks the selected one.
              icon={<span className={selected ? styles.dotSelected : styles.dot} style={{ backgroundColor: c }} />}
              aria-expanded={selected ? wheelOpen : undefined}
              onPointerDown={(e) => {
                longPressed.current = false;
                cancelPress();
                if (!editing || !removable(c)) return;
                press.current = {
                  x: e.clientX,
                  y: e.clientY,
                  timer: setTimeout(() => {
                    press.current = null;
                    longPressed.current = true;
                    setMessage(editing.remove(c));
                  }, LONG_PRESS_MS),
                };
              }}
              onPointerMove={(e) => {
                const p = press.current;
                if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > LONG_PRESS_SLOP) cancelPress();
              }}
              onPointerUp={cancelPress}
              onPointerLeave={cancelPress}
              onPointerCancel={cancelPress}
              onKeyDown={(e) => {
                if (editing && (e.key === "Delete" || e.key === "Backspace") && removable(c)) {
                  e.preventDefault();
                  setMessage(editing.remove(c));
                }
              }}
              onContextMenu={(e) => e.preventDefault()}
              onClick={() => {
                if (longPressed.current) {
                  longPressed.current = false;
                  return;
                }
                setAnchor(c);
                if (selected) setWheelOpen((o) => !o);
                else onPick(c);
              }}
            />
          );
        })}
        {strip && value ? (
          <IconButton icon="palette" label={t("colorPicker")} active={wheelOpen} tone="panel" aria-expanded={wheelOpen} onClick={() => setWheelOpen((o) => !o)} />
        ) : null}
        {eyedropper ? (
          <IconButton icon="dropper" label={t("eyedropper")} active={eyedropper.active} tone="panel" onClick={eyedropper.onToggle} />
        ) : null}
      </HStack>
      {wheelOpen && value ? (
        <VStack role="group" aria-label={t("colorWheelFor")} align="center" gap={1} className={strip ? styles.fullRow : undefined}>
          <ColorWheel value={value} onChange={onWheelChange} onCommit={onWheelCommit} />
          {editing ? (
            <HStack wrap="wrap" align="center" justify="center" gap={2}>
              <Button variant="primary" size="md" onClick={() => setMessage(editing.add(value))}>
                {t("colorAdd")}
              </Button>
              {anchorIndex >= 0 ? (
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => {
                    const msg = editing.save(anchorIndex, value);
                    // The slot now holds the wheel colour, unless that is already a preset (the save is refused).
                    if (!presets.some((p) => p.toLowerCase() === value.toLowerCase())) setAnchor(value);
                    setMessage(msg);
                  }}
                >
                  {t("colorSave")}
                </Button>
              ) : null}
            </HStack>
          ) : null}
        </VStack>
      ) : null}
      {editing ? (
        // The status line is always there so removals are announced; in the strip it takes a row only while it
        // holds a message, and Reset colours shows with the wheel.
        <VStack align="center" gap={1} className={strip ? (message || (wheelOpen && value) ? styles.fullRow : styles.quiet) : undefined}>
          <Text as="p" type="supporting" justify="center" data-testid="preset-message" role="status" aria-live="polite" className={strip && !message ? styles.quiet : styles.message}>
            {message}
          </Text>
          {!strip || (wheelOpen && value) ? (
            <Button variant="ghost" size="md" onClick={() => setMessage(editing.reset())}>
              {t("colorReset")}
            </Button>
          ) : null}
        </VStack>
      ) : null}
    </>
  );
}
