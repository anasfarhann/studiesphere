import { Avatar } from "@astryxdesign/core/Avatar";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { landingCopy as copy } from "./copy";
import styles from "./landing.module.css";
import { DAYS, DAY_START, DECK, HOURS, NOW_MINUTES, PLAYERS, ROOM_CODE, TODAY, WEEK, blockRows, isNow } from "./samples";

/* Built product views for the timetable and quiz room chapters. They use the app's own Astryx parts and the same
 * sample Biology week, and sit in data-slot frames so real captures can replace them. */

/*
 * The week is a grid with explicit cell placement (a column per day, a row per half hour, blocks spanning rows). Astryx
 * Grid places children in flow only, so this one grid, its headers, hours and blocks use the module (landing.module.css).
 */

/** A week of classes in subject colours, the class in progress outlined, and the line at now. */
export function WeekGrid() {
  // Half-hour rows from the first hour shown; the line sits that many rows below the day header's row.
  const nowRows = (NOW_MINUTES - DAY_START * 60) / 30;
  return (
    <figure data-slot="timetable" data-kind="product" data-alt="The Timetable screen: a week of classes with the red now line" className={styles.frame}>
      <div className={styles.weekScroll} role="region" aria-label={copy.how.scrollLabel} tabIndex={0}>
        <div className={styles.week}>
          {DAYS.map((d, i) => (
            <span key={d} className={`${styles.dayHead} ${i === TODAY ? styles.today : ""}`} style={{ gridColumn: i + 2, gridRow: 1 }}>
              <Text type="label" color={i === TODAY ? "primary" : "secondary"}>
                {d}
              </Text>
            </span>
          ))}
          {HOURS.map((h, i) => (
            <span key={h} className={styles.hour} style={{ gridColumn: 1, gridRow: `${i * 2 + 2} / span 2` }}>
              <Text type="supporting" color="secondary" hasTabularNumbers>
                {h}:00
              </Text>
            </span>
          ))}
          {DAYS.map((d, i) => (
            <span key={`col-${d}`} aria-hidden="true" className={styles.weekCol} style={{ gridColumn: i + 2, gridRow: "2 / span 16" }} />
          ))}
          {WEEK.map((b) => {
            const { rowStart, rowEnd } = blockRows(b);
            return (
              <span
                key={`${b.day}-${b.start}`}
                className={`${styles.block} ${styles[b.color]} ${isNow(b) ? styles.nowBlock : ""}`}
                style={{ gridColumn: b.day + 2, gridRow: `${rowStart} / ${rowEnd}` }}
              >
                <Text type="label" maxLines={1} hasTruncateTooltip={false}>
                  {b.subject}
                </Text>
                <Text type="supporting" color="secondary" maxLines={1} hasTruncateTooltip={false} hasTabularNumbers>
                  {b.start}
                </Text>
              </span>
            );
          })}
          <span aria-hidden="true" className={styles.nowCol} style={{ gridColumn: TODAY + 2, gridRow: "2 / span 16" }}>
            <span className={styles.nowLine} style={{ top: `calc(${nowRows} * var(--row))` }} />
          </span>
        </div>
      </div>
    </figure>
  );
}

/** The host's lobby: the room code set large, and the players who have joined. */
export function QuizLobby() {
  return (
    <figure data-slot="quiz" data-kind="product" data-alt="A quiz room lobby: the six-character code and the players who joined" className={styles.frame}>
      <div className={styles.lobby}>
        <VStack gap={4}>
          <Text as="p" type="supporting" color="secondary">
            Room code, {DECK.name} quiz deck
          </Text>
          <Grid columns={6} gap={2} maxWidth="39rem" aria-label={`Room code ${ROOM_CODE.split("").join(" ")}`} role="img">
            {ROOM_CODE.split("").map((c, i) => (
              <span key={i} aria-hidden="true" className={styles.cell}>
                {c}
              </span>
            ))}
          </Grid>
        </VStack>
        <VStack gap={4}>
          <Text as="p" type="supporting" color="secondary">
            {PLAYERS.length} players joined
          </Text>
          <VStack as="ul" gap={2}>
            {PLAYERS.map((p) => (
              <HStack as="li" key={p.name} gap={3} vAlign="center" className={styles.player}>
                <Avatar name={p.name} size="sm" tooltip={false} />
                <Text>{p.name}</Text>
              </HStack>
            ))}
          </VStack>
        </VStack>
      </div>
    </figure>
  );
}
