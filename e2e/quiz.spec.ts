import { expect, test } from "@playwright/test";

const noOverflow = (page: import("@playwright/test").Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

const views = ["index", "host-lobby", "host-question", "host-reveal", "host-finished", "player-lobby", "player-question", "player-reveal", "player-finished"];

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
  await expect(page.getByRole("option", { name: /Periodic table/ })).toBeDisabled();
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
      const b = await choices.nth(i).boundingBox();
      expect(b!.height).toBeGreaterThanOrEqual(44);
      expect(b!.x + b!.width).toBeLessThanOrEqual(w);
    }
  }
});
