"use client";

import { useLayoutEffect, useRef } from "react";
import { AspectRatio } from "@astryxdesign/core/AspectRatio";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack } from "@astryxdesign/core/HStack";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { VStack } from "@astryxdesign/core/VStack";
import styles from "./PageSkeleton.module.css";

/** Which page the placeholder imitates: the same frame (padding, gaps, columns) and block heights as the real page. */
export type SkeletonPage =
  | "home"
  | "notes"
  | "folder"
  | "timetable"
  | "flashcards"
  | "settings";

/** A block of a given token size. Every dimension is a spacing token so the placeholder follows the theme. */
function Block({
  w = "100%",
  h,
  radius = 3,
  i = 0,
}: {
  w?: string;
  h: string;
  radius?: 0 | 1 | 2 | 3 | 4 | "rounded";
  i?: number;
}) {
  return <Skeleton width={w} height={h} radius={radius} index={i} />;
}

const tok = (n: number) => `var(--spacing-${n})`;

/** PageHeader's shape: a title line, a description line and, optionally, an action button on the right. */
function HeaderRow({
  action = true,
  wraps = false,
}: {
  action?: boolean;
  wraps?: boolean;
}) {
  return (
    <HStack
      wrap="wrap"
      justify="between"
      align="end"
      gap={4}
      paddingBlockEnd={2}
    >
      <VStack gap={1.5} className={styles.headText}>
        <Block w={tok(12)} h={tok(8)} i={0} />
        {/* A long description (timetable, flashcards) wraps onto a second line on phones: the block is two lines tall there. */}
        <div className={wraps ? styles.descWraps : styles.desc}>
          <Block h="100%" i={1} />
        </div>
      </VStack>
      {action && (
        <Block
          w="calc(var(--spacing-12) * 2.5)"
          h={tok(11)}
          radius="rounded"
          i={2}
        />
      )}
    </HStack>
  );
}

function SectionRow({
  action,
  i = 0,
  w = 3,
}: {
  action?: boolean;
  i?: number;
  w?: number;
}) {
  return (
    <HStack wrap="wrap" justify="between" align="center" gap={3}>
      <Block w={`calc(var(--spacing-12) * ${w})`} h={tok(7)} i={i} />
      {action && (
        <Block
          w="calc(var(--spacing-12) * 2.4)"
          h={tok(11)}
          radius="rounded"
          i={i + 1}
        />
      )}
    </HStack>
  );
}

function Cards({
  count,
  minWidth,
  gap,
  padding = gap === 3 ? 3 : 4,
  children,
}: {
  count: number;
  minWidth: number;
  gap: 3 | 4;
  padding?: 3 | 4 | 5;
  children: (i: number) => React.ReactNode;
}) {
  return (
    <Grid columns={{ minWidth, repeat: "fill" }} gap={gap}>
      {Array.from({ length: count }, (_, i) => (
        <Card key={i} padding={padding}>
          {children(i)}
        </Card>
      ))}
    </Grid>
  );
}

/** My Notes: header with search, folder chips, recent pages and folders. */
function Notes() {
  return (
    <>
      <VStack
        gap={8}
        paddingInline={2}
        paddingBlock={3}
        className={styles.homeMain}
      >
        <HStack wrap="wrap" justify="between" align="end" gap={5}>
          <Block w="calc(var(--spacing-12) * 3)" h={tok(10)} />
          <div className={styles.homeSearch}>
            <Block h={tok(11)} i={2} />
          </div>
        </HStack>
        <HStack wrap="wrap" gap={2}>
          {/* The real chips wrap onto a second row (the long folder name takes a row of its own). */}
          {[
            "calc(var(--spacing-12) * 2.4)",
            "calc(var(--spacing-12) * 2.1)",
            "calc(var(--spacing-12) * 2.45)",
            "calc(var(--spacing-12) * 2.05)",
            "min(100%, calc(var(--spacing-12) * 9.8))",
          ].map((w, i) => (
            <Block key={i} w={w} h={tok(11)} radius="rounded" i={i} />
          ))}
        </HStack>
        <VStack gap={4}>
          <SectionRow action w={5.2} />
          <Cards count={3} minWidth={220} gap={3}>
            {(i) => (
              <VStack gap={3}>
                <AspectRatio ratio={2}>
                  <Block h="100%" i={i} />
                </AspectRatio>
                <VStack gap={1} className={styles.caption}>
                  <Block w="75%" h={tok(5)} i={i} />
                  <Block w="50%" h={tok(4)} i={i + 1} />
                  <Block w="40%" h={tok(4)} i={i + 2} />
                </VStack>
              </VStack>
            )}
          </Cards>
        </VStack>
        <VStack gap={4}>
          <SectionRow action i={1} w={2.25} />
          <Cards count={4} minWidth={220} gap={3} padding={5}>
            {(i) => (
              <VStack gap={1} paddingBlockStart={6}>
                <Block
                  w="calc(var(--spacing-8) * 2)"
                  h={tok(2)}
                  radius="rounded"
                  i={i}
                />
                <Block w="60%" h={tok(6)} i={i + 1} />
                <Block w="30%" h={tok(5)} i={i + 2} />
              </VStack>
            )}
          </Cards>
        </VStack>
      </VStack>
    </>
  );
}

