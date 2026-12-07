import { notFound } from "next/navigation";
import { AppRail } from "@/ui/AppRail";
import { FlashcardsFixture, type FixtureView } from "./Fixture";

const VIEWS: FixtureView[] = ["decks", "deck", "study", "empty"];

/** Dev-only flashcards screens with fixture data and no sign-in (?view=deck|study|empty). 404 in production. */
export default async function DevFlashcardsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { view } = await searchParams;
  const v = VIEWS.find((x) => x === view) ?? "decks";
  return (
    <div className="flex flex-1 flex-col gap-5 p-5 pb-28 md:flex-row md:pb-5">
      <AppRail active="flashcards" />
      <div className="flex min-w-0 flex-1 flex-col">
        <FlashcardsFixture view={v} />
      </div>
    </div>
  );
}
