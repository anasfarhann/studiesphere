import { expect, test, type Page } from "@playwright/test";

const DESTINATIONS = ["Home", "My notes", "Timetable", "Flashcards", "Quiz rooms"];

async function openMenu(page: Page) {
  await page.getByRole("button", { name: "Open menu" }).click();
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav).toBeVisible();
  return nav;
}

for (const [w, h] of [[320, 640], [390, 844], [834, 1194]] as const) {
  test(`${w}px: a slim top bar holds the menu button and wordmark; the sidebar is closed until opened`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/dev/shell");
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
    const menu = page.getByRole("button", { name: "Open menu" });
    const b = await menu.boundingBox();
    expect(b!.width).toBeGreaterThanOrEqual(44);
    expect(b!.height).toBeGreaterThanOrEqual(44);
    expect(b!.y).toBeLessThan(40);
    await expect(page.getByRole("link", { name: "Studiesphere home" }).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test("from 1024px the sidebar stays open beside the page, with every destination and no menu button", async ({ page }) => {
  for (const [w, h] of [[1024, 768], [1280, 800]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/dev/shell");
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav).toBeVisible();
    for (const name of DESTINATIONS) await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Open menu" })).toBeHidden();
    // The sidebar sits to the left of the page, which keeps the rest of the width.
    const [n, m] = [await nav.boundingBox(), await page.getByRole("main").boundingBox()];
    expect(n!.x + n!.width).toBeLessThanOrEqual(m!.x + 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test("the menu button opens the sidebar with every destination, New and Settings, each 44 px or more", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dev/shell");
  const nav = await openMenu(page);
  for (const name of DESTINATIONS) await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Home", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "My notes" })).toHaveAttribute("href", "/app/notes");
  await expect(nav.getByRole("link", { name: "Timetable" })).toHaveAttribute("href", "/app/timetable");
  await expect(nav.getByRole("link", { name: "Flashcards" })).toHaveAttribute("href", "/app/flashcards");
  await expect(nav.getByRole("link", { name: "Quiz rooms" })).toHaveAttribute("href", "/app/quiz");
  const targets = [
    ...DESTINATIONS.map((name) => nav.getByRole("link", { name, exact: true })),
    nav.getByRole("button", { name: "New", exact: true }),
    nav.getByRole("button", { name: "Settings" }),
    page.getByRole("button", { name: "Close menu" }),
  ];
  for (const t of targets) {
    const b = await t.boundingBox();
    expect(b!.width).toBeGreaterThanOrEqual(44);
    expect(b!.height).toBeGreaterThanOrEqual(44);
    expect(b!.x).toBeGreaterThanOrEqual(0);
    expect(b!.x + b!.width).toBeLessThanOrEqual(390);
  }
});

test("the sidebar closes with its close button and with Escape", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dev/shell");
  await openMenu(page);
  await page.getByRole("button", { name: "Close menu" }).click();
  await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();
  await openMenu(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();
});

test("font is the Neutral theme face (Figtree)", async ({ page }) => {
  await page.goto("/dev/shell");
  // The Theme sets its font tokens when it mounts.
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain("Figtree");
});

test("Settings in the sidebar opens the account panel on phones and wide screens", async ({ page }) => {
  for (const [w, h] of [[390, 844], [1280, 800]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/dev/shell");
    const nav = w < 1024 ? await openMenu(page) : page.getByRole("navigation", { name: "Main" });
    await nav.getByRole("button", { name: "Settings" }).click();
    await expect(page.getByRole("dialog", { name: "Account" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Account" })).toBeHidden();
  }
});
