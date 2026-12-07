import { expect, test, type Locator, type Page } from "@playwright/test";

type EditorHook = { __editor?: { scene: { all(): unknown[] } } };

async function open(page: Page, width = 390, height = 844) {
  await page.setViewportSize({ width, height });
  await page.goto("/dev/canvas");
  await page.waitForFunction(() => (window as unknown as EditorHook).__editor !== undefined);
}

async function expectTouchSize(loc: Locator, label: string) {
  const box = await loc.boundingBox();
  if (!box) throw new Error(`${label} has no box`);
  expect(box.width, `${label} width`).toBeGreaterThanOrEqual(44);
  expect(box.height, `${label} height`).toBeGreaterThanOrEqual(44);
}

test("every toolbar button is at least 44x44 at 390px", async ({ page }) => {
  await open(page);
  for (const name of ["Pen", "Highlighter", "Eraser", "Select (lasso)", "Text", "Hand (pan)", "Photo", "Record", "File", "Undo", "Redo", "Page history"]) {
    await expectTouchSize(page.getByRole("button", { name, exact: true }), name);
  }
});

test("the options controls are at least 44px tall at 390px (text tool: fonts, B/I/U, swatches; pen: snap switch)", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Text", exact: true }).click();
  await page.getByRole("button", { name: "Text", exact: true }).click();
  const opts = page.getByRole("group", { name: "Text options" });
  for (const r of await opts.getByRole("radio").all()) expect((await r.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  for (const name of ["Bold", "Italic", "Underline"]) await expectTouchSize(opts.getByRole("button", { name }), name);
  await expectTouchSize(opts.getByRole("button", { name: /^Colour/ }).first(), "swatch");
  await page.getByRole("button", { name: "Pen", exact: true }).click();
  await page.getByRole("button", { name: "Pen", exact: true }).click();
  const pen = page.getByRole("group", { name: "Pen options" });
  const sw = pen.getByRole("switch", { name: "Snap to shape" });
  // The whole 44px row toggles it, not just the 24px track: tap the row near its top edge, over the label.
  const field = pen.locator('[class*="ToolOptions-module"][class*="snap"]');
  const box = (await field.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  await expect(sw).not.toBeChecked();
  await page.mouse.click(box.x + 20, box.y + 3);
  await expect(sw).toBeChecked();
});

test("with the options open, a stroke started on the page still draws and closes them", async ({ page }) => {
  await open(page);
  const pen = page.getByRole("button", { name: "Pen", exact: true });
  await pen.click();
  await expect(pen).toHaveAttribute("aria-expanded", "true");
  const canvas = page.getByTestId("canvas");
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + 60, box.y + 700);
  await page.mouse.down();
  await page.mouse.move(box.x + 160, box.y + 740, { steps: 8 });
  await page.mouse.up();
  await expect(pen).toHaveAttribute("aria-expanded", "false");
  expect(await page.evaluate(() => (window as unknown as EditorHook).__editor!.scene.all().length)).toBe(1);
});

test("the eraser options switch the mode and the tool buttons select by tap", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Eraser", exact: true }).click();
  await expect(page.getByRole("button", { name: "Eraser", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Eraser", exact: true }).click();
  const modes = page.getByRole("radiogroup", { name: "Eraser mode" });
  await modes.getByRole("radio", { name: "Whole stroke" }).click();
  await expect(modes.getByRole("radio", { name: "Whole stroke" })).toHaveAttribute("aria-checked", "true");
});
