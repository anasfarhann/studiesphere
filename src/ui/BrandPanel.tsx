import { Theme } from "@astryxdesign/core/theme";
import { t } from "@/i18n/en";
import { notebookTheme } from "@/themes/notebook/notebook";
import styles from "./BrandPanel.module.css";
import { Wordmark } from "./Logo";

const TABS = [
  { label: "brandTabTimetable", detail: "brandTabTimetableDetail", hue: styles.tabPink },
  { label: "brandTabFlashcards", detail: "brandTabFlashcardsDetail", hue: styles.tabGreen },
  { label: "brandTabQuiz", detail: "brandTabQuizDetail", hue: styles.tabPurple },
] as const;

/** Bar heights of the recording chip's little waveform, in the chip's SVG units. */
const WAVE = [8, 16, 11, 19, 9, 14, 6];

/**
 * One page of handwritten notes, the way the canvas draws it: light paper in every app theme (like the canvas), with
 * three folder tabs on its right edge. Purely decorative: the headline and lead beside it carry the message.
 * On a phone only the tabs are left, as a row of small labels.
 */
function NotebookPage() {
  return (
    <div className={styles.stage} aria-hidden="true">
      <Theme theme={notebookTheme} mode="light">
        <div className={styles.art}>
          <div className={styles.page}>
            <div className={styles.writing}>
              <p className={styles.title}>
                {t("brandNoteTitle")}
                <svg className={styles.underline} viewBox="0 0 300 14" preserveAspectRatio="none">
                  <path d="M2 9 C 60 4, 140 12, 298 5" />
                </svg>
              </p>
              <p className={`${styles.line} ${styles.first}`}>
                <span className={styles.highlight}>{t("brandNoteHighlight")}</span>
              </p>
              <p className={`${styles.line} ${styles.blue}`}>{t("brandNoteBlue")}</p>
              <p className={styles.line}>{t("brandNoteFolds")}</p>
              <p className={styles.line}>{t("brandNoteArea")}</p>

              <svg className={styles.sketch} viewBox="0 0 210 150">
                <ellipse className={styles.inkStroke} cx="105" cy="70" rx="98" ry="58" />
                <path className={styles.redStroke} d="M30 76 C 48 40, 62 40, 74 70 S 100 104, 112 70 S 140 36, 156 70 S 176 96, 186 64" />
                <path className={styles.redStroke} d="M150 128 L 162 148" />
              </svg>
              <span className={styles.sketchLabel}>{t("brandNoteLabel")}</span>

              <span className={styles.recording}>
                <svg className={styles.play} viewBox="0 0 32 32">
                  <circle className={styles.playDisc} cx="16" cy="16" r="16" />
                  <path className={styles.playIcon} d="M13 10 L22 16 L13 22 Z" />
                </svg>
                <svg className={styles.wave} viewBox="0 0 39 20">
                  {WAVE.map((h, i) => (
                    <rect key={i} x={i * 6} y={(20 - h) / 2} width="3" height={h} rx="1.5" />
                  ))}
                </svg>
                {t("brandNoteLecture")}
              </span>
            </div>

            <div className={styles.tabs}>
              {TABS.map((tab) => (
                <p key={tab.label} data-tab="" className={`${styles.tab} ${tab.hue}`}>
                  <b>{t(tab.label)}</b>
                  <span>{t(tab.detail)}</span>
                </p>
              ))}
            </div>
          </div>
        </div>
      </Theme>
    </div>
  );
}

/**
 * The paper desk beside the sign-in form: the Orbit S wordmark, the headline and lead, and one tilted notebook page.
 * Phones and iPad portrait get a compact header (wordmark, headline, the three tabs as labels) so the form follows at
 * once.
 */
export function BrandPanel({ className }: { className?: string }) {
  return (
    // A real <section> carries the landmark: Astryx Card and Section render a div and put aria-label on a bare wrapper.
    <section aria-label={t("brandPanelLabel")} className={[styles.desk, className].filter(Boolean).join(" ")}>
      <Wordmark size={28} className={styles.brand} />
      <p className={styles.headline}>{t("brandHeadline")}</p>
      <p className={styles.lead}>{t("brandSubhead")}</p>
      <NotebookPage />
    </section>
  );
}
