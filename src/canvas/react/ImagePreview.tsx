"use client";

import { useEffect, useRef, useState } from "react";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { t } from "@/i18n/en";
import { Dialog } from "@/ui/Dialog";
import { Button } from "@/ui/kit";
import type { ImageEl } from "../model/types";
import { validCrop } from "../tools/image-crop";
import styles from "./ImagePreview.module.css";

/** Room kept for the dialog's padding, heading and the viewport margin (CSS). */
const CHROME = "9rem";
/** The "Show whole photo" row (12px gap + 44px button) plus slack, reserved only while that row is shown. */
const TOGGLE_ROW = "4.5rem";

export interface ImagePreviewProps {
  image: ImageEl;
  resolveUrl: (assetPath: string) => Promise<string>;
  onClose: () => void;
}

/**
 * In-app lightbox for one photo: the part the page shows (its crop; a toggle shows the whole photo), as large as fits the viewport, at the full
 * resolution of the stored original. Escape, the close button or a backdrop tap close it; focus returns.
 */
export function ImagePreview({ image, resolveUrl, onClose }: ImagePreviewProps) {
  const [loaded, setLoaded] = useState<{ path: string; url: string | null } | null>(null);
  const path = image.assetPath;
  // The latest resolver, without re-fetching when the parent passes a new function.
  const resolveRef = useRef(resolveUrl);
  useEffect(() => {
    resolveRef.current = resolveUrl;
  });
  useEffect(() => {
    let live = true;
    resolveRef.current(path).then(
      (url) => live && setLoaded({ path, url }),
      () => live && setLoaded({ path, url: null }),
    );
    return () => {
      live = false;
    };
  }, [path]);
  const state = loaded?.path === path ? loaded : null;
  const [failed, setFailed] = useState<string | null>(null);

  const [whole, setWhole] = useState(false);
  const cropped = validCrop(image.crop);
  const crop = (!whole && cropped) || { x: 0, y: 0, w: 1, h: 1 };
  // The frame's shape follows what is shown: the card's, or the whole photo's (the card's shape undone by the crop).
  const cardAspect = image.w > 0 && image.h > 0 ? image.w / image.h : 1;
  const aspect = whole && cropped ? cardAspect * (cropped.h / cropped.w) : cardAspect;
  const broken = state?.url === null || failed === state?.url;
  return (
    <Dialog title={t("imagePreviewTitle")} onClose={onClose} wide>
      <VStack gap={3}>
        <HStack justify="center">
          {/* The frame's size and the photo's place in it come from code (the crop), so it is a positioned box. */}
          <div
            data-testid="image-preview-frame"
            className={styles.previewFrame}
            style={{
              aspectRatio: `${aspect}`,
              width: `min(100%, calc((100dvh - ${CHROME}${cropped ? ` - ${TOGGLE_ROW}` : ""}) * ${aspect}))`,
            }}
          >
            {state?.url && !broken ? (
              // eslint-disable-next-line @next/next/no-img-element -- a signed, short-lived storage URL; not for next/image
              <img
                src={state.url}
                alt={t("imagePreviewTitle")}
                draggable={false}
                onError={() => setFailed(state.url)}
                className={styles.previewImage}
                style={{
                  left: `${(-crop.x / crop.w) * 100}%`,
                  top: `${(-crop.y / crop.h) * 100}%`,
                  width: `${100 / crop.w}%`,
                  height: `${100 / crop.h}%`,
                }}
              />
            ) : null}
            {broken ? (
              <Text as="p" className={styles.previewUnavailable}>
                {t("imagePreviewUnavailable")}
              </Text>
            ) : null}
          </div>
        </HStack>
        {cropped ? (
          <HStack justify="center">
            <Button variant="ghost" aria-pressed={whole} onClick={() => setWhole((w) => !w)}>
              {whole ? t("imagePreviewShowCropped") : t("imagePreviewShowWhole")}
            </Button>
          </HStack>
        ) : null}
      </VStack>
    </Dialog>
  );
}