/** Home: title and greeting, Up next (the week and the cards due), then three rows of cards that scroll sideways. */
function Home() {
  return (
    <VStack gap={8} paddingInline={2} paddingBlock={3} className={styles.homeMain}>
      <VStack gap={2}>
        <Block w="calc(var(--spacing-12) * 2)" h={tok(10)} />
        <Block w="min(100%, calc(var(--spacing-12) * 6))" h={tok(5)} i={1} />
      </VStack>
      <VStack gap={3} className={styles.upNextSection}>
        <Block w="calc(var(--spacing-12) * 1.8)" h={tok(7)} />
        {/* The week card (its title and range, then the small week grid) and the cards-due card, side by side when there is room. */}
        <div className={styles.upNext}>
          <Card padding={4}>
            <VStack gap={3}>
              <VStack gap={0.5}>
                <Block w="calc(var(--spacing-12) * 2)" h={tok(6)} />
                <Block w="calc(var(--spacing-12) * 2.5)" h={tok(5)} i={1} />
              </VStack>
              {/* The small week grid: day headers over the hours the week's classes use. */}
              <Block h={tok(11)} i={2} />
              <Block h="calc(var(--spacing-11) * 8)" i={3} />
            </VStack>
          </Card>
          <Card padding={5}>
            <VStack gap={1}>
              <Block w="60%" h={tok(6)} i={1} />
              <Block w="80%" h={tok(5)} i={2} />
            </VStack>
          </Card>
        </div>
      </VStack>
      <VStack gap={3}>
        <SectionRow action w={2.5} />
        <HStack gap={3} className={styles.shelf}>
          {[0, 1, 2, 3].map((i) => (
            <Card key={i} padding={3} className={styles.shelfPage}>
              <VStack gap={3}>
                <AspectRatio ratio={2}>
                  <Block h="100%" i={i} />
                </AspectRatio>
                <VStack gap={1} className={styles.caption}>
                  <Block w="75%" h={tok(5)} i={i} />
                  <Block w="50%" h={tok(4)} i={i + 1} />
                  <Block w="40%" h={tok(4)} i={i + 2} />
                </VStack>
              </VStack>
            </Card>
          ))}
        </HStack>
      </VStack>
      {[1, 2].map((row) => (
        <VStack key={row} gap={3}>
          <SectionRow action i={row} w={2.5} />
          <HStack gap={3} className={styles.shelf}>
            {[0, 1, 2, 3].map((i) => (
              <Card key={i} padding={4} className={styles.shelfCard}>
                <VStack gap={1}>
                  <Block w="calc(var(--spacing-8) * 2)" h={tok(2)} radius="rounded" i={i} />
                  <Block w="70%" h={tok(6)} i={i + 1} />
                  <Block w="50%" h={tok(5)} i={i + 2} />
                  <Block w="40%" h={tok(5)} i={i + 3} />
                </VStack>
              </Card>
            ))}
          </HStack>
        </VStack>
      ))}
    </VStack>
  );
}

function Folder() {
  return (
    <VStack gap={6} padding={3} paddingBlockStart={2} minHeight={0}>
      <HStack>
        <Block w="calc(var(--spacing-12) * 3)" h={tok(11)} radius="rounded" />
      </HStack>
      <VStack gap={5}>
        <HStack wrap="wrap" justify="between" align="end" gap={5}>
          <VStack gap={3}>
            <Block
              w="calc(var(--spacing-8) * 2)"
              h={tok(2)}
              radius="rounded"
              i={1}
            />
            <Block w="calc(var(--spacing-12) * 2)" h={tok(10)} i={2} />
            <Block w="calc(var(--spacing-12) * 1.5)" h={tok(5)} i={3} />
          </VStack>
          <HStack wrap="wrap" align="center" gap={3}>
            <Block w={tok(11)} h={tok(11)} radius="rounded" i={2} />
            <Block
              w="calc(var(--spacing-12) * 2.5)"
              h={tok(11)}
              radius="rounded"
              i={3}
            />
          </HStack>
        </HStack>
        <Divider />
      </VStack>
      <Grid
        columns={{ minWidth: 152, repeat: "fill" }}
        gap={3}
        className={styles.pages}
      >
        {Array.from({ length: 6 }, (_, i) => (
          <Card key={i} padding={2}>
            <VStack gap={2}>
              <AspectRatio ratio={4 / 3}>
                <Block h="100%" i={i} />
              </AspectRatio>
              <VStack gap={1} className={styles.pageCaption}>
                <Block w="80%" h={tok(5)} i={i + 1} />
              </VStack>
            </VStack>
          </Card>
        ))}
      </Grid>
    </VStack>
  );
}

