"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type Ref, type RefObject } from "react";
import { Divider } from "@astryxdesign/core/Divider";
import { HStack } from "@astryxdesign/core/HStack";
import { ToggleButton, ToggleButtonGroup } from "@astryxdesign/core/ToggleButton";
import { Toolbar as AstryxToolbar } from "@astryxdesign/core/Toolbar";
import { t, type en } from "@/i18n/en";
import { Card } from "@/ui/kit";
import { IconButton } from "@/ui/Button";
import { Icon, type IconName } from "@/ui/icons";
import type { ToolId } from "../tools/tool";
import { hasOptions } from "./ToolOptions";
import styles from "./Toolbar.module.css";

export interface ToolbarProps {
  tool: ToolId;
  onTool: (id: ToolId) => void;
  /**
   * Content of the tool's settings, shown inside the tool box under the buttons for the pen, highlighter, eraser or text
   * tool. The bar opens on the tool row alone; tapping the active tool shows or hides its settings, as in GoodNotes.
   */
  renderOptions?: (tool: ToolId) => ReactNode;
  /**
   * The drawing surface. A press on it (finger, Pencil or mouse) folds the settings away and still reaches the page,
   * so the stroke that starts there draws. The text tool's settings stay: they style the box being typed in.
   */
  surfaceRef?: RefObject<HTMLElement | null>;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  /** Shows the Photo button when set; called with the picked (or camera) image. */
  onPhoto?: (file: File) => void;
  /** Shows the Record button when set; called straight from the tap (microphone prompt needs the gesture). */
  onRecord?: () => void;
  recordDisabled?: boolean;
  /** Shows the Page history button when set. */
  onHistory?: () => void;
  /** Left of the bar: the title pill (back link, page title and folder). */
  left?: ReactNode;
  /** Right of the bar, after undo/redo/history: the save status pill. */
  status?: ReactNode;
  /** Hides the open settings strip (kept mounted) while the page itself must be visible, e.g. during an eyedropper pick. */
  optionsHidden?: boolean;
  /** The bar element, so the host can measure it (panels sit below it). */
  barRef?: Ref<HTMLDivElement>;
  /** View only: just the title and status, no tool box or undo/redo. */
  readOnly?: boolean;
}

const TOOLS: ReadonlyArray<{ id: ToolId; icon: IconName; label: keyof typeof en }> = [
  { id: "pen", icon: "pen", label: "toolPen" },
  { id: "highlighter", icon: "highlighter", label: "toolHighlighter" },
  { id: "eraser", icon: "eraser", label: "toolEraser" },
  { id: "lasso", icon: "lasso", label: "toolLasso" },
  { id: "text", icon: "text", label: "toolText" },
  { id: "hand", icon: "hand", label: "toolHand" },
];

/**
 * The canvas top bar, floating over the drawing: title pill, tool box (the tools, and the picked tool's settings
 * under a rule in the same box), undo/redo/history and save status. The bar itself ignores pointer events so strokes can start between the pills.
 */
