import { expect, test } from "@playwright/test";

const noOverflow = (page: import("@playwright/test").Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

const views = ["index", "deck", "host-lobby", "host-question", "host-reveal", "host-finished", "player-lobby", "player-question", "player-reveal", "player-finished"];

for (const view of views) {
  test(`quiz ${view}: one h1 and no horizontal overflow at 320, 390 and 1280`, async ({ page }) => {
    for (const w of [320, 390, 1280]) {
      await page.setViewportSize({ width: w, height: 844 });
      await page.goto(`/dev/quiz?view=${view}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      expect(await noOverflow(page), `${view} at ${w}`).toBe(true);
    }
  });
}

test("join code input uppercases and drops spaces and dashes", async ({ page }) => {
  await page.goto("/dev/quiz?view=index");
  const code = page.getByLabel("Room code");
  await code.fill("k7 q-mx p");
  await expect(code).toHaveValue("K7QMXP");
  await expect(page.getByRole("button", { name: "Join" })).toBeEnabled();
});

test("join code is prefilled from ?code=", async ({ page }) => {
  await page.goto("/dev/quiz?view=index&code=b4tw-qe");
  await expect(page.getByLabel("Room code")).toHaveValue("B4TWQE");
});

test("decks that are too small are disabled in the host form", async ({ page }) => {
  await page.goto("/dev/quiz?view=index");
  await page.getByRole("combobox", { name: "Quiz deck" }).click();
  await expect(page.getByRole("option", { name: /Periodic table/ })).toHaveAttribute("aria-disabled", "true");
});

test("quiz deck editor: labelled A to D fields and a correct answer choice", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dev/quiz?view=deck");
  await expect(page.getByRole("heading", { level: 1, name: "Cell biology basics" })).toBeVisible();
  const form = page.getByRole("region", { name: "New question" });
  await expect(form.getByLabel("Question")).toBeVisible();
  for (const l of ["A", "B"]) await expect(form.getByLabel(new RegExp(`^Option ${l}`))).toBeVisible();
  await expect(form.getByRole("radiogroup", { name: "Correct answer" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Host this quiz" })).toBeVisible();
});

test("shared quiz deck: an editor gets the question form, a viewer doesn't, and neither can host", async ({ page }) => {
  await page.goto("/dev/quiz?view=deck&shared=editor");
  await expect(page.getByText("Shared by Maya")).toBeVisible();
  await expect(page.getByRole("region", { name: "New question" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Host this quiz" })).toHaveCount(0);
  await page.goto("/dev/quiz?view=deck&shared=viewer");
  await expect(page.getByRole("region", { name: "New question" })).toHaveCount(0);
  for (const w of [320, 390]) {
    await page.setViewportSize({ width: w, height: 844 });
    expect(await noOverflow(page), `viewer at ${w}`).toBe(true);
  }
});

test("host lobby with 35 players keeps Start on screen at 1180x820", async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.goto("/dev/quiz?view=host-lobby&players=35");
  await expect(page.getByText("Player 35")).toBeAttached();
  const start = page.getByRole("button", { name: "Start" });
  await expect(start).toBeInViewport({ ratio: 1 });
  const box = await start.boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(820);
  // A far fuller room: the list scrolls inside its own box instead of growing the page, and Start is still on screen.
  await page.goto("/dev/quiz?view=host-lobby&players=150");
  await expect(page.getByText("Player 150")).toBeAttached();
  const list = page.getByRole("list").filter({ hasText: "Player 150" });
  expect(await list.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  await expect(start).toBeInViewport({ ratio: 1 });
});

test("host lobby shows the join code large", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 820 });
  await page.goto("/dev/quiz?view=host-lobby");
  const code = page.getByTestId("room-code");
  await expect(code).toHaveText("K7QMXP");
  const size = await code.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(size).toBeGreaterThanOrEqual(64);
  await expect(page.getByRole("button", { name: "Start" })).toBeEnabled();
});

test("player question has 4 choice buttons at least 44 px tall", async ({ page }) => {
  for (const w of [320, 390, 1280]) {
    await page.setViewportSize({ width: w, height: 844 });
    await page.goto("/dev/quiz?view=player-question");
    const choices = page.getByRole("main").getByRole("button", { pressed: false });
    await expect(choices).toHaveCount(4);
    for (let i = 0; i < 4; i++) {
      // The button is the card's hidden hit layer; the tile (its parent) is what is tapped.
      const b = await choices.nth(i).locator("..").boundingBox();
      expect(b!.height).toBeGreaterThanOrEqual(44);
      expect(b!.x + b!.width).toBeLessThanOrEqual(w);
    }
  }
});

test("host form: question count and seconds are segmented controls, 44 px tall at 390", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dev/quiz?view=index");
  const counts = page.getByRole("radiogroup", { name: "Questions" });
  // The first deck has 24 questions: 5, 10, 20 and all 24.
  await expect(counts.getByRole("radio")).toHaveCount(4);
  await counts.getByRole("radio", { name: "5" }).click();
  await expect(counts.getByRole("radio", { name: "5" })).toHaveAttribute("aria-checked", "true");
  for (const group of ["Questions", "Seconds per question"]) {
    for (const r of await page.getByRole("radiogroup", { name: group }).getByRole("radio").all()) {
      expect((await r.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  }
});

test("host reveal marks the correct answer and lists the leaderboard", async ({ page }) => {
  await page.goto("/dev/quiz?view=host-reveal");
  await expect(page.getByRole("listitem").filter({ hasText: "Correct answer" })).toHaveCount(1);
  await expect(page.getByRole("list", { name: "Leaderboard" }).getByRole("listitem")).toHaveCount(5);
});

test("player question: locking in an answer marks it pressed", async ({ page }) => {
  await page.goto("/dev/quiz?view=player-question&locked=1");
  await expect(page.getByRole("button", { name: /Mitochondrion/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Answer locked in")).toBeVisible();
});

test("the host's question fills a laptop screen, large, and fits without scrolling; a phone keeps the ordinary page", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/dev/quiz?view=host-question", { waitUntil: "networkidle" });
  const stage = page.locator("[data-stage]");
  const box = (await stage.boundingBox())!;
  expect([box.x, box.y, box.width, box.height]).toEqual([0, 0, 1280, 720]);
  for (const [width, height] of [[1280, 720], [1366, 640], [1024, 768], [834, 1112], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    expect(await stage.evaluate((el) => el.scrollHeight - el.clientHeight), `${width}x${height}`).toBe(0);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  const size = await stage.getByRole("heading", { level: 2 }).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(size).toBeGreaterThanOrEqual(48);
  await page.getByRole("button", { name: "Exit full screen" }).click();
  await expect(stage).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dev/quiz?view=host-question", { waitUntil: "networkidle" });
  await expect(stage).toHaveCount(0);
});
