import { expect, test, type Page } from "@playwright/test";

const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

/** Every visible link and button in Up next is at least 44px tall (and buttons 44px wide). */
async function expectTargets(page: Page) {
  const small = await page.getByRole("region", { name: "Up next" }).evaluate((el) =>
    [...el.querySelectorAll<HTMLElement>("a, button")]
      .filter((c) => c.checkVisibility())
      .map((c) => ({ name: c.getAttribute("aria-label") ?? c.textContent, box: c.getBoundingClientRect(), button: c.tagName === "BUTTON" }))
      .filter(({ box, button }) => box.height < 44 || (button && box.width < 44))
      .map(({ name, box }) => `${name} ${box.width}x${box.height}`),
  );
  expect(small).toEqual([]);
}

for (const theme of ["light", "dark"] as const) {
  test.describe(`${theme}`, () => {
    test.beforeEach(async ({ context, baseURL }) => {
      await context.addCookies([{ name: "ss-theme", value: theme, url: baseURL ?? "http://localhost:3100" }]);
    });

    test(`Home's week at 1280: a row per day, today marked, classes open the timetable, cards due beside it`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto("/dev/home", { waitUntil: "networkidle" });
      const up = page.getByRole("region", { name: "Up next" });
      const week = up.getByRole("list", { name: "This week" });
      await expect(week).toBeVisible();
      // The fixture has classes every day, so the weekend shows too.
      await expect(week.locator(":scope > li")).toHaveCount(7);
      await expect(week.locator(':scope > li[aria-current="date"]')).toHaveCount(1);
      await expect(up.getByRole("group", { name: "Pick a day" })).toBeHidden();
      // The cards-due card sits beside the week, not under it.
      const w = (await up.getByText("This week", { exact: true }).locator("xpath=ancestor::*[contains(@class,'weekCard')][1]").boundingBox())!;
      const due = (await up.getByText("No cards due").boundingBox())!;
      expect(due.x).toBeGreaterThan(w.x + w.width - 1);
      await expectTargets(page);
      expect(await noOverflow(page)).toBe(true);
      if (theme === "dark") await page.screenshot({ path: ".superpowers/polish/dec14-home-1280-dark.png" });
      await week.locator(':scope > li[aria-current="date"]').getByRole("link").first().click();
      // (Signed out in this fixture, so the app page sends the visitor on to /login with the timetable as `next`.)
      await expect(page).toHaveURL(/\/app\/timetable|next=%2Fapp%2Ftimetable/);
    });

    test(`Home's week at 390: a strip of days, today picked, another day shows its classes`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/dev/home", { waitUntil: "networkidle" });
      const up = page.getByRole("region", { name: "Up next" });
      await expect(up.getByRole("list", { name: "This week" })).toBeHidden();
      const strip = up.getByRole("group", { name: "Pick a day" });
      await expect(strip).toBeVisible();
      const today = strip.getByRole("button", { name: /, today$/ });
      await expect(today).toHaveAttribute("aria-pressed", "true");
      await expect(up.getByRole("list", { name: /^Classes on / }).getByRole("link")).toHaveCount(2);
      const label = (await strip.getByRole("button", { pressed: false }).first().getAttribute("aria-label"))!;
      const other = strip.getByRole("button", { name: label, exact: true });
      await expect(async () => {
        await other.click();
        await expect(other).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
      }).toPass({ timeout: 15000 });
      await expect(up.getByRole("list", { name: `Classes on ${label}` })).toBeVisible();
      await expectTargets(page);
      expect(await noOverflow(page)).toBe(true);
      if (theme === "dark") {
        await today.click();
        await page.screenshot({ path: ".superpowers/polish/dec14-home-390-dark.png" });
      }
    });

    test(`Home's week fits 320 with no sideways scroll`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 700 });
      await page.goto("/dev/home", { waitUntil: "networkidle" });
      await expect(page.getByRole("group", { name: "Pick a day" })).toBeVisible();
      await expectTargets(page);
      expect(await noOverflow(page)).toBe(true);
    });

    test(`an empty timetable still shows the week card, with Add class (390 and 1280)`, async ({ page }) => {
      for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        await page.goto("/dev/home?classes=none", { waitUntil: "networkidle" });
        const up = page.getByRole("region", { name: "Up next" });
        await expect(up.getByText("No classes yet. Add your timetable to see your week here.")).toBeVisible();
        await expect(up.getByRole("link", { name: "Add class" })).toHaveAttribute("href", "/app/timetable");
        await expectTargets(page);
        expect(await noOverflow(page)).toBe(true);
      }
    });
  });
}
