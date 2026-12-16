import { expect, test } from "@playwright/test";
import { showSettings } from "./tool-settings";

type EditorHook = { __editor?: { scene: { all(): unknown[] } } };

test("dragging the mouse across the canvas draws one stroke", async ({ page }) => {
  await page.goto("/dev/canvas");
  const canvas = page.getByTestId("canvas");
  await expect(canvas).toBeVisible();
  await expect(page.getByRole("button", { name: "Pen", exact: true })).toBeVisible();
  await page.waitForFunction(() => (window as unknown as EditorHook).__editor !== undefined);
  const box = await canvas.boundingBox();
  if (!box) throw new Error("canvas has no box");
  await page.mouse.move(box.x + 100, box.y + 100);
  await page.mouse.down();
  await page.mouse.move(box.x + 200, box.y + 150, { steps: 10 });
  await page.mouse.move(box.x + 300, box.y + 120, { steps: 10 });
  await page.mouse.up();
  const count = await page.evaluate(() => (window as unknown as EditorHook).__editor!.scene.all().length);
  expect(count).toBe(1);
});

test("a stroke is autosaved within 2 s", async ({ page }) => {
  await page.goto("/dev/canvas");
  const canvas = page.getByTestId("canvas");
  await page.waitForFunction(() => (window as unknown as EditorHook).__editor !== undefined);
  const status = page.getByTestId("save-status");
  await expect(status).toHaveText("Saved");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("canvas has no box");
  await page.mouse.move(box.x + 100, box.y + 100);
  await page.mouse.down();
  await page.mouse.move(box.x + 200, box.y + 150, { steps: 10 });
  await page.mouse.up();
  await expect(status).toHaveText("Saving…");
  await expect(status).toHaveText("Saved", { timeout: 2000 });
});

test("toolbar buttons opt out of double-tap zoom (touch-action: manipulation)", async ({ page }) => {
  await page.goto("/dev/canvas");
  await page.waitForFunction(() => (window as unknown as EditorHook).__editor !== undefined);
  const toolbar = page.getByRole("toolbar", { name: "Drawing tools" });
  expect(await toolbar.evaluate((el) => getComputedStyle(el).touchAction)).toBe("manipulation");
  const undo = page.getByRole("button", { name: "Undo" });
  expect(await undo.evaluate((el) => getComputedStyle(el).touchAction)).toBe("manipulation");
});

test("strokes can start in the gap between top-bar pills and just below the toolbar row", async ({ page }) => {
  await page.goto("/dev/canvas");
  await page.waitForFunction(() => (window as unknown as EditorHook).__editor !== undefined);
  const bar = await page.getByRole("toolbar", { name: "Drawing tools" }).boundingBox();
  if (!bar) throw new Error("toolbar has no box");
  const count = () => page.evaluate(() => (window as unknown as EditorHook).__editor!.scene.all().length);
  const draw = async (x: number, y: number) => {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 80, y + 60, { steps: 8 });
    await page.mouse.up();
  };
  // Top row, centred: empty space between the title slot and the undo/redo cluster.
  await draw(bar.x + bar.width / 2, Math.max(8, bar.y - 30));
  expect(await count()).toBe(1);
  // Just below the pen's settings strip, which hangs under the toolbar pill once the pen is tapped again.
  await showSettings(page);
  const strip = (await page.locator("#tool-options").boundingBox())!;
  await draw(bar.x + bar.width / 2, strip.y + strip.height + 6);
  expect(await count()).toBe(2);
});

