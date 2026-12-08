import { expect, test, type Page } from "@playwright/test";

type EditorHook = { __editor?: unknown };

/** Parses `rgb(...)`/`rgba(...)` into [r, g, b, a]. */
function rgba(css: string): [number, number, number, number] {
  const [r, g, b, a = 1] = (css.match(/\d+(\.\d+)?/g) ?? []).map(Number);
  return [r, g, b, a];
}

/** WCAG contrast ratio of a (possibly translucent) foreground colour drawn over an opaque background. */
function contrast(fg: string, bg: string): number {
  const [br, bgG, bb] = rgba(bg);
  const [fr, fgG, fb, fa] = rgba(fg);
  const over = [fr * fa + br * (1 - fa), fgG * fa + bgG * (1 - fa), fb * fa + bb * (1 - fa)];
  const lum = ([r, g, b]: number[]) => {
    const [lr, lg, lb] = [r, g, b].map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
  };
  const [hi, lo] = [lum(over), lum([br, bgG, bb])].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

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
  test("the canvas element itself is light, so the paper never flashes dark before the renderer paints", async ({ page }) => {
    await page.goto("/dev/canvas");
    // The canvas mounts once the page has loaded on the client; read it as soon as it exists, editor or not. Its CSS
    // background is what shows until the renderer's first frame.
    const canvas = page.getByTestId("canvas");
    await canvas.waitFor({ state: "attached" });
    const surface = await canvas.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(brightness(surface)).toBeGreaterThan(200);
  });

  test("the unselected default ink swatch keeps a visible edge on the dark options panel", async ({ page }) => {
    await page.goto("/dev/canvas");
    await page.waitForFunction(() => (window as unknown as EditorHook).__editor !== undefined);
    await page.getByRole("button", { name: "Pen", exact: true }).click();
    await page.getByRole("button", { name: "Colour #2563EB" }).click();
    const black = page.getByRole("button", { name: "Colour #1B1A1F" });
    await expect(black).toHaveAttribute("aria-pressed", "false");
    const { edge, panel } = await black.evaluate((btn) => {
      const dot = btn.querySelector("span[style]") as HTMLElement;
      let n: HTMLElement | null = btn.parentElement;
      // The first opaque surface behind the swatch is the options panel.
      while (n && /rgba\(.*,\s*0\)$|transparent/.test(getComputedStyle(n).backgroundColor)) n = n.parentElement;
      return { edge: getComputedStyle(dot).borderTopColor, panel: n ? getComputedStyle(n).backgroundColor : "" };
    });
    expect(contrast(edge, panel)).toBeGreaterThanOrEqual(3);
  });
});