export function Toolbar({ tool, onTool, renderOptions, surfaceRef, canUndo, canRedo, onUndo, onRedo, onPhoto, onRecord, recordDisabled, onHistory, left, status, optionsHidden, barRef, readOnly = false }: ToolbarProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  // The bar opens on the tool row alone, so the settings don't cover the page; tapping the active tool shows or hides
  // them, and picking another tool folds them away.
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  }, []);
  const showOptions = open && !!renderOptions && hasOptions(tool);
  useEffect(() => {
    if (!showOptions || optionsHidden) return;
    // Escape hides the strip, from inside it or from the tool that shows it.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const n = e.target as Node;
      if (popRef.current?.contains(n) || triggerRef.current?.contains(n)) close(true);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [showOptions, optionsHidden, close]);
  useEffect(() => {
    // A press on the page folds the settings away. It isn't stopped: the stroke it starts still draws, as a tap
    // outside the selection menu still reaches the page. While hidden (eyedropper pick, history) the press is the
    // pick, and the settings come back after it. Text keeps them: they style the box the tap places.
    const surface = surfaceRef?.current;
    if (!showOptions || optionsHidden || !surface || tool === "text") return;
    const onDown = () => setOpen(false);
    surface.addEventListener("pointerdown", onDown);
    return () => surface.removeEventListener("pointerdown", onDown);
  }, [showOptions, optionsHidden, surfaceRef, tool]);
  // The settings sit under the tools, whose top varies (the bar wraps on phones): cap them at the viewport bottom
  // from their measured top, scrolling inside. The top doesn't depend on the panel's height, so one pass is enough.
  useLayoutEffect(() => {
    const pop = popRef.current;
    if (!showOptions || !pop) return;
    const measure = () => pop.style.setProperty("--tool-options-top", `${Math.max(0, pop.getBoundingClientRect().top)}px`);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [showOptions]);
  const pick = (id: ToolId) => {
    if (id === tool && renderOptions && hasOptions(id)) {
      setOpen((v) => !v);
      return;
    }
    setOpen(false);
    onTool(id);
  };
  const hasInserts = !!(onPhoto || onRecord);

  return (
    <HStack ref={barRef} data-testid="canvas-topbar" wrap="wrap" justify="between" align="start" gap={3} padding={3} className={styles.bar}>
      {/* A plain wrapper: it only hands pointer events back to the title pill inside the click-through bar. */}
      <div className={styles.left}>{left}</div>
      {readOnly ? null : (
      <HStack justify="center" className={styles.center}>
        {/* One rounded box: the tool buttons on top and, under a rule, the picked tool's settings. */}
        <Card elevation="med" padding={0} className={styles.box} data-testid="tool-box" data-settings={showOptions && !optionsHidden ? "open" : undefined}>
          <AstryxToolbar
            label={t("drawingTools")}
            size="lg"
            className={styles.pill}
            startContent={
              // One row with photo and record after a vertical divider when it fits; on phones an even six-column grid
              // (Toolbar.module.css): the drawing tools on the first row, a rule, the inserts under the first columns.
              <HStack align="center" className={styles.tools}>
                <ToggleButtonGroup
                  label={t("drawingTools")}
                  size="lg"
                  value={tool}
                  onChange={(next) => pick((next as ToolId | null) ?? tool)}
                  className={styles.group}
                >
                  {TOOLS.map((x) => (
                    <ToggleButton
                      key={x.id}
                      ref={tool === x.id ? triggerRef : undefined}
                      value={x.id}
                      isIconOnly
                      label={t(x.label)}
                      size="lg"
                      className={styles.tool}
                      icon={<Icon name={x.icon} size={20} />}
                      aria-haspopup={hasOptions(x.id) ? "true" : undefined}
                      aria-expanded={tool === x.id && hasOptions(x.id) ? showOptions : undefined}
                      aria-controls={tool === x.id && showOptions ? "tool-options" : undefined}
                    />
                  ))}
                </ToggleButtonGroup>
                {hasInserts ? (
                  <>
                    {/* Both rules are rendered; the CSS shows the one that fits the layout. */}
                    <Divider orientation="vertical" variant="strong" className={styles.ruleRow} />
                    <Divider variant="strong" className={styles.ruleGrid} />
                    <HStack align="center" className={styles.group}>
                      {onPhoto ? (
                        // click() runs inside the tap handler: iPad Safari only opens the picker from a user gesture.
                        <IconButton icon="photo" label={t("toolPhoto")} tone="panel" className={styles.tool} onClick={() => fileRef.current?.click()} />
                      ) : null}
                      {onRecord ? <IconButton icon="mic" label={t("toolRecord")} tone="panel" className={styles.tool} disabled={recordDisabled} onClick={onRecord} /> : null}
                    </HStack>
                  </>
                ) : null}
              </HStack>
            }
          />
          {/* Native pickers, opened by the buttons above; Astryx has no hidden file input. */}
          {onPhoto ? (
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              data-testid="photo-input"
              aria-label={t("photoPickerLabel")}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) onPhoto(file);
              }}
            />
          ) : null}
          {showOptions ? (
            // Inside the box, under the tools. Hidden (kept mounted) while the page itself must be visible.
            <div style={optionsHidden ? { display: "none" } : undefined} className={styles.optionsWrap} data-tool-settings="">
              <Divider className={styles.optionsRule} />
              <div
                ref={popRef}
                id="tool-options"
                role="group"
                aria-label={t("toolOptions", { tool: t(TOOLS.find((x) => x.id === tool)?.label ?? "toolPen") })}
                className={styles.options}
              >
                {renderOptions?.(tool)}
              </div>
            </div>
          ) : null}
        </Card>
      </HStack>
      )}
      <HStack align="center" maxWidth="100%" className={styles.cluster}>
        {/* Each button sits on an opaque base: its own fill is a translucent tint, which in the dark theme would wash
            out over the always-light paper. */}
        {readOnly ? null : (
          <>
            <span className={styles.floating}>
              <IconButton icon="undo" label={t("undo")} disabled={!canUndo} onClick={onUndo} />
            </span>
            <span className={styles.floating}>
              <IconButton icon="redo" label={t("redo")} disabled={!canRedo} onClick={onRedo} />
            </span>
          </>
        )}
        {onHistory ? (
          <span className={styles.floating}>
            <IconButton icon="history" label={t("toolHistory")} onClick={onHistory} />
          </span>
        ) : null}
        {status}
      </HStack>
    </HStack>
  );
}
