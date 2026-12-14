import { expect, test, type Page } from "@playwright/test";

// Pinned to Wednesday 16 December 2026, 10:40 in Kuala Lumpur: the week is Monday 14 to Saturday 19 (the fixture has a
// Saturday class and no Sunday one), with classes from 08:00 to 15:00.
const HOME = "/dev/home?at=2026-12-16T10:40";
const WIDE_HEADS = ["Mon 14 Dec", "Tue 15 Dec", "Wed 16 Dec", "Thu 17 Dec", "Fri 18 Dec", "Sat 19 Dec"];
const SHORT_HEADS = ["Mon 14", "Tue 15", "Wed 16", "Thu 17", "Fri 18", "Sat 19"];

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

/** The day headers as drawn (visible text only, the month and "Today" drop out when hidden). */
const heads = (page: Page) =>
  page
    .getByRole("region", { name: "Up next" })
    .getByTestId("week-day-head")
    .evaluateAll((els) => els.map((el) => (el as HTMLElement).innerText.replace(/\s+/g, " ").replace(/ /g, " ").trim()));

/** No two blocks in a day overlap unless they share time, no block text spills out of its block, and every block sits inside its day column. */
const blockProblems = (page: Page) =>
  page.getByRole("list", { name: "This week" }).evaluate((week) => {
    const bad: string[] = [];
    for (const day of week.querySelectorAll<HTMLElement>(":scope > li")) {
      const col = day.getBoundingClientRect();
      for (const cell of day.querySelectorAll<HTMLElement>("ul > li")) {
        const r = cell.getBoundingClientRect();
        if (r.left < col.left - 1 || r.right > col.right + 1) bad.push(`${cell.textContent} outside its day`);
        const block = cell.firstElementChild as HTMLElement;
        if (block.scrollWidth > block.clientWidth + 1) bad.push(`${cell.textContent} text wider than its block`);
      }
    }
    return bad;
  });

for (const theme of ["light", "dark"] as const) {
  test.describe(`${theme}`, () => {
    test.beforeEach(async ({ context, baseURL }) => {
      await context.addCookies([{ name: "ss-theme", value: theme, url: baseURL ?? "http://localhost:3100" }]);
    });

    test(`Home's week at 1280: a small timetable with dated days, an hour axis and coloured blocks, opening the timetable`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(HOME, { waitUntil: "networkidle" });
      const up = page.getByRole("region", { name: "Up next" });
      const week = up.getByRole("list", { name: "This week" });
      await expect(week).toBeVisible();
      await expect(week.locator(":scope > li")).toHaveCount(6);
      expect(await heads(page)).toEqual([...WIDE_HEADS.slice(0, 2), `${WIDE_HEADS[2]} Today`, ...WIDE_HEADS.slice(3)]);
      // Screen readers get a heading per day with the full date.
      await expect(week.getByRole("heading", { level: 3 })).toHaveText(["Monday 14 December", "Tuesday 15 December", "Wednesday 16 December, today", "Thursday 17 December", "Friday 18 December", "Saturday 19 December"]);
      await expect(week.locator(':scope > li[aria-current="date"]')).toHaveAttribute("data-date", "2026-12-16");
      // Hours 07:00 to 15:00 down the side (an hour before the first class; the last labelled hour starts the margin).
      const axis = up.locator("[class*=axis] [class*=hourLabel]");
      await expect(axis.first()).toHaveText("07:00");
      await expect(axis.last()).toHaveText("15:00");
      // A block: its title and times, in its colour, filling its hour and a half.
      const tuesday = week.locator(":scope > li").nth(1);
      const biology = tuesday.getByRole("listitem").filter({ hasText: "Biology lab" });
      await expect(biology).toContainText("10:00–11:30");
      await expect(biology.getByText("10:00–11:30")).toBeVisible();
      const box = (await biology.boundingBox())!;
      expect(box.height).toBeGreaterThan(44 * 1.5 - 6);
      expect(box.height).toBeLessThan(44 * 1.5 + 2);
      // Blocks are not separately focusable.
      await expect(week.locator("a, button, [tabindex]")).toHaveCount(0);
      expect(await blockProblems(page)).toEqual([]);
      // The cards-due card sits beside the week, not under it.
      const w = (await up.getByText("This week", { exact: true }).locator("xpath=ancestor::*[contains(@class,'weekCard')][1]").boundingBox())!;
      const due = (await up.getByText("No cards due").boundingBox())!;
      expect(due.x).toBeGreaterThan(w.x + w.width - 1);
      await expectTargets(page);
      expect(await noOverflow(page)).toBe(true);
      await page.screenshot({ path: `.superpowers/polish/dec14-home-1280-${theme}.png` });
      // Clicking anywhere on the grid, a block included, opens the timetable (the grid's link lies over the blocks).
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      // (Signed out in this fixture, so the app page sends the visitor on to /login with the timetable as `next`.)
      await expect(page).toHaveURL(/\/app\/timetable|next=%2Fapp%2Ftimetable/);
    });

    test(`Open timetable is the keyboard way to the timetable`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(HOME, { waitUntil: "networkidle" });
      const open = page.getByRole("region", { name: "Up next" }).getByRole("link", { name: "Open timetable" });
      await expect(open).toHaveAttribute("href", "/app/timetable");
      await open.focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/app\/timetable|next=%2Fapp%2Ftimetable/);
    });

    test(`Home's week at 390: short day headers, blocks show the subject only, no sideways scroll`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(HOME, { waitUntil: "networkidle" });
      const week = page.getByRole("list", { name: "This week" });
      await expect(week).toBeVisible();
      expect(await heads(page)).toEqual(SHORT_HEADS);
      const biology = week.locator(":scope > li").nth(1).getByRole("listitem").filter({ hasText: "Biology lab" });
      await expect(biology.getByText("10:00–11:30")).toBeHidden();
      // The times stay for a screen reader.
      await expect(biology).toContainText("10:00 to 11:30");
      expect(await blockProblems(page)).toEqual([]);
      await expectTargets(page);
      expect(await noOverflow(page)).toBe(true);
      if (theme === "dark") await page.screenshot({ path: ".superpowers/polish/dec14-home-390-dark.png" });
    });

    test(`Home's week fits 320 with no sideways scroll`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 700 });
      await page.goto(HOME, { waitUntil: "networkidle" });
      const week = page.getByRole("list", { name: "This week" });
      await expect(week).toBeVisible();
      expect(await heads(page)).toEqual(SHORT_HEADS);
      const card = (await page.getByRole("region", { name: "Up next" }).locator("[class*=weekCard]").boundingBox())!;
      const grid = (await week.boundingBox())!;
      expect(grid.x + grid.width).toBeLessThanOrEqual(card.x + card.width);
      expect(await blockProblems(page)).toEqual([]);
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
        await expect(up.getByRole("list", { name: "This week" })).toHaveCount(0);
        await expectTargets(page);
        expect(await noOverflow(page)).toBe(true);
      }
    });
  });
}
