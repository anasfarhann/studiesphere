import { expect, test, type Locator, type Page } from "@playwright/test";
import { showSettings } from "./tool-settings";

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
  for (const name of ["Pen", "Highlighter", "Eraser", "Select (lasso)", "Text", "Hand (pan)", "Photo", "Record", "Undo", "Redo", "Page history"]) {
    await expectTouchSize(page.getByRole("button", { name, exact: true }), name);
  }
});

test("the options controls are at least 44px tall at 390px (text tool: fonts, B/I/U, swatches; pen: snap switch)", async ({ page }) => {
  await open(page);
  // Picking a tool, then tapping it again, shows its settings.
  await showSettings(page, "Text");
  const opts = page.getByRole("group", { name: "Text options" });
  for (const r of await opts.getByRole("radio").all()) expect((await r.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  for (const name of ["Bold", "Italic", "Underline"]) await expectTouchSize(opts.getByRole("button", { name }), name);
  await expectTouchSize(opts.getByRole("button", { name: /^Colour/ }).first(), "swatch");
  await showSettings(page, "Pen");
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

test("with the settings strip open, a stroke started on the page still draws and the strip folds away", async ({ page }) => {
  await open(page);
  await showSettings(page);
  const pen = page.getByRole("button", { name: "Pen", exact: true });
  await expect(pen).toHaveAttribute("aria-expanded", "true");
  const canvas = page.getByTestId("canvas");
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + 60, box.y + 700);
  await page.mouse.down();
  await page.mouse.move(box.x + 160, box.y + 740, { steps: 8 });
  await page.mouse.up();
  await expect(pen).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("[data-tool-settings]")).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as EditorHook).__editor!.scene.all().length)).toBe(1);
  // Tapping the pen again brings them back; a tap inside them (a colour) leaves them open.
  await showSettings(page);
  await page.getByRole("group", { name: "Pen options" }).getByRole("button", { name: "Colour #DC2626" }).click();
  await expect(pen).toHaveAttribute("aria-expanded", "true");
});

test("the eraser options switch the mode and the tool buttons select by tap", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Eraser", exact: true }).click();
  await expect(page.getByRole("button", { name: "Eraser", exact: true })).toHaveAttribute("aria-pressed", "true");
  await showSettings(page, "Eraser");
  const modes = page.getByRole("radiogroup", { name: "Eraser mode" });
  await modes.getByRole("radio", { name: "Whole stroke" }).click();
  await expect(modes.getByRole("radio", { name: "Whole stroke" })).toHaveAttribute("aria-checked", "true");
});

