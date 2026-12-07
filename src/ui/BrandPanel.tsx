import { Badge } from "@astryxdesign/core/Badge";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { t } from "@/i18n/en";
import styles from "./BrandPanel.module.css";
import { Icon, type IconName } from "./icons";
import { Wordmark } from "./Logo";

/** A preview card's head: the tool's icon and name. */
function CardHead({ icon, title }: { icon: IconName; title: string }) {
  return (
    <HStack gap={2} align="center">
      <Icon name={icon} size={16} />
      <Text weight="semibold">{title}</Text>
    </HStack>
  );
}

function NotesPreview() {
  return (
    <Card variant="muted">
      <VStack gap={3}>
        <CardHead icon="pen" title={t("featureNotes")} />
        <Text as="p" type="supporting">
          {t("featureNotesBody")}
        </Text>
        <Card padding={3}>
          <VStack gap={1} className={styles.sample}>
            <Text as="p" size="lg" weight="semibold">
              {t("previewNoteTitle")}
            </Text>
            <Text as="p">{t("previewNoteHighlight")}</Text>
            <Text as="p" color="accent">
              {t("previewNoteLine")}
            </Text>
            <HStack>
              <Badge
                label={t("previewLecture")}
                icon={<Icon name="mic" size={12} />}
              />
            </HStack>
          </VStack>
        </Card>
      </VStack>
    </Card>
  );
}

const CLASSES = [
  { time: "8:00", name: "previewMaths", done: true },
  { time: "10:00", name: "previewBiology", now: true },
  { time: "13:00", name: "previewHistory" },
  { time: "15:00", name: "previewEnglish" },
] as const;

function TimetablePreview() {
  return (
    <Card variant="muted">
      <VStack gap={3}>
        <CardHead icon="calendar" title={t("featureTimetable")} />
        <Card padding={3}>
          <VStack gap={2}>
            <HStack justify="between" gap={2}>
              <Text weight="semibold">{t("previewToday")}</Text>
              <Text type="supporting" color="secondary">
                {t("previewDate")}
              </Text>
            </HStack>
            {CLASSES.map((c) => (
              <HStack key={c.time} gap={2} align="center">
                <Text type="supporting" color="secondary" hasTabularNumbers>
                  <span className={styles.time}>{c.time}</span>
                </Text>
                <Text
                  weight={"now" in c ? "semibold" : "normal"}
                  hasStrikethrough={"done" in c}
                  color={"done" in c ? "secondary" : "primary"}
                >
                  {t(c.name)}
                </Text>
                {"now" in c && <Badge variant="info" label={t("previewNow")} />}
              </HStack>
            ))}
          </VStack>
        </Card>
      </VStack>
    </Card>
  );
}

function FlashcardsPreview() {
  return (
    <Card variant="muted">
      <VStack gap={3}>
        <HStack justify="between" gap={2} wrap="wrap">
          <CardHead icon="cards" title={t("featureFlashcards")} />
          <Text type="supporting" color="secondary">
            {t("previewDue")}
          </Text>
        </HStack>
        <Card padding={3}>
          <VStack gap={3}>
            <Text as="p" weight="medium">
              {t("previewCardQuestion")}
            </Text>
            <HStack gap={2} wrap="wrap">
              <Badge variant="error" label={t("previewAgain")} />
              <Badge variant="success" label={t("previewGotIt")} />
            </HStack>
          </VStack>
        </Card>
      </VStack>
    </Card>
  );
}

const ANSWERS = [
  "previewNucleus",
  "previewMitochondria",
  "previewRibosome",
  "previewGolgi",
] as const;

function QuizPreview() {
  return (
    <Card variant="muted">
      <VStack gap={3}>
        <HStack justify="between" gap={2} wrap="wrap">
          <CardHead icon="trophy" title={t("featureQuiz")} />
          <Badge variant="success" label={t("previewLive")} />
        </HStack>
        <Card padding={3}>
          <Grid columns={2} gap={2}>
            {ANSWERS.map((key) => (
              <Badge
                key={key}
                variant={key === "previewMitochondria" ? "info" : "neutral"}
                label={t(key)}
              />
            ))}
          </Grid>
        </Card>
      </VStack>
    </Card>
  );
}

/** Neutral panel beside the sign-in form: the Orbit S wordmark, the headline and static feature previews. */
export function BrandPanel({ className }: { className?: string }) {
  return (
    // A real <section> carries the landmark: Astryx Card and Section render a div and put aria-label on a bare wrapper.
    <section
      aria-label={t("brandPanelLabel")}
      className={[styles.panel, className].filter(Boolean).join(" ")}
    >
      <Card variant="muted" padding={0} className={styles.surface}>
        <VStack gap={6} className={styles.content}>
          <HStack wrap="wrap" align="center" justify="between" gap={3}>
            <Wordmark size={34} />
            <Badge
              label={t("madeForIpad")}
              icon={<Icon name="pen" size={14} />}
            />
          </HStack>

          <VStack gap={2}>
            <Text as="p" type="display-2" textWrap="balance">
              {t("brandHeadline")}
            </Text>
            <Text as="p" color="secondary">
              {t("brandSubhead")}
            </Text>
          </VStack>

          <Grid
            columns={{ minWidth: 240, max: 2 }}
            gap={3}
            className={styles.previews}
            aria-hidden="true"
          >
            <NotesPreview />
            <TimetablePreview />
            <FlashcardsPreview />
            <QuizPreview />
          </Grid>
        </VStack>
      </Card>
    </section>
  );
}

const TILES: {
  icon: IconName;
  label: "tileNotes" | "tileTimetable" | "tileFlashcards" | "tileQuizzes";
}[] = [
  { icon: "pen", label: "tileNotes" },
  { icon: "calendar", label: "tileTimetable" },
  { icon: "cards", label: "tileFlashcards" },
  { icon: "trophy", label: "tileQuizzes" },
];

/**
 * Compact brand header for phones: wordmark, then a small, plainly non-interactive list of what's inside.
 * (These were large pastel tiles that read as navigation buttons but did nothing.)
 */
export function PhoneBrand({ className }: { className?: string }) {
  return (
    <VStack
      as="section"
      gap={3}
      aria-label={t("brandPanelLabel")}
      className={className}
    >
      <HStack paddingInline={1.5} paddingBlockStart={2}>
        <Wordmark size={30} />
      </HStack>
      <HStack gap={1.5} wrap="wrap" paddingInline={1} aria-hidden="true">
        {TILES.map((tile) => (
          <Badge
            key={tile.label}
            label={t(tile.label)}
            icon={<Icon name={tile.icon} size={12} />}
          />
        ))}
      </HStack>
    </VStack>
  );
}
