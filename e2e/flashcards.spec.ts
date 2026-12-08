import { expect, test, type Page } from "@playwright/test";

const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const views = ["", "?view=deck", "?view=study", "?view=empty"];

/** Presses Space until the card shows its back (the first press can land before hydration). */
async function flip(page: Page) {
  const ratings = page.getByRole("group", { name: "How well did you know it" });
  await expect(async () => {
    if (!(await ratings.isVisible())) await page.keyboard.press("Space");
    await expect(ratings).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 15_000 });
}

for (const w of [320, 390, 1280]) {
  test(`flashcards fixture views have no horizontal overflow at ${w}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 844 });
    for (const v of views) {
      await page.goto(`/dev/flashcards${v}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await noOverflow(page), `overflow on ${v || "decks"} at ${w}`).toBe(true);
    }
    // The flipped card with its rating buttons too.
    await page.goto("/dev/flashcards?view=study");
    await flip(page);
    expect(await noOverflow(page)).toBe(true);
  });
}

test("decks list: one h1, deck tiles with counts, study link", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 820 });
  await page.goto("/dev/flashcards");
  await expect(page.getByRole("heading", { level: 1, name: "Flashcards" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Study due cards" })).toBeVisible();
  for (const t of ["Cell biology", "French verbs", "World War I dates"]) await expect(page.getByRole("link", { name: t, exact: true })).toBeVisible();
  await expect(page.getByText("20 cards due today")).toBeVisible();
  await expect(page.locator("h1")).toHaveCount(1);
});

test("study: Space flips the card, 3 rates it and card 2 comes in", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dev/flashcards?view=study");
  await expect(page.getByText("Card 1 of 5")).toBeVisible();
  const back = "Makes most of the cell's ATP through aerobic respiration.";
  await expect(page.getByText(back)).toHaveCount(0);
  await flip(page);
  await expect(page.getByText(back)).toBeVisible();
  const good = page.getByRole("button", { name: /^Good, next in/ });
  const box = await good.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  await page.keyboard.press("3");
  await expect(page.getByText("Card 2 of 5")).toBeVisible();
  await expect(page.getByText("Ribosome", { exact: true })).toBeVisible();
  await expect(page.getByRole("group", { name: "How well did you know it" })).toHaveCount(0);
});

test("deck view: add-card fields are labelled and the list shows next reviews", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dev/flashcards?view=deck");
  await expect(page.getByRole("heading", { level: 1, name: "Cell biology" })).toBeVisible();
  await expect(page.getByLabel("Front", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Back", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add card" })).toBeVisible();
  await expect(page.getByText("in 3 days")).toBeVisible();
  await expect(page.getByRole("button", { name: "Host a quiz" }).or(page.getByRole("link", { name: "Host a quiz" }))).toBeVisible();
});

test("empty view: figure and New deck", async ({ page }) => {
  await page.goto("/dev/flashcards?view=empty");
  await expect(page.getByRole("heading", { name: "No decks yet" })).toBeVisible();
  await expect(page.getByRole("button", { name: "New deck" })).toBeVisible();
});

test("study controls are at least 44px tall at 390", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dev/flashcards?view=study");
  await flip(page);
  for (const name of [/^Again, next in/, /^Hard, next in/, /^Good, next in/, /^Easy, next in/]) {
    const box = await page.getByRole("button", { name }).boundingBox();
    expect(box!.width, String(name)).toBeGreaterThanOrEqual(44);
    expect(box!.height, String(name)).toBeGreaterThanOrEqual(44);
  }
  const back = await page.getByRole("link", { name: "Back to deck" }).boundingBox();
  expect(back!.height).toBeGreaterThanOrEqual(44);
});

test("decks list: deck cards link to the deck and Study is at least 44px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dev/flashcards");
  await expect(page.getByRole("link", { name: "Cell biology", exact: true })).toHaveAttribute("href", /\/app\/flashcards\/d1$/);
  const study = await page.getByRole("link", { name: "Study Cell biology" }).boundingBox();
  expect(study!.height).toBeGreaterThanOrEqual(44);
});

test("reduced motion: the card does not turn, it swaps faces", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dev/flashcards?view=study");
  const card = page.getByRole("button", { name: /mitochondrion/ });
  await expect(card).toBeVisible();
  await flip(page);
  await expect(page.getByText("Makes most of the cell's ATP through aerobic respiration.")).toBeVisible();
  expect(await card.evaluate((el) => getComputedStyle(el).transform)).toBe("none");
});
