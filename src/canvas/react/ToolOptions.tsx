"use client";

import { useId, useSyncExternalStore } from "react";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Slider } from "@astryxdesign/core/Slider";
import { Switch } from "@astryxdesign/core/Switch";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { Divider } from "@astryxdesign/core/Divider";
import { HStack } from "@astryxdesign/core/HStack";
import { t } from "@/i18n/en";
import type { Editor } from "../editor";
import { addPreset, clampSize, MAX_PRESET_COUNT, PRESET_SLOTS, removePreset, resetPresets, savePreset, SIZE_RANGE, type StrokeToolId, type ToolSettings } from "../settings/tool-settings";
import { HIGHLIGHTER_ALPHA } from "../model/stroke-style";
import { ColorSwatches } from "./ColorSwatches";
import { TextStyleControls } from "./TextStyleControls";
import styles from "./ToolOptions.module.css";
import { useTextStyle } from "./useTextStyle";

export type OptionsToolId = keyof typeof SIZE_RANGE;
export const OPTION_TOOLS: ReadonlyArray<string> = ["pen", "highlighter", "eraser", "text"];
export const hasOptions = (id: string): id is OptionsToolId => OPTION_TOOLS.includes(id);

const SIZE_LABEL = { pen: "sizePen", highlighter: "sizeHighlighter", eraser: "sizeEraser", text: "sizeText" } as const;

/** Text colours come from the pen presets. */
function presetsFor(s: ToolSettings, tool: OptionsToolId): string[] {
  if (tool === "pen" || tool === "text") return s.pen.presets;
  if (tool === "highlighter") return s.highlighter.presets;
  return [];
}

/** The settings strip under the tool pill: size, the tool's own controls and colour, bound to the editor's settings. */
/**
 * `layout`: "strip" (default) is the row under the toolbar; "panel" stacks the same controls in a column, for the
 * narrow text options panel on a selected text box.
 */
