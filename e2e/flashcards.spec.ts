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
  await expect(page.getByRole("button", { name: "Host a quiz" })).toHaveCount(0);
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

/** Drags the study card by dx with the mouse, in small steps, from its middle. */
async function dragCard(page: Page, dx: number) {
  const box = (await page.getByRole("button", { name: /mitochondrion/i }).boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y, { steps: 12 });
  await page.mouse.up();
  return box.width;
}

test("study: a short swipe slides the card back, a long one rates it Good", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dev/flashcards?view=study");
  await flip(page);
  // With a mouse the swipe still works, but the hint about it is for touch screens only.
  await expect(page.getByText("Or swipe the card: right for Good, left for Again.")).toBeHidden();
  await dragCard(page, 30);
  // Let go early: same card, still showing its answer, and the page did not scroll sideways.
  await expect(page.getByText("Card 1 of 5")).toBeVisible();
  await expect(page.getByText("Makes most of the cell's ATP through aerobic respiration.")).toBeVisible();
  const width = (await page.getByRole("button", { name: /mitochondrion/i }).boundingBox())!.width;
  await dragCard(page, width * 0.6);
  await expect(page.getByText("Card 2 of 5")).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
});

test.describe("with motion on", () => {
  test.use({ reducedMotion: "no-preference" });

  test("study: a swiped card flies off left as Again and the next one comes in", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 820 });
    await page.goto("/dev/flashcards?view=study");
    await flip(page);
    await dragCard(page, -400);
    await expect(page.getByText("Card 2 of 5")).toBeVisible();
    await expect(page.getByText("Ribosome", { exact: true })).toBeVisible();
    expect(await noOverflow(page)).toBe(true);
  });
});

test.describe("on a touch phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("study: the flipped card tells you that you can swipe it", async ({ page }) => {
    await page.goto("/dev/flashcards?view=study");
    await expect(page.getByText("Or swipe the card: right for Good, left for Again.")).toHaveCount(0);
    await flip(page);
    await expect(page.getByText("Or swipe the card: right for Good, left for Again.")).toBeVisible();
  });
});

test("the four ratings hold their words at every width, and Good can be read", async ({ page }) => {
  for (const width of [320, 390, 834, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/dev/flashcards?view=study", { waitUntil: "networkidle" });
    await page.keyboard.press("Space");
    const buttons = page.getByRole("group", { name: /./ }).filter({ has: page.getByRole("button", { name: /Again/ }) }).getByRole("button");
    await expect(buttons).toHaveCount(4);
    const spills = await buttons.evaluateAll((els) =>
      els.flatMap((b) => {
        const box = b.getBoundingClientRect();
        return [...b.querySelectorAll("*")]
          .filter((c) => c.checkVisibility())
          .map((c) => c.getBoundingClientRect())
          .filter((r) => r.top < box.top - 1 || r.bottom > box.bottom + 1 || r.left < box.left - 1 || r.right > box.right + 1);
      }),
    );
    expect(spills).toEqual([]);
  }
});