test.describe("on a touch screen at 390px", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("tapping the size slider's 44px field away from its 20px thumb moves the value (the field is a real touch target)", async ({ page }) => {
    await page.goto("/dev/canvas");
    await page.waitForFunction(() => (window as unknown as EditorHook).__editor !== undefined);
    const pen = page.getByRole("button", { name: "Pen", exact: true });
    await showSettings(page);
    await expect(pen).toHaveAttribute("aria-expanded", "true");
    const slider = page.getByRole("slider", { name: "Pen size" });
    await expect(slider).toHaveAttribute("aria-valuenow", "3");
    // Astryx takes a finger's tap on the slider's control; it is grown to the 44px field so the whole row is a target.
    const control = page.locator("#tool-options .astryx-slider-control");
    const c = (await control.boundingBox())!;
    const thumb = (await slider.boundingBox())!;
    expect(c.height).toBeGreaterThanOrEqual(44);
    // Well clear of the 20px thumb (near the left end at size 3 of 1..40), near the bottom edge of the 44px row.
    const x = c.x + c.width * 0.7;
    const y = c.y + c.height * 0.95;
    expect(x - (thumb.x + thumb.width)).toBeGreaterThan(44);
    expect(y - (thumb.y + thumb.height)).toBeGreaterThan(8);
    await page.touchscreen.tap(x, y);
    await expect.poll(async () => Number(await slider.getAttribute("aria-valuenow"))).toBeGreaterThan(25);
  });

  test("a finger tap on the page closes the open tool settings; taps inside them keep them open", async ({ page }) => {
    await page.goto("/dev/canvas");
    await page.waitForFunction(() => (window as unknown as EditorHook).__editor !== undefined);
    const highlighter = page.getByRole("button", { name: "Highlighter", exact: true });
    await showSettings(page, "Highlighter");
    await expect(highlighter).toHaveAttribute("aria-expanded", "true");
    const opts = page.getByRole("group", { name: "Highlighter options" });
    await opts.getByRole("switch", { name: "Snap to shape" }).tap();
    await expect(highlighter).toHaveAttribute("aria-expanded", "true");
    const canvas = (await page.getByTestId("canvas").boundingBox())!;
    await page.touchscreen.tap(canvas.x + canvas.width / 2, canvas.y + canvas.height - 120);
    await expect(highlighter).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("[data-tool-settings]")).toHaveCount(0);
    // The highlighter stays the tool in use.
    await expect(highlighter).toHaveAttribute("aria-pressed", "true");
  });

  test("the selection menu's Copy, Colour, Delete, Paste, Crop and Preview all fire on tap", async ({ page }) => {
    await page.goto("/dev/canvas");
    await page.waitForFunction(() => (window as unknown as EditorHook).__editor !== undefined);
    const ed = () => page.evaluate(() => {
      const e = (window as unknown as { __editor: { scene: { all(): { id: string; type: string; color?: string; crop?: unknown }[] } } }).__editor;
      return e.scene.all().map((x) => ({ id: x.id, type: x.type, color: x.color, crop: x.crop }));
    });
    // A stroke, then select it.
    const canvas = (await page.getByTestId("canvas").boundingBox())!;
    const y = canvas.y + canvas.height - 160;
    await page.mouse.move(canvas.x + 40, y);
    await page.mouse.down();
    await page.mouse.move(canvas.x + 300, y, { steps: 10 });
    await page.mouse.up();
    const select = (ids: string[]) => page.evaluate((i) => (window as unknown as { __editor: { selection: { set(ids: string[]): void } } }).__editor.selection.set(i), ids);
    await select([(await ed())[0].id]);
    const menu = page.getByRole("toolbar", { name: "Selection actions" });
    await expect(menu.getByRole("button")).toHaveText(["Delete", "Colour", "Copy"]);
    for (const b of await menu.getByRole("button").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await menu.getByRole("button", { name: "Copy" }).tap();
    await expect(menu.getByRole("button", { name: "Copied" })).toBeVisible();
    await menu.getByRole("button", { name: "Colour", exact: true }).tap();
    await menu.getByRole("button", { name: "Colour #DC2626" }).tap();
    await expect.poll(async () => (await ed())[0].color).toBe("#DC2626");
    await menu.getByRole("button", { name: "Delete" }).tap();
    await expect.poll(async () => (await ed()).length).toBe(0);
    // Paste: a tap on empty space with the lasso offers it.
    await page.getByRole("button", { name: "Select (lasso)" }).tap();
    await page.touchscreen.tap(canvas.x + 200, canvas.y + 400);
    await menu.getByRole("button", { name: "Paste" }).tap();
    await expect.poll(async () => (await ed()).length).toBe(1);

    // A photo: Crop opens the crop overlay (Cancel closes it); Preview opens the lightbox.
    const dataUrl = await page.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 200;
      c.height = 150;
      c.getContext("2d")!.fillRect(0, 0, 200, 150);
      return c.toDataURL("image/png");
    });
    await page.getByTestId("photo-input").setInputFiles({ name: "demo.png", mimeType: "image/png", buffer: Buffer.from(dataUrl.split(",")[1], "base64") });
    await expect(menu.getByRole("button", { name: "Crop" })).toBeVisible();
    await menu.getByRole("button", { name: "Crop" }).tap();
    await expect(page.getByTestId("crop-overlay")).toBeVisible();
    await page.getByRole("toolbar", { name: "Crop controls" }).getByRole("button", { name: "Cancel" }).tap();
    await expect(page.getByTestId("crop-overlay")).toHaveCount(0);
    await menu.getByRole("button", { name: "Preview" }).tap();
    await expect(page.getByRole("dialog")).toBeVisible();
  });
});
