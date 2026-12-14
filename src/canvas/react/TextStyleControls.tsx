"use client";

import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { ToggleButton, ToggleButtonGroup } from "@astryxdesign/core/ToggleButton";
import { VStack } from "@astryxdesign/core/VStack";
import { t } from "@/i18n/en";
import type { Editor } from "../editor";
import { FONT_FAMILY, TEXT_FONTS } from "../model/text-style";
import type { TextFont } from "../settings/tool-settings";
import styles from "./TextStyleControls.module.css";
import { useTextStyle } from "./useTextStyle";

const FONT_LABEL = { sans: "fontSans", serif: "fontSerif", hand: "fontHand", mono: "fontMono" } as const;

type Toggle = "bold" | "italic" | "underline";
const TOGGLES: { key: Toggle; label: "textBold" | "textItalic" | "textUnderline"; glyph: string; glyphClass: string }[] = [
  { key: "bold", label: "textBold", glyph: "B", glyphClass: styles.bold },
  { key: "italic", label: "textItalic", glyph: "I", glyphClass: styles.italic },
  { key: "underline", label: "textUnderline", glyph: "U", glyphClass: styles.underline },
];

/** Font picker (each name set in its own font) and Bold / Italic / Underline toggles for text. */
export function TextStyleControls({ editor }: { editor: Editor }) {
  const style = useTextStyle(editor);

  // The box first (so the options reflect it), then the settings used for the next new box.
  const setFont = (font: TextFont) => {
    editor.restyleText({ font });
    editor.updateSettings((cur) => ({ ...cur, text: { ...cur.text, font } }));
  };
  const toggle = (key: Toggle) => {
    const value = !style[key];
    editor.restyleText({ [key]: value });
    editor.updateSettings((cur) => ({ ...cur, text: { ...cur.text, [key]: value } }));
  };
  const on = TOGGLES.filter((b) => style[b.key]).map((b) => b.key);

  return (
    <VStack gap={1} className={styles.controls}>
      <SegmentedControl label={t("textFont")} size="lg" layout="fill" value={style.font} onChange={(f) => setFont(f as TextFont)}>
        {TEXT_FONTS.map((f) => (
          <SegmentedControlItem key={f} value={f} label={t(FONT_LABEL[f])} className={styles.font} style={{ fontFamily: FONT_FAMILY[f] }} />
        ))}
      </SegmentedControl>
      <ToggleButtonGroup
        type="multiple"
        label={t("textStyle")}
        size="lg"
        value={on}
        onChange={(next) => {
          // The group reports the whole new selection; exactly one toggle differs from the current one.
          for (const b of TOGGLES) if (next.includes(b.key) !== style[b.key]) toggle(b.key);
        }}
      >
        {TOGGLES.map((b) => (
          <ToggleButton
            key={b.key}
            value={b.key}
            isIconOnly
            size="lg"
            label={t(b.label)}
            className={styles.toggle}
            icon={<span className={b.glyphClass}>{b.glyph}</span>}
          />
        ))}
      </ToggleButtonGroup>
    </VStack>
  );
}
