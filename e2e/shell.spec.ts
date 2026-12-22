import { expect, test, type Page } from "@playwright/test";

const DESTINATIONS = ["Home", "My notes", "Timetable", "Flashcards", "Quiz rooms"];

const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

for (const [w, h] of [[320, 640], [390, 844], [834, 1194]] as const) {
  test(`${w}px: the five places along the bottom, New and Settings along the top, each 44 px or more`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/dev/shell");
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav).toHaveCount(1);
    const bar = (await nav.boundingBox())!;
    expect(Math.round(bar.y + bar.height)).toBe(h);
    await expect(nav.getByRole("link", { name: "Home", exact: true })).toHaveAttribute("aria-current", "page");
    for (const [name, href] of [["Home", "/app"], ["My notes", "/app/notes"], ["Timetable", "/app/timetable"], ["Flashcards", "/app/flashcards"], ["Quiz rooms", "/app/quiz"]]) {
      await expect(nav.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
    }
    const top = page.getByRole("banner").or(page.locator("[data-shell-bar]")).first();
    await expect(top.getByRole("link", { name: "Studiesphere home" })).toBeVisible();
    const targets = [...DESTINATIONS.map((name) => nav.getByRole("link", { name, exact: true })), top.getByRole("button", { name: "New", exact: true }), top.getByRole("button", { name: "Settings" })];
    for (const t of targets) {
      const b = (await t.boundingBox())!;
      expect(b.width).toBeGreaterThanOrEqual(44);
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(w);
    }
    // No label is wider than its tab.
    expect(await nav.getByRole("link").evaluateAll((els) => els.every((el) => el.scrollWidth <= el.clientWidth + 1))).toBe(true);
    expect(await noSideScroll(page)).toBe(true);
  });
}

test("the end of a long page scrolls clear of the bottom bar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dev/home?at=2026-12-16T10:40", { waitUntil: "networkidle" });
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  const last = (await page.getByRole("main").boundingBox())!;
  const bar = (await page.getByRole("navigation", { name: "Main" }).boundingBox())!;
  expect(last.y + last.height).toBeLessThanOrEqual(bar.y);
});

test("New offers everything the app makes, on phones and wide screens", async ({ page }) => {
  for (const [w, h] of [[390, 844], [1280, 800]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/dev/shell", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "New", exact: true }).filter({ visible: true }).click();
    await expect(page.getByRole("menuitem")).toHaveText(["New page", "Add class", "New flashcard deck", "New quiz deck", "Join shared page"]);
    await expect(page.getByRole("menuitem", { name: "Add class" })).toHaveAttribute("href", "/app/timetable?add=1");
    await page.keyboard.press("Escape");
  }
});

test("from 1024px the sidebar stays open beside the page, with every destination, and both bars step aside", async ({ page }) => {
  for (const [w, h] of [[1024, 768], [1280, 800]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/dev/shell");
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav).toBeVisible();
    for (const name of DESTINATIONS) await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
    await expect(page.locator("[data-shell-bar]")).toBeHidden();
    await expect(page.locator("[data-shell-tabs]")).toBeHidden();
    // The sidebar sits to the left of the page, which keeps the rest of the width.
    const [n, m] = [await nav.boundingBox(), await page.getByRole("main").boundingBox()];
    expect(n!.x + n!.width).toBeLessThanOrEqual(m!.x + 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test("font is the Neutral theme face (Figtree)", async ({ page }) => {
  await page.goto("/dev/shell");
  // The Theme sets its font tokens when it mounts.
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain("Figtree");
});

test("Settings opens the account panel on phones and wide screens", async ({ page }) => {
  for (const [w, h] of [[390, 844], [1280, 800]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/dev/shell");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Settings" }).filter({ visible: true }).click();
    await expect(page.getByRole("dialog", { name: "Account" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Account" })).toBeHidden();
  }
});
