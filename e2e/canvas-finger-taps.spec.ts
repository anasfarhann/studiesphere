import { expect, test, type Page } from "@playwright/test";

type EditorHook = { __editor?: { tool: string; scene: { all(): unknown[] }; canUndo(): boolean } };

/** Fires a quick, still tap with `fingers` touch pointers on the canvas (all down, then all up). */
async function fingerTap(page: Page, fingers: number) {
  await page.getByTestId("canvas").evaluate((canvas, n) => {
    const r = canvas.getBoundingClientRect();
    const at = (i: number) => ({ clientX: r.left + 200 + i * 40, clientY: r.top + 300 });
    const fire = (type: string, i: number) =>
      canvas.dispatchEvent(
        new PointerEvent(type, {
          pointerId: 50 + i, pointerType: "touch", isPrimary: i === 0, button: 0, buttons: type === "pointerdown" ? 1 : 0,
          bubbles: true, cancelable: true, ...at(i),
        }),
      );
    for (let i = 0; i < n; i++) fire("pointerdown", i);
    for (let i = 0; i < n; i++) fire("pointerup", i);
  }, fingers);
}

const tool = (page: Page) => page.evaluate(() => (window as unknown as EditorHook).__editor!.tool);
const count = (page: Page) => page.evaluate(() => (window as unknown as EditorHook).__editor!.scene.all().length);

test("a two-finger tap swaps to the eraser and back, and the toolbar follows", async ({ page }) => {
  await page.goto("/dev/canvas");
  await page.waitForFunction(() => (window as unknown as EditorHook).__editor !== undefined);
  await page.getByRole("button", { name: "Highlighter", exact: true }).click();
  expect(await tool(page)).toBe("highlighter");

  await fingerTap(page, 2);
  expect(await tool(page)).toBe("eraser");
  await expect(page.getByRole("button", { name: "Eraser", exact: true })).toHaveAttribute("aria-pressed", "true");

  await fingerTap(page, 2);
  expect(await tool(page)).toBe("highlighter");
  await expect(page.getByRole("button", { name: "Highlighter", exact: true })).toHaveAttribute("aria-pressed", "true");
  // The taps left no marks.
  expect(await count(page)).toBe(0);
});

test("a three-finger tap undoes the last stroke", async ({ page }) => {
  await page.goto("/dev/canvas");
  await page.waitForFunction(() => (window as unknown as EditorHook).__editor !== undefined);
  const box = await page.getByTestId("canvas").boundingBox();
  if (!box) throw new Error("canvas has no box");
  await page.mouse.move(box.x + 100, box.y + 200);
  await page.mouse.down();
  await page.mouse.move(box.x + 300, box.y + 240, { steps: 10 });
  await page.mouse.up();
  expect(await count(page)).toBe(1);

  await fingerTap(page, 3);
  expect(await count(page)).toBe(0);
  expect(await tool(page)).toBe("pen");
});

test("a shortcut set in Settings works on the canvas", async ({ page }) => {
  await page.goto("/dev/settings");
  await page.waitForLoadState("networkidle"); // a click before hydration does nothing
  // The second shortcut runs the lasso instead of the eraser swap, then takes Shift+L.
  await page.getByRole("button", { name: /^Shortcut 2 runs / }).click();
  await page.getByRole("menuitemradio", { name: /^Select \(lasso\)/ }).click();
  const lasso = page.getByTestId("shortcut-lasso");
  await lasso.getByRole("button", { name: "Change the key for Select (lasso)" }).click();
  await page.keyboard.press("Shift+L");
  await expect(lasso.getByRole("button", { name: "Change the key for Select (lasso)" })).toBeVisible();
  await expect(lasso.getByText("Press keys now")).toHaveCount(0);

  await page.goto("/dev/canvas");
  await page.waitForFunction(() => (window as unknown as EditorHook).__editor !== undefined);
  await page.keyboard.press("Shift+L");
  expect(await tool(page)).toBe("lasso");
  await expect(page.getByRole("button", { name: "Select (lasso)", exact: true })).toHaveAttribute("aria-pressed", "true");
});
