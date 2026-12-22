import { expect, test, type Page } from "@playwright/test";

const url = "/dev/timetable?at=2026-12-09T10:40";

/** The class dialog at a short viewport: taller than the screen, its body scrolls while the header and Save stay in view. */
async function expectScrollsToSave(page: Page, open: () => Promise<void>, dialogName: string, saveName: string, fill?: string, oneDate = false) {
  await open();
  const dlg = page.getByRole("dialog", { name: dialogName });
  await expect(dlg).toBeVisible();
  await page.waitForTimeout(500); // the dialog scales in; measure it at rest
  if (fill) await dlg.getByLabel("Title").fill(fill);
  if (oneDate) {
    // One date swaps Day for the date field; the body must still scroll.
    await dlg.getByRole("radio", { name: "One date" }).click();
    await expect(dlg.getByLabel("Date", { exact: true }).and(page.locator("input:not([type=hidden])"))).toBeVisible();
    await expect(dlg.getByRole("group", { name: "Days" })).toHaveCount(0);
    await dlg.getByLabel("Title").scrollIntoViewIfNeeded();
  }
  const viewport = page.viewportSize()!;
  const box = (await dlg.boundingBox())!;
  // The whole frame fits on screen: nothing to reach by scrolling the page behind.
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);

  const save = dlg.getByRole("button", { name: saveName, exact: true });
  const close = dlg.getByRole("button", { name: /close/i });
  // Save is in view from the start, under the scrolling fields.
  await expect(save).toBeInViewport({ ratio: 1 });
  // The last field (the colours) starts below the visible part and scrolls into it, above Save.
  const last = dlg.getByRole("radiogroup", { name: "Colour" });
  await last.scrollIntoViewIfNeeded();
  const [lastBox, saveBox] = [(await last.boundingBox())!, (await save.boundingBox())!];
  expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(saveBox.y);
  expect(saveBox.y + saveBox.height).toBeLessThanOrEqual(box.y + box.height);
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

    test("Edit class: the body scrolls between a fixed header and Save", async ({ page }) => {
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

    test("Add class: the body scrolls between a fixed header and the add button", async ({ page }) => {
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

    test("Add class, One date: the body still scrolls between a fixed header and the add button", async ({ page }) => {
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