test("at iPad portrait and phone widths the bar never overflows the page", async ({ page }) => {
  for (const [w, h] of [[834, 1194], [390, 844]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/dev/canvas");
    await page.waitForFunction(() => (window as unknown as EditorHook).__editor !== undefined);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
    await expect(page.getByTestId("save-status")).toBeVisible();
  }
});

test("at phone width the bottom notices stack without overlapping", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dev/canvas?demo=notices");
  await page.waitForFunction(() => (window as unknown as EditorHook).__editor !== undefined);
  const names = ["audio-status", "photo-status", "file-status"];
  const boxes = [];
  for (const id of names) {
    const el = page.getByTestId(id);
    await expect(el).toBeVisible();
    const b = await el.boundingBox();
    if (!b) throw new Error(`${id} has no box`);
    boxes.push(b);
  }
  for (let i = 0; i < boxes.length; i++) {
    expect(boxes[i].x).toBeGreaterThanOrEqual(0);
    expect(boxes[i].x + boxes[i].width).toBeLessThanOrEqual(390);
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      const overlap = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
      expect(overlap, `${names[i]} vs ${names[j]}`).toBe(false);
    }
  }
});

for (const [w, h] of [[834, 1194], [1280, 720], [390, 844]] as const) {
  test(`history panel opens below the top bar at ${w}px`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/dev/canvas");
    await page.waitForFunction(() => (window as unknown as EditorHook).__editor !== undefined);
    await page.getByRole("button", { name: "Page history" }).click();
    const panel = await page.getByRole("complementary", { name: "Page history" }).boundingBox();
    const bar = await page.getByTestId("canvas-topbar").boundingBox();
    if (!panel || !bar) throw new Error("missing box");
    expect(panel.y).toBeGreaterThanOrEqual(bar.y + bar.height);
  });
}

for (const vp of [
  { name: "iPad portrait", width: 834, height: 1194 },
  { name: "phone", width: 390, height: 844 },
]) {
  test(`toolbar keeps the pen, Photo and Record fully inside the viewport (${vp.name})`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/dev/canvas");
    await expect(page.getByTestId("canvas")).toBeVisible();
    for (const name of ["Pen", "Photo", "Record"]) {
      const box = await page.getByRole("button", { name, exact: true }).boundingBox();
      if (!box) throw new Error(`${name} has no box`);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

type SettingsHook = { __editor?: { scene: { all(): Array<{ size?: number; color?: string }> }; settings: { pen: { size: number; color: string } } } };

for (const [w, h] of [[834, 1194], [390, 844]] as const) {
  test(`a tap on the Pen shows its settings, the slider sets the stroke size, Escape hides it (${w}px)`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/dev/canvas");
    await page.waitForFunction(() => (window as unknown as EditorHook).__editor !== undefined);
    const pen = page.getByRole("button", { name: "Pen", exact: true });
    await expect(pen).toHaveAttribute("aria-expanded", "false");
    await pen.click();
    await expect(pen).toHaveAttribute("aria-expanded", "true");
    const slider = page.getByRole("slider", { name: "Pen size" });
    await expect(slider).toBeVisible();
    // Astryx's slider is a div[role=slider], not an input: set the size with the arrow keys (3 -> 12).
    await slider.focus();
    for (let i = 0; i < 9; i++) await page.keyboard.press("ArrowRight");
    await expect(page.getByText("12 px")).toBeVisible();

    // Every control in the panel sits inside the viewport and is at least 44px tall.
    // The Astryx slider's thumb is a 20px knob inside a 44px-tall field (its touch hit area is larger on a finger),
    // so the field stands in for the old range input.
    const controls = page.locator("#tool-options .astryx-slider-control").or(page.locator("#tool-options button"));
    const n = await controls.count();
    expect(n).toBeGreaterThan(1);
    for (let i = 0; i < n; i++) {
      const b = await controls.nth(i).boundingBox();
      if (!b) throw new Error("control has no box");
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(w);
      expect(b.y + b.height).toBeLessThanOrEqual(h);
      expect(b.height).toBeGreaterThanOrEqual(44);
    }
    const red = page.getByRole("button", { name: "Colour #DC2626" });
    await red.click();
    await expect(red).toHaveAttribute("aria-pressed", "true");

    await page.keyboard.press("Escape");
    await expect(pen).toHaveAttribute("aria-expanded", "false");
    await expect(pen).toBeFocused();

    const canvas = page.getByTestId("canvas");
    const box = await canvas.boundingBox();
    if (!box) throw new Error("canvas has no box");
    await page.mouse.move(box.x + 100, box.y + 300);
    await page.mouse.down();
    await page.mouse.move(box.x + 200, box.y + 350, { steps: 8 });
    await page.mouse.up();
    const stroke = await page.evaluate(() => (window as unknown as SettingsHook).__editor!.scene.all()[0]);
    expect(stroke).toMatchObject({ size: 12, color: "#DC2626" });
  });
}

test("the bar opens on the tool row; tapping the active tool shows and hides its settings; tapping the page closes them", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dev/canvas");
  const pen = page.getByRole("button", { name: "Pen", exact: true });
  await expect(pen).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("#tool-options")).toHaveCount(0);
  await pen.click();
  await expect(pen).toHaveAttribute("aria-expanded", "true");
  await pen.click();
  await expect(pen).toHaveAttribute("aria-expanded", "false");
  await pen.click();
  await expect(pen).toHaveAttribute("aria-expanded", "true");
  await page.mouse.click(200, 700);
  await expect(pen).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("#tool-options")).toHaveCount(0);
});

