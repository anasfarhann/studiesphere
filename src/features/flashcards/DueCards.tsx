import { useId } from "react";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { ButtonLink } from "@/ui/kit";
import { copy } from "./copy";
import type { DueSummary } from "./types";

export type { DueSummary } from "./types";

/** Dashboard card: how many flashcards are due now, the decks they are in, and a way to study them. */
export function DueCards({ summary }: { summary: DueSummary }) {
  const { due, decks } = summary;
  const headingId = useId();
  return (
    <VStack as="section" aria-labelledby={headingId}>
      <Card padding={5}>
        <VStack gap={4}>
          <Heading level={2} id={headingId}>
            {copy.dashTitle}
          </Heading>
          {due > 0 ? (
            <>
              <HStack gap={2} vAlign="center">
                <Text type="display-2" hasTabularNumbers>
                  {due}
                </Text>
                <Text color="secondary">{copy.dashDue(due)}</Text>
              </HStack>
              {decks.length > 0 && (
                <List hasDividers edge="flush" density="spacious">
                  {decks.slice(0, 3).map((d) => (
                    <ListItem
                      key={d.id}
                      href={`/app/flashcards/${d.id}`}
                      label={d.title}
                      endContent={
                        <Text type="supporting" hasTabularNumbers>
                          {copy.due(d.due)}
                        </Text>
                      }
                    />
                  ))}
                </List>
              )}
              <ButtonLink href="/app/flashcards/study" icon="play" size="lg" width="100%">
                {copy.studyNow}
              </ButtonLink>
            </>
          ) : (
            <HStack wrap="wrap" justify="between" vAlign="center" gap={3}>
              <Text color="secondary">{copy.nothingDue}</Text>
              <ButtonLink href="/app/flashcards" variant="ghost" size="lg">
                {copy.goToFlashcards}
              </ButtonLink>
            </HStack>
          )}
        </VStack>
      </Card>
    </VStack>
  );
}
