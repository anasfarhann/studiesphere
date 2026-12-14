import { expect, test } from "@playwright/test";

const SECTIONS = ["My notes", "Flashcards", "Quiz rooms"];

for (const [w, h] of [[320, 700], [390, 844], [834, 1194], [1280, 800]] as const) {
  test(`Home at ${w}: three rows in order, rows scroll sideways, the page does not`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/dev/home");
    await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeVisible();
    // Up next (the week's small timetable and the cards due) leads; then the three rows (no row of class cards).
    await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Up next", ...SECTIONS]);
    // No calendar or today's-classes side panel (the docked sidebar from 1024px is the shell's, outside main).
    await expect(page.getByRole("grid")).toHaveCount(0);
    await expect(page.getByRole("main").getByRole("complementary")).toHaveCount(0);
    await expect(page.getByText("Today's classes")).toHaveCount(0);
    for (const name of SECTIONS) {
      const row = page.getByRole("region", { name: `${name} cards` });
      await expect(row).toBeVisible();
      const b = (await row.boundingBox())!;
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(w + 1);
      const see = (await page.getByRole("link", { name: `See all ${name}` }).boundingBox())!;
      expect(see.height).toBeGreaterThanOrEqual(44);
    }
    // Five decks of 15rem never fit a phone or an iPad: that row scrolls sideways.
    if (w < 1280) {
      const scrolls = await page
        .getByRole("region", { name: "Flashcards cards" })
        .locator(".astryx-carousel-scroller")
        .evaluate((el) => el.scrollWidth > el.clientWidth);
      expect(scrolls).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test("Home cards open what they show", async ({ page }) => {
  await page.goto("/dev/home");
  await expect(page.getByRole("link", { name: /^Cell walls and membranes/ })).toHaveAttribute("href", "/app/p/p1");
  await expect(page.getByRole("link", { name: "Cell biology, 24 cards, Biology" })).toHaveAttribute("href", "/app/flashcards/d1");
  await expect(page.getByRole("link", { name: "Friday revision quiz, Code K7Q2PX, Waiting" })).toHaveAttribute("href", "/app/quiz/r1");
  await expect(page.getByRole("region", { name: "Up next" }).getByRole("link", { name: "Open timetable" })).toHaveAttribute("href", "/app/timetable");
  await expect(page.getByRole("region", { name: "Timetable cards" })).toHaveCount(0);
});