test.describe("tool pill arrangement", () => {
  const buttons = ["Pen", "Highlighter", "Eraser", "Select (lasso)", "Text", "Hand (pan)", "Photo", "Record"];
  const boxes = async (page: import("@playwright/test").Page) => {
    const out = [];
    for (const name of buttons) {
      const b = await page.getByRole("button", { name, exact: true }).boundingBox();
      if (!b) throw new Error(`${name} has no box`);
      out.push(b);
    }
    return out;
  };

  for (const w of [320, 390]) {
    test(`at ${w}px: an even grid, inserts under the first two tools, aligned with the undo row`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 700 });
      await page.goto("/dev/canvas?demo=title");
      await expect(page.getByTestId("canvas")).toBeVisible();
      const b = await boxes(page);
      for (const x of b) {
        expect(x.width).toBeGreaterThanOrEqual(44);
        expect(x.height).toBeGreaterThanOrEqual(44);
        expect(x.x + x.width).toBeLessThanOrEqual(w);
      }
      // Row 1: the six drawing tools at one pitch.
      const pitch = b[1].x - b[0].x;
      for (let i = 1; i < 6; i++) {
        expect(b[i].y).toBeCloseTo(b[0].y, 0);
        expect(b[i].x - b[i - 1].x).toBeCloseTo(pitch, 0);
      }
      // Row 2: Photo and Record in the first two columns.
      for (let i = 0; i < 2; i++) {
        expect(b[6 + i].y).toBeGreaterThan(b[0].y + b[0].height);
        expect(b[6 + i].x).toBeCloseTo(b[i].x, 0);
      }
      // The undo row shares the pill's left edge and its pitch.
      const pill = (await page.getByRole("toolbar", { name: "Drawing tools" }).boundingBox())!;
      const undo = (await page.getByRole("button", { name: "Undo" }).boundingBox())!;
      const redo = (await page.getByRole("button", { name: "Redo" }).boundingBox())!;
      expect(undo.x).toBeCloseTo(pill.x, 0);
      expect(redo.x - undo.x).toBeCloseTo(pitch, 0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    });
  }

  for (const w of [820, 1180]) {
    test(`at ${w}px: one row, the inserts after a visible rule`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 700 });
      await page.goto("/dev/canvas");
      await expect(page.getByTestId("canvas")).toBeVisible();
      const b = await boxes(page);
      for (const x of b) expect(x.y).toBeCloseTo(b[0].y, 0);
      const rule = page.getByRole("toolbar", { name: "Drawing tools" }).getByRole("separator").filter({ visible: true });
      await expect(rule).toHaveCount(1);
      const r = (await rule.boundingBox())!;
      expect(r.x).toBeGreaterThan(b[5].x + b[5].width);
      expect(r.x + r.width).toBeLessThan(b[6].x);
    });
  }
});
