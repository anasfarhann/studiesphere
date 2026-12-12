import { notFound } from "next/navigation";
import { AppRail } from "@/ui/AppRail";
import { ShellFrame } from "@/ui/ShellFrame";
import { FlashcardsFixture, type FixtureView } from "./Fixture";

const VIEWS: FixtureView[] = ["decks", "deck", "study", "empty", "shared"];

/** Dev-only flashcards screens with fixture data and no sign-in (?view=deck|study|empty). 404 in production. */
export default async function DevFlashcardsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { view } = await searchParams;
  const v = VIEWS.find((x) => x === view) ?? "decks";
  return (
    <ShellFrame rail={<AppRail active="flashcards" />}>
      <FlashcardsFixture view={v} />
    </ShellFrame>
  );
}
