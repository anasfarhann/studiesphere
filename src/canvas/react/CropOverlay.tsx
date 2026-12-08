"use client";

import { useEffect, useReducer, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { HStack } from "@astryxdesign/core/HStack";
import { t } from "@/i18n/en";
import { Button, Card } from "@/ui/kit";
import type { Editor } from "../editor";
import { CROP_HANDLE_HIT_PX, cropToWorld, type CropHandle } from "../tools/image-crop";
import styles from "./CropOverlay.module.css";

/** Edges first, so a corner (drawn later) wins where hit areas overlap on a small crop. */
const HANDLES: CropHandle[] = ["n", "s", "e", "w", "ne", "nw", "se", "sw"];
const KNOB_PX = 14;

function place(h: CropHandle, l: number, tp: number, w: number, hh: number): [number, number] {
  const x = h.includes("w") ? l : h.includes("e") ? l + w : l + w / 2;
  const y = h.includes("n") ? tp : h.includes("s") ? tp + hh : tp + hh / 2;
  return [x, y];
}

/**
 * Crop mode chrome over the canvas: dimmed outside, crop rectangle with eight handles (44 px hit areas),
 * and Done / Cancel / Reset. Everything outside its controls lets pointer events through to the canvas.
 */
export function CropOverlay({ editor }: { editor: Editor }) {
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => editor.onSelectionChange(tick), [editor]);

  const state = editor.cropState();
  if (!state) return null;

  const cam = editor.camera;
  const [fx0, fy0] = cam.worldToScreen(state.frame.x, state.frame.y);
  const [fx1, fy1] = cam.worldToScreen(state.frame.x + state.frame.w, state.frame.y + state.frame.h);
  const r = cropToWorld(state.frame, state.draft);
  const [cx0, cy0] = cam.worldToScreen(r.x, r.y);
  const [cx1, cy1] = cam.worldToScreen(r.x + r.w, r.y + r.h);
  const cw = cx1 - cx0;
  const ch = cy1 - cy0;

  const local = (e: ReactPointerEvent): [number, number] => {
    const b = root.current?.getBoundingClientRect();
    return [e.clientX - (b?.left ?? 0), e.clientY - (b?.top ?? 0)];
  };
  const down = (h: CropHandle) => (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    const [sx, sy] = local(e);
    if (!editor.cropDragBegin(h, e.pointerId, e.pointerType, sx, sy)) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Pointer already gone.
    }
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture?.(e.pointerId)) return;
    const [sx, sy] = local(e);
    editor.cropDragMove(e.pointerId, sx, sy);
  };
  const end = (e: ReactPointerEvent<HTMLDivElement>) => editor.cropDragEnd(e.pointerId);

  return (
    // The crop chrome is geometry computed in code (frame, rectangle, handles), so it is positioned boxes, not Astryx layout.
    <div ref={root} data-testid="crop-overlay" className={styles.cropOverlay}>
      <div className={styles.cropFrame} style={{ left: fx0, top: fy0, width: fx1 - fx0, height: fy1 - fy0 }}>
        <div className={styles.cropCut} style={{ left: cx0 - fx0, top: cy0 - fy0, width: cw, height: ch }} />
      </div>
      <div data-testid="crop-rect" className={styles.cropRect} style={{ left: cx0, top: cy0, width: cw, height: ch }} />
      {HANDLES.map((h) => {
        // Kept inside the view so a handle of an image that extends past the screen stays reachable.
        const [vw, vh] = editor.viewSize();
        const half = CROP_HANDLE_HIT_PX / 2;
        const [px, py] = place(h, cx0, cy0, cw, ch);
        const x = vw > 0 ? Math.min(Math.max(px, half), vw - half) : px;
        const y = vh > 0 ? Math.min(Math.max(py, half), vh - half) : py;
        const edge = h.length === 1;
        const knobW = edge && (h === "n" || h === "s") ? 28 : KNOB_PX;
        const knobH = edge && (h === "e" || h === "w") ? 28 : KNOB_PX;
        return (
          <div
            key={h}
            data-testid={`crop-handle-${h}`}
            className={styles.cropHandle}
            style={{ left: x - CROP_HANDLE_HIT_PX / 2, top: y - CROP_HANDLE_HIT_PX / 2, width: CROP_HANDLE_HIT_PX, height: CROP_HANDLE_HIT_PX, cursor: `${h}-resize` }}
            onPointerDown={down(h)}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
          >
            <span className={styles.cropKnob} style={{ width: knobW, height: knobH }} />
          </div>
        );
      })}
      <Card
        role="toolbar"
        aria-label={t("cropControls")}
        elevation="med"
        padding={1.5}
        className={styles.cropControls}
        onPointerDown={(e: ReactPointerEvent) => e.stopPropagation()}
      >
        <HStack gap={1}>
          <Button variant="secondary" onClick={() => editor.crop.reset()}>
            {t("cropReset")}
          </Button>
          <Button variant="secondary" onClick={() => editor.crop.cancel()}>
            {t("cropCancel")}
          </Button>
          <Button variant="primary" onClick={() => editor.crop.done()}>
            {t("cropDone")}
          </Button>
        </HStack>
      </Card>
    </div>
  );
}