export function ToolOptions({ editor, tool, layout = "strip" }: { editor: Editor; tool: OptionsToolId; layout?: "strip" | "panel" }) {
  const s = useSyncExternalStore(
    (cb) => editor.onSettingsChange(cb),
    () => editor.settings,
    () => editor.settings,
  );
  // For text the options show (and change) the box being typed in or selected, else the next-box settings.
  const textStyle = useTextStyle(editor);
  const size = tool === "text" ? textStyle.size : s[tool].size;
  const [min, max] = SIZE_RANGE[tool];
  const hasColor = tool !== "eraser";
  const color = tool === "eraser" ? "" : tool === "text" ? textStyle.color : s[tool].color;
  const presets = presetsFor(s, tool);

  const presetTool: StrokeToolId = tool === "highlighter" ? "highlighter" : "pen";
  const snapHintId = useId();

  const setSize = (n: number) => {
    const v = clampSize(tool, n);
    if (tool === "text") editor.restyleText({ fontSize: v }, { live: true });
    editor.updateSettings((cur) => ({ ...cur, [tool]: { ...cur[tool], size: v } }), { deferSave: true });
  };
  const setColor = (c: string, opts?: { deferSave?: boolean }) => {
    if (tool === "text") editor.restyleText({ color: c }, { live: opts?.deferSave });
    editor.updateSettings((cur) => ({ ...cur, [tool]: { ...cur[tool], color: c } }), opts);
  };
  const has = (c: string) => presets.some((p) => p.toLowerCase() === c.toLowerCase());
  const full = presets.length >= MAX_PRESET_COUNT;

  const addCurrent = (c: string): string => {
    if (has(c)) return t("colorAlready");
    if (full) return t("colorFull");
    editor.updateSettings((cur) => addPreset(cur, presetTool, c));
    return t("colorAdded", { hex: c });
  };
  const removeAt = (c: string): string => {
    editor.updateSettings((cur) => removePreset(cur, presetTool, c));
    return t("colorRemoved", { hex: c });
  };
  // The protected slots are the first three, whatever colours they hold now.
  const isDefault = (c: string) => presets.slice(0, PRESET_SLOTS).some((d) => d.toLowerCase() === c.toLowerCase());
  const saveAt = (index: number, c: string): string => {
    if (has(c)) return t("colorAlready");
    editor.updateSettings((cur) => savePreset(cur, presetTool, index, c));
    return t("colorSaved", { hex: c });
  };
  const resetAll = (): string => {
    editor.updateSettings((cur) => resetPresets(cur, presetTool));
    return t("colorWasReset");
  };
  const picking = useSyncExternalStore(
    (cb) => editor.onEyedropperChange(cb),
    () => editor.eyedropper === "armed",
    () => false,
  );
  const toggleEyedropper = () => {
    if (picking) editor.cancelEyedropper();
    else editor.armEyedropper((c) => setColor(c));
  };

  const endDrag = () => {
    editor.flushSettings();
    if (tool === "text") editor.commitTextStyle();
  };

  const inStrip = layout === "strip";
  return (
    // One strip under the tool pill: size first, then the tool's own controls, then colour. It wraps on narrow
    // screens; the colour wheel and preset editing open as a full-width row underneath.
    <HStack
      wrap="wrap"
      align="center"
      gap={3}
      paddingInline={2}
      paddingBlock={1}
      data-testid={inStrip ? "tool-strip" : undefined}
      className={inStrip ? styles.strip : styles.panel}
      // Tapping an option must not pull focus out of a text box being typed in (it would end the edit). The size
      // slider and the hex field are the exceptions: they need focus to work.
      onMouseDown={tool === "text" ? (e) => { if (!(e.target instanceof Element && e.target.closest(`input, .${styles.size}`))) e.preventDefault(); } : undefined}
      data-keeps-text-open={tool === "text" ? "" : undefined}
    >
      <HStack align="center" gap={2} className={styles.sizeGroup}>
        <Slider
          label={t(SIZE_LABEL[tool])}
          isLabelHidden
          min={min}
          max={max}
          step={1}
          value={size}
          valueDisplay="text"
          formatValue={(n) => t("sizePx", { n })}
          onChange={setSize}
          onChangeEnd={endDrag}
          onBlur={endDrag}
          containerClassName={styles.size}
        />
        {tool === "pen" || tool === "highlighter" ? (
          // The preview dot's size and colour are the setting being shown, so they stay inline.
          <div aria-label={t("sizePreview")} role="img" className={styles.preview}>
            <span
              data-testid="size-preview"
              className={styles.dot}
              style={{ width: size, height: size, backgroundColor: color, opacity: tool === "highlighter" ? HIGHLIGHTER_ALPHA : undefined }}
            />
          </div>
        ) : null}
      </HStack>
      {tool === "eraser" ? (
        <>
          <Divider orientation="vertical" variant="strong" className={styles.rule} />
          <SegmentedControl
            label={t("eraserMode")}
            size="lg"
            value={s.eraser.mode}
            onChange={(m) => editor.updateSettings((cur) => ({ ...cur, eraser: { ...cur.eraser, mode: m as "stroke" | "pixel" } }))}
          >
            {(["pixel", "stroke"] as const).map((m) => (
              <SegmentedControlItem key={m} value={m} label={t(m === "stroke" ? "eraserModeStroke" : "eraserModePixel")} className={styles.mode} />
            ))}
          </SegmentedControl>
        </>
      ) : null}
      {tool === "text" ? (
        <>
          <Divider orientation="vertical" variant="strong" className={styles.rule} />
          <TextStyleControls editor={editor} />
        </>
      ) : null}
      {hasColor ? (
        <>
          <Divider orientation="vertical" variant="strong" className={styles.rule} />
          <ColorSwatches
            key={tool}
            layout={layout}
            presets={presets}
            value={color}
            onPick={(c) => setColor(c)}
            onWheelChange={(c) => setColor(c, { deferSave: true })}
            onWheelCommit={endDrag}
            editing={{ isDefault, add: addCurrent, remove: removeAt, save: saveAt, reset: resetAll }}
            eyedropper={{ active: picking, onToggle: toggleEyedropper }}
          />
        </>
      ) : null}
      {tool === "pen" || tool === "highlighter" ? (
        <>
          <Divider orientation="vertical" variant="strong" className={styles.rule} />
          <Switch
            label={t("snapToShape")}
            value={s[tool].snap}
            aria-describedby={snapHintId}
            onChange={() => editor.updateSettings((cur) => ({ ...cur, [tool]: { ...cur[tool], snap: !cur[tool].snap } }))}
            className={styles.snap}
          />
          <VisuallyHidden id={snapHintId}>{t("snapToShapeHint")}</VisuallyHidden>
        </>
      ) : null}
    </HStack>
  );
}
