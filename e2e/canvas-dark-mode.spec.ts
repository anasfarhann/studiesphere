import { expect, test, type Page } from "@playwright/test";

type EditorHook = { __editor?: unknown };

test.use({ colorScheme: "dark" });

/** Relative luminance-ish brightness of an `rgb(...)`/`rgba(...)` string, 0..255. */
function brightness(rgb: string): number {
  const m = rgb.match(/\d+(\.\d+)?/g);
  if (!m) throw new Error(`unparseable colour ${rgb}`);
  const [r, g, b] = m.map(Number);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

test("under a dark system theme the app stays light: text is dark, the page is white", async ({ page }) => {
  await page.goto("/dev/canvas");
  await page.waitForFunction(() => (window as unknown as EditorHook).__editor !== undefined);
  const colours = await page.evaluate(() => {
    const body = getComputedStyle(document.body);
    return { text: body.color, bg: body.backgroundColor, scheme: getComputedStyle(document.documentElement).colorScheme };
  });
  expect(colours.scheme).toBe("light");
  expect(brightness(colours.text)).toBeLessThan(80);
  expect(brightness(colours.bg)).toBeGreaterThan(200);
  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute("content", "light");
});

/** A file that is too big shows the FileStatus overlay (on the paper) without touching the network. */
async function showFileStatus(page: Page) {
  await page.evaluate(() => {
    const input = document.querySelector('[data-testid="file-input"]') as HTMLInputElement;
    const big = new File([new Uint8Array(51 * 1024 * 1024)], "huge.pdf", { type: "application/pdf" });
    const dt = new DataTransfer();
    dt.items.add(big);
    input.files = dt.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  const status = page.getByTestId("file-status");
  await expect(status).toBeVisible();
  return status;
}

/** Brightness of the pixel the renderer painted at the middle of the canvas (the paper ground). */
async function paperBrightness(page: Page): Promise<number> {
  const rgb = await page.getByTestId("canvas").evaluate((el) => {
    const c = el as HTMLCanvasElement;
    const [r, g, b] = c.getContext("2d")!.getImageData(Math.floor(c.width / 2), Math.floor(c.height / 2), 1, 1).data;
    return `rgb(${r}, ${g}, ${b})`;
  });
  return brightness(rgb);
}

test("under a dark system theme, overlay panels keep explicit dark text", async ({ page }) => {
  await page.goto("/dev/canvas");
  await page.waitForFunction(() => (window as unknown as EditorHook).__editor !== undefined);
  const status = await showFileStatus(page);
  const text = await status.evaluate((el) => getComputedStyle(el).color);
  expect(brightness(text)).toBeLessThan(80);
});

test.describe("with the dark theme chosen (ss-theme=dark)", () => {
  test.beforeEach(async ({ context, baseURL }) => {
    await context.addCookies([{ name: "ss-theme", value: "dark", url: baseURL ?? "http://localhost:3100" }]);
  });

  test("the paper and what sits on it stay light; the top bar follows the dark theme", async ({ page }) => {
    await page.goto("/dev/canvas");
    await page.waitForFunction(() => (window as unknown as EditorHook).__editor !== undefined);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(await paperBrightness(page)).toBeGreaterThan(200);

    const status = await showFileStatus(page);
    const panel = await status.evaluate((el) => ({ text: getComputedStyle(el).color, bg: getComputedStyle(el).backgroundColor }));
    expect(brightness(panel.text)).toBeLessThan(80);
    expect(brightness(panel.bg)).toBeGreaterThan(200);

    // The tool pill is an app control: an unselected tool has light text in the dark theme.
    const eraser = page.getByRole("button", { name: "Eraser", exact: true });
    expect(brightness(await eraser.evaluate((el) => getComputedStyle(el).color))).toBeGreaterThan(150);
    // The floating undo button sits on an opaque dark base, not a translucent tint over the light paper.
    const undoBase = page.getByRole("button", { name: "Undo", exact: true }).locator("..");
    expect(brightness(await undoBase.evaluate((el) => getComputedStyle(el).backgroundColor))).toBeLessThan(80);
  });
});
