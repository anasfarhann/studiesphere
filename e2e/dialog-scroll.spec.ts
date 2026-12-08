import { expect, test, type Page } from "@playwright/test";

const url = "/dev/timetable?at=2026-12-09T10:40";

/** The class dialog at a short viewport: taller than the screen, its body scrolls while the header stays in view. */
async function expectScrollsToSave(page: Page, open: () => Promise<void>, dialogName: string, saveName: string, fill?: string, oneDate = false) {
  await open();
  const dlg = page.getByRole("dialog", { name: dialogName });
  await expect(dlg).toBeVisible();
  await page.waitForTimeout(500); // the dialog scales in; measure it at rest
  if (fill) await dlg.getByLabel("Title").fill(fill);
  if (oneDate) {
    // One date swaps Day for the date field; the body must still scroll to Save.
    await dlg.getByRole("radio", { name: "One date" }).click();
    await expect(dlg.getByLabel("Date", { exact: true }).and(page.locator("input:not([type=hidden])"))).toBeVisible();
    await expect(dlg.getByRole("combobox", { name: "Day" })).toHaveCount(0);
    await dlg.getByLabel("Title").scrollIntoViewIfNeeded();
  }
  const viewport = page.viewportSize()!;
  const box = (await dlg.boundingBox())!;
  // The whole frame fits on screen: nothing to reach by scrolling the page behind.
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);

  const save = dlg.getByRole("button", { name: saveName, exact: true });
  const close = dlg.getByRole("button", { name: /close/i });
  // At this height the Save button starts below the dialog's visible area.
  const before = (await save.boundingBox())!;
  expect(before.y + before.height).toBeGreaterThan(box.y + box.height);

  await save.scrollIntoViewIfNeeded();
  const after = (await save.boundingBox())!;
  expect(after.y).toBeGreaterThanOrEqual(box.y);
  expect(after.y + after.height).toBeLessThanOrEqual(box.y + box.height);
  // The header (title and close) is still in view after the body scrolled.
  await expect(dlg.getByRole("heading", { name: dialogName })).toBeInViewport();
  await expect(close).toBeInViewport();
  const closeBox = (await close.boundingBox())!;
  expect(closeBox.y).toBeGreaterThanOrEqual(box.y);

  // A real click (no force) reaches Save: the dev action succeeds and the dialog closes.
  await save.click();
  await expect(dlg).toHaveCount(0);
}

for (const viewport of [
  { width: 1180, height: 600 },
  { width: 390, height: 500 },
]) {
  test.describe(`dialog taller than a ${viewport.width}x${viewport.height} viewport`, () => {
    test.use({ viewport });

    test("Edit class: the body scrolls to Save under a fixed header", async ({ page }) => {
      await page.goto(url);
      await expectScrollsToSave(
        page,
        // The week grid on wide screens, today's list on phones: whichever shows Biology lab (a Wednesday class).
        async () => {
          await page.waitForLoadState("networkidle");
          await page.getByRole("button", { name: /Edit Biology lab/ }).filter({ visible: true }).first().click();
        },
        "Edit class",
        "Save",
      );
    });

    test("Add class: the body scrolls to the add button under a fixed header", async ({ page }) => {
      await page.goto(url);
      await expectScrollsToSave(
        page,
        async () => {
          await page.waitForLoadState("networkidle");
          await page.getByRole("button", { name: "Add class" }).filter({ visible: true }).first().click();
        },
        "Add class",
        "Add class",
        "Geography",
      );
    });

    test("Add class, One date: the body still scrolls to the add button under a fixed header", async ({ page }) => {
      await page.goto(url);
      await expectScrollsToSave(
        page,
        async () => {
          await page.waitForLoadState("networkidle");
          await page.getByRole("button", { name: "Add class" }).filter({ visible: true }).first().click();
        },
        "Add class",
        "Add class",
        "Mock exam",
        true,
      );
    });
  });
}
