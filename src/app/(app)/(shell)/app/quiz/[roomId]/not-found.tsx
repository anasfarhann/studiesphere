import { VStack } from "@astryxdesign/core/VStack";
import { quizCopy as c } from "@/features/quiz/copy";
import { ButtonLink, EmptyState, PageHeader } from "@/ui/kit";

/** Shown when the room does not exist or the user is neither its host nor a player. */
export default function QuizRoomNotFound() {
  return (
    <VStack as="main" gap={6} paddingInline={2} paddingBlock={3}>
      <PageHeader title={c.notFoundTitle} />
      <EmptyState
        title={c.joinTitle}
        body={c.notFoundBody}
        action={
          <ButtonLink href="/app/quiz" icon="arrowRight">
            {c.joinTitle}
          </ButtonLink>
        }
      />
    </VStack>
  );
}