function Timetable() {
  return (
    <VStack
      gap={6}
      paddingInline={2}
      paddingBlock={3}
      className={styles.column}
    >
      <HeaderRow wraps />
      <HStack wrap="wrap" vAlign="center" gap={3}>
        <HStack gap={1} vAlign="center">
          <Block w={tok(11)} h={tok(11)} radius={3} />
          <Block
            w="calc(var(--spacing-12) * 1.5)"
            h={tok(11)}
            radius={3}
            i={1}
          />
          <Block w={tok(11)} h={tok(11)} radius={3} i={2} />
        </HStack>
        <Block w="calc(var(--spacing-12) * 2.75)" h={tok(6)} i={3} />
      </HStack>
      {/* Wide screens: the week grid. Phones: the day strip and one day's list (see the two classes' media queries). */}
      <div className={styles.weekOnly}>
        <Card padding={0}>
          <Block h="calc(var(--spacing-12) * 14.25)" radius={3} />
        </Card>
      </div>
      <VStack gap={4} className={styles.phoneOnly}>
        <Grid columns={7} gap={0}>
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className={styles.dayCell}>
              <Block h={tok(11)} i={i} />
            </div>
          ))}
        </Grid>
        <VStack gap={3}>
          <Block w="calc(var(--spacing-12) * 3)" h={tok(7)} i={1} />
          <VStack gap={2}>
            {[0, 1, 2].map((i) => (
              <Card key={i}>
                <Block h="calc(var(--spacing-9) + var(--spacing-0-5))" i={i} />
              </Card>
            ))}
          </VStack>
        </VStack>
      </VStack>
    </VStack>
  );
}

function Flashcards() {
  return (
    <VStack gap={6} paddingInline={2} paddingBlock={3}>
      <HeaderRow wraps />
      <VStack gap={3}>
        <SectionRow />
        <Cards count={4} minWidth={240} gap={4}>
          {(i) => (
            <VStack gap={3}>
              <VStack gap={1}>
                <Block w="70%" h={tok(7)} i={i} />
                <Block w="40%" h={tok(5)} i={i + 1} />
              </VStack>
              <Block w="60%" h={tok(5)} i={i + 2} />
              <Block
                w="calc(var(--spacing-12) * 2)"
                h={tok(11)}
                radius="rounded"
                i={i}
              />
            </VStack>
          )}
        </Cards>
      </VStack>
    </VStack>
  );
}

function Settings() {
  return (
    <VStack
      gap={6}
      paddingInline={2}
      paddingBlock={3}
      className={styles.column}
    >
      <HeaderRow action={false} />
      {/* On a wide screen the section links sit left of the cards, as on the real page. */}
      <div className={styles.settingsLayout}>
        <div className={styles.settingsToc}>
          <VStack gap={1}>
            {Array.from({ length: 5 }, (_, i) => (
              <Block key={i} w="calc(var(--spacing-12) * 3)" h={tok(11)} i={i} />
            ))}
          </VStack>
        </div>
        <VStack gap={5} className={styles.settingsColumn}>
          {[7, 11, 3].map((rows, s) => (
            <Card key={s}>
              <VStack gap={4}>
                <Block w="calc(var(--spacing-12) * 2)" h={tok(7)} i={s} />
                {Array.from({ length: rows }, (_, i) => (
                  <Block key={i} h={tok(11)} i={s + i} />
                ))}
              </VStack>
            </Card>
          ))}
        </VStack>
      </div>
    </VStack>
  );
}

const PAGES: Record<SkeletonPage, () => React.JSX.Element> = {
  home: Home,
  notes: Notes,
  folder: Folder,
  timetable: Timetable,
  flashcards: Flashcards,
  settings: Settings,
};

/**
 * The placeholder a route's `loading.tsx` shows: one busy region, labelled for screen readers, holding skeleton
 * blocks laid out like the page they stand in for (same frame, gaps and columns), so the page replaces them in place
 * without a jump. The blocks are decorative and hold nothing focusable. When the real page takes over, the arrival
 * wrapper is marked `data-after-skeleton`, which gives the page a short opacity fade (see motion.module.css).
 */
export function PageSkeleton({
  page,
  label,
}: {
  page: SkeletonPage;
  label: string;
}) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const wrapper = ref.current?.closest("[data-page-arrival]");
    return () => wrapper?.setAttribute("data-after-skeleton", "");
  }, []);
  const Body = PAGES[page];
  return (
    <main
      ref={ref}
      aria-busy="true"
      aria-label={label}
      className={styles.region}
    >
      <Body />
    </main>
  );
}
