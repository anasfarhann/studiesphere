import { VStack } from "@astryxdesign/core/VStack";
import { notFound } from "next/navigation";
import { DevCanvas } from "./DevCanvas";
import styles from "./page.module.css";

/** Dev-only canvas without sign-in, used by e2e tests. 404 in production. */
export default function DevCanvasPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <VStack as="main" className={styles.canvasMain}>
      <DevCanvas />
    </VStack>
  );
}
