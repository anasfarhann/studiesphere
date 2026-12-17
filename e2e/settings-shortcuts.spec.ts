import { expect, test, type Locator, type Page } from "@playwright/test";

/*
 * Settings > Shortcuts has two rows lined up as one table: each row's tap menu, key button, Clear slot and action
 * menu sit in the same columns at the same widths, the finger tap and key on the left and the action menu on the
 * right when the card is wide enough (an iPad's settings card is).
 */

const ACTIONS = ["undo", "eraserSwap"];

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
const actionButton = (row: Locator) => row.getByRole("button", { name: /^Shortcut \d runs / });

for (const width of [320, 820, 1180, 1280]) {
  test.describe(`shortcuts at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test("rows line up in columns, fit the width and keep 44px targets", async ({ page }) => {
      await page.goto("/dev/settings");
      await expect(page.getByTestId("shortcut-undo")).toBeVisible();
      await page.waitForLoadState("networkidle");
      // Two rows: Undo and the eraser swap.
      await expect(page.getByTestId(/^shortcut-/)).toHaveCount(2);

      const taps = await boxes(page, tapButton);
      const keys = await boxes(page, keyButton);
      expectSameColumn(taps, "tap menu");
      expectSameColumn(keys, "key button");
      for (const b of [...taps, ...keys]) expect(b.height).toBeGreaterThanOrEqual(44);
      for (const b of keys) expect(b.width).toBeGreaterThanOrEqual(44);

      // Clear buttons share one column too, and are 44px.
      const clears = [];
      for (const a of ACTIONS) {
        const b = await page.getByTestId(`shortcut-${a}`).getByRole("button", { name: /^Clear the key for / }).boundingBox();
        expect(b!.height).toBeGreaterThanOrEqual(44);
        expect(b!.width).toBeGreaterThanOrEqual(44);
        clears.push(b!);
      }
      expectSameColumn(clears, "clear button");

      const menus = await boxes(page, actionButton);
      expectSameColumn(menus, "action menu");
      for (const b of menus) expect(b.height).toBeGreaterThanOrEqual(44);

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);

      if (width >= 820) {
        // Wide: the tap and key on the left, the action menu to their right, on the same line.
        for (const a of ACTIONS) {
          const row = page.getByTestId(`shortcut-${a}`);
          const [key, menu] = [await keyButton(row).boundingBox(), await actionButton(row).boundingBox()];
          expect(menu!.x, `${a} action menu is right of the key`).toBeGreaterThan(key!.x + key!.width);
          expect(Math.abs(menu!.y - key!.y), `${a} action menu is on the key's line`).toBeLessThanOrEqual(1);
        }
      }
    });
  });
}

test("a finger tap is chosen from the menu on the left", async ({ page }) => {
  await page.goto("/dev/settings");
  await page.waitForLoadState("networkidle"); // a click before hydration does nothing
  const undo = page.getByTestId("shortcut-undo");
  await undo.getByRole("button", { name: "Finger tap for Undo: Three-finger tap" }).click();
  await page.getByRole("menuitemradio", { name: "Two-finger tap" }).click();
  // Two-finger tap already swaps the eraser, so it is refused and the menu keeps the three-finger tap.
  await expect(undo.getByRole("alert")).toContainText("already used for Swap to the eraser and back");
  await expect(undo.getByRole("button", { name: "Finger tap for Undo: Three-finger tap" })).toBeVisible();
});

test("each row picks its action from a menu, and the other row's action is taken", async ({ page }) => {
  await page.goto("/dev/settings");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Shortcut 2 runs Swap to the eraser and back" }).click();
  await expect(page.getByRole("menuitemradio")).toHaveCount(9);
  await expect(page.getByRole("menuitemradio", { name: /^Undo/ })).toHaveAttribute("aria-disabled", "true");
  await page.getByRole("menuitemradio", { name: /^Pen/ }).click();
  // The row's two-finger tap and key go with it.
  const pen = page.getByTestId("shortcut-pen");
  await expect(pen.getByRole("button", { name: "Finger tap for Pen: Two-finger tap" })).toBeVisible();
  await expect(page.getByTestId("shortcut-eraserSwap")).toHaveCount(0);
});
