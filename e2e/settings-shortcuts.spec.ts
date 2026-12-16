import { expect, test, type Locator, type Page } from "@playwright/test";

/*
 * Settings > Shortcuts lines up as one table: every row's tap menu, key button and Clear slot sit in the same columns
 * at the same widths, the finger tap and key on the left and the action on the right when the card is wide enough
 * (an iPad's settings card is).
 */

const ACTIONS = ["undo", "redo", "eraserSwap", "pen", "highlighter", "eraser", "lasso", "text", "hand"];

async function boxes(page: Page, pick: (row: Locator) => Locator) {
  const out = [];
  for (const a of ACTIONS) {
    const target = pick(page.getByTestId(`shortcut-${a}`));
    await target.scrollIntoViewIfNeeded();
    const b = await target.boundingBox();
    expect(b, `${a} has a box`).not.toBeNull();
    out.push(b!);
  }
  return out;
}

function expectSameColumn(list: { x: number; width: number }[], what: string) {
  for (const b of list) {
    expect(Math.abs(b.x - list[0].x), `${what} x`).toBeLessThanOrEqual(1);
    expect(Math.abs(b.width - list[0].width), `${what} width`).toBeLessThanOrEqual(1);
  }
}

const tapButton = (row: Locator) => row.getByRole("button", { name: /^Finger tap for / });
const keyButton = (row: Locator) => row.getByRole("button", { name: /^(Set a|Change the) key for / });

for (const width of [320, 820, 1180, 1280]) {
  test.describe(`shortcuts at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test("rows line up in columns, fit the width and keep 44px targets", async ({ page }) => {
      await page.goto("/dev/settings");
      await expect(page.getByTestId("shortcut-undo")).toBeVisible();
      await page.waitForLoadState("networkidle");

      const taps = await boxes(page, tapButton);
      const keys = await boxes(page, keyButton);
      expectSameColumn(taps, "tap menu");
      expectSameColumn(keys, "key button");
      for (const b of [...taps, ...keys]) expect(b.height).toBeGreaterThanOrEqual(44);
      for (const b of keys) expect(b.width).toBeGreaterThanOrEqual(44);

      // Clear buttons share one column too, and are 44px.
      const clears = [];
      for (const a of ["undo", "redo", "eraserSwap"]) {
        const b = await page.getByTestId(`shortcut-${a}`).getByRole("button", { name: /^Clear the key for / }).boundingBox();
        expect(b!.height).toBeGreaterThanOrEqual(44);
        expect(b!.width).toBeGreaterThanOrEqual(44);
        clears.push(b!);
      }
      expectSameColumn(clears, "clear button");

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);

      if (width >= 820) {
        // Wide: the tap and key on the left, the action's name to their right, on the same line.
        for (const a of ACTIONS) {
          const row = page.getByTestId(`shortcut-${a}`);
          const [key, name] = [await keyButton(row).boundingBox(), await row.locator(":scope > :last-child").boundingBox()];
          expect(name!.x, `${a} name is right of the key`).toBeGreaterThan(key!.x + key!.width);
        }
      }
    });
  });
}

test("a finger tap is chosen from the menu on the left", async ({ page }) => {
  await page.goto("/dev/settings");
  await page.waitForLoadState("networkidle"); // a click before hydration does nothing
  const pen = page.getByTestId("shortcut-pen");
  await pen.getByRole("button", { name: "Finger tap for Pen: No tap" }).click();
  await page.getByRole("menuitemradio", { name: "Two-finger tap" }).click();
  // Two-finger tap already swaps the eraser, so it is refused and the menu keeps No tap.
  await expect(pen.getByRole("alert")).toContainText("already used for Swap to the eraser and back");
  await expect(pen.getByRole("button", { name: "Finger tap for Pen: No tap" })).toBeVisible();
});
