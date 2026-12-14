import { expect, test, type Page } from "@playwright/test";

const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

/** Clicks until React has hydrated and the menu opens. */
async function openMenu(page: Page, name: string) {
  const trigger = page.getByRole("button", { name: `Folder actions for ${name}` });
  await expect(async () => {
    await trigger.click();
    await expect(page.getByRole("menuitem", { name: "Rename" }).or(page.getByRole("dialog").getByRole("button", { name: "Rename" }))).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15000 });
  return trigger;
}

for (const theme of ["light", "dark"] as const) {
  for (const [w, h] of [[390, 844], [1280, 800]] as const) {
    test(`My notes folder cards have a 44px ••• menu that renames the folder (${w}px, ${theme})`, async ({ page, context, baseURL }) => {
      await context.addCookies([{ name: "ss-theme", value: theme, url: baseURL ?? "http://localhost:3100" }]);
      await page.setViewportSize({ width: w, height: h });
      await page.goto("/dev/dashboard", { waitUntil: "networkidle" });

      // Every folder card has its own menu button, at least 44px, inside its card and outside the card's link.
      const cards = page.getByRole("region", { name: "Your folders" });
      const triggers = cards.getByRole("button", { name: /^Folder actions for / });
      await expect(triggers).toHaveCount(4);
      for (let i = 0; i < 4; i++) {
        const b = (await triggers.nth(i).boundingBox())!;
        expect(b.width).toBeGreaterThanOrEqual(44);
        expect(b.height).toBeGreaterThanOrEqual(44);
        expect(await triggers.nth(i).evaluate((el) => el.closest("a"))).toBeNull();
      }
      // The Astryx card's link is an overlay beside its content: the card is its parent.
      const card = cards.getByRole("link", { name: "Biology, 12 pages" }).locator("..");
      const cardBox = (await card.boundingBox())!;
      const menuBox = (await page.getByRole("button", { name: "Folder actions for Biology" }).boundingBox())!;
      expect(menuBox.x).toBeGreaterThanOrEqual(cardBox.x);
      expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(cardBox.x + cardBox.width + 1);
      expect(menuBox.y + menuBox.height).toBeLessThanOrEqual(cardBox.y + cardBox.height + 1);

      await openMenu(page, "Biology");
      const rename = page.getByRole("menuitem", { name: "Rename" }).or(page.getByRole("dialog").getByRole("button", { name: "Rename" }));
      await rename.click();
      const dialog = page.getByRole("dialog", { name: "Rename folder" });
      await expect(dialog).toBeVisible();
      await dialog.getByLabel("Folder name").fill("Botany");
      await dialog.getByRole("button", { name: "Save" }).click();
      await expect(dialog).toHaveCount(0);
      await expect(cards.getByRole("link", { name: "Botany, 12 pages" })).toBeVisible();
      await expect(cards.getByRole("button", { name: "Folder actions for Botany" })).toBeVisible();
      expect(await noOverflow(page)).toBe(true);

      if (w === 1280 && theme === "dark") {
        await openMenu(page, "Botany");
        await page.waitForTimeout(300);
        await cards.scrollIntoViewIfNeeded();
        await page.screenshot({ path: ".superpowers/polish/dec14-folders-1280-dark.png" });
      }
    });
  }
}

test("folder cards fit a 320px phone with their menu buttons", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/dev/dashboard", { waitUntil: "networkidle" });
  const b = (await page.getByRole("button", { name: /^Folder actions for A very long/ }).boundingBox())!;
  expect(b.x + b.width).toBeLessThanOrEqual(320);
  expect(await noOverflow(page)).toBe(true);
});
