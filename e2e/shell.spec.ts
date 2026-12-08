import { expect, test } from "@playwright/test";

const DESTINATIONS = ["Home", "Timetable", "Flashcards", "Quiz rooms"];

test("phone width shows the bottom bar with every primary destination at 44 px or more", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dev/shell");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav).toHaveCount(1); // the wide side nav is not shown on phones
  const box = await nav.boundingBox();
  expect(box!.y + box!.height).toBeGreaterThan(844 - 2);
  expect(box!.width).toBeGreaterThan(380);
  for (const name of DESTINATIONS) await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
  await expect(nav.getByRole("button", { name: "New page" })).toBeVisible();
  await expect(nav.getByRole("button", { name: "Settings" })).toBeVisible();
  const items = nav.locator("a:visible, button:visible"); // Astryx keeps a hidden close button inside the closed account popover
  expect(await items.count()).toBeGreaterThanOrEqual(6);
  for (let i = 0; i < (await items.count()); i++) {
    const b = await items.nth(i).boundingBox();
    expect(b!.width).toBeGreaterThanOrEqual(44);
    expect(b!.height).toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("laptop width shows the Astryx side nav with every destination", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/dev/shell");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav).toHaveCount(1); // the phone bar is not shown on wide screens
  await expect(nav).toBeVisible();
  expect(await nav.evaluate((el) => el.classList.contains("astryx-side-nav") || !!el.closest(".astryx-side-nav") || !!el.querySelector(".astryx-side-nav"))).toBe(true);
  const box = await nav.boundingBox();
  expect(box!.x).toBeLessThan(40);
  expect(box!.height).toBeGreaterThan(600);
  await expect(nav.getByRole("link", { name: "Home", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "Timetable" })).toHaveAttribute("href", "/app/timetable");
  await expect(nav.getByRole("link", { name: "Flashcards" })).toHaveAttribute("href", "/app/flashcards");
  await expect(nav.getByRole("link", { name: "Quiz rooms" })).toHaveAttribute("href", "/app/quiz");
  await expect(nav.getByRole("link", { name: "Studiesphere home" })).toBeVisible();
});

test("laptop side nav has a New page button of at least 44 px", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/dev/shell");
  const b = await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "New page" }).boundingBox();
  expect(b!.width).toBeGreaterThanOrEqual(44);
  expect(b!.height).toBeGreaterThanOrEqual(44);
});

test("font is the Neutral theme face (Figtree)", async ({ page }) => {
  await page.goto("/dev/shell");
  // The Theme sets its font tokens when it mounts.
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain("Figtree");
});

test("small phone (320 px) keeps every bottom-bar button on screen and ≥44 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/dev/shell");
  const items = page.getByRole("navigation", { name: "Main" }).locator("a:visible, button:visible");
  const n = await items.count();
  expect(n).toBeGreaterThanOrEqual(6);
  for (let i = 0; i < n; i++) {
    const b = await items.nth(i).boundingBox();
    expect(b!.x).toBeGreaterThanOrEqual(0);
    expect(b!.x + b!.width).toBeLessThanOrEqual(320);
    expect(b!.width).toBeGreaterThanOrEqual(44);
    expect(b!.height).toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("Settings opens the account panel on phones and wide screens", async ({ page }) => {
  for (const [w, h] of [[390, 844], [1280, 800]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/dev/shell");
    await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "Settings" }).click();
    await expect(page.getByRole("dialog", { name: "Account" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Account" })).toBeHidden();
  }
});
