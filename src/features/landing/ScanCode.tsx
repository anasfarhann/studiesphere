"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import styles from "./landing.module.css";

/**
 * A code that opens sign-up on another device. It points at this site's own sign-up page, whatever address the page
 * was opened at, so it's drawn in the browser once the address is known. Shown on laptop widths only (CSS).
 */
export function ScanCode({ alt }: { alt: string }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const url = new URL("/signup", window.location.origin).toString();
    QRCode.toDataURL(url, { margin: 1, width: 320, errorCorrectionLevel: "M" }).then(
      (data) => live && setSrc(data),
      () => live && setSrc(null),
    );
    return () => {
      live = false;
    };
  }, []);

  return (
    <span className={styles.qr}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a generated data URL, not a static asset */}
      {src ? <img src={src} alt={alt} width={160} height={160} /> : <span className={styles.qrBlank} aria-hidden="true" />}
    </span>
  );
}
