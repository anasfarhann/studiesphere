import { expect, test, type BrowserContext, type Page } from "@playwright/test";

/** Relative luminance-ish brightness of an `rgb(...)`/`rgba(...)` string, 0..255. */
function brightness(rgb: string): number {
  const m = rgb.match(/\d+(\.\d+)?/g);
  if (!m) throw new Error(`unparseable colour ${rgb}`);
  const [r, g, b] = m.map(Number);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

async function setTheme(context: BrowserContext, baseURL: string | undefined, value: string) {
  await context.addCookies([{ name: "ss-theme", value, url: baseURL ?? "http://localhost:3100" }]);
}

/** The body background straight after the server HTML is parsed, before hydration can change anything. */
async function firstPaintBody(page: Page): Promise<number> {
  await page.goto("/login", { waitUntil: "domcontentloaded" });
  return brightness(await page.evaluate(() => getComputedStyle(document.body).backgroundColor));
}

test.describe("theme cookie ss-theme=dark", () => {
  test("the server renders dark: data-theme, color-scheme meta, dark body on first paint", async ({ page, context, baseURL }) => {
    await setTheme(context, baseURL, "dark");
    const html = await (await page.request.get("/login")).text();
    expect(html).toMatch(/<html[^>]*data-theme="dark"/);
    expect(html).toMatch(/<meta name="color-scheme" content="dark"/);
    expect(html).toMatch(/<meta name="theme-color" content="#1b1b1b"/);
    expect(await firstPaintBody(page)).toBeLessThan(80);
    await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute("content", "dark");
  });

  test("the page stays dark after hydration", async ({ page, context, baseURL }) => {
    await setTheme(context, baseURL, "dark");
    await page.goto("/login");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(brightness(await page.evaluate(() => getComputedStyle(document.body).backgroundColor))).toBeLessThan(80);
    expect(brightness(await page.evaluate(() => getComputedStyle(document.body).color))).toBeGreaterThan(180);
  });
});

test.describe("theme cookie ss-theme=system", () => {
  test("follows a dark OS on first paint, with no data-theme and both theme colours", async ({ page, context, baseURL }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await setTheme(context, baseURL, "system");
    const html = await (await page.request.get("/login")).text();
    expect(html).not.toMatch(/<html[^>]*data-theme=/);
    expect(html).toMatch(/<meta name="color-scheme" content="light dark"/);
    const themeColors = html.match(/<meta name="theme-color"[^>]*>/g) ?? [];
    expect(themeColors).toHaveLength(2);
    expect(themeColors.some((m) => m.includes('content="#f1f1f1"') && m.includes('media="(prefers-color-scheme: light)"'))).toBe(true);
    expect(themeColors.some((m) => m.includes('content="#1b1b1b"') && m.includes('media="(prefers-color-scheme: dark)"'))).toBe(true);
    expect(await firstPaintBody(page)).toBeLessThan(80);
  });

  test("follows a light OS", async ({ page, context, baseURL }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await setTheme(context, baseURL, "system");
    expect(await firstPaintBody(page)).toBeGreaterThan(200);
  });

  test("needs no script to follow the OS", async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, colorScheme: "dark" });
    await setTheme(context, baseURL, "system");
    const page = await context.newPage();
    await page.goto(`${baseURL}/login`);
    expect(brightness(await page.evaluate(() => getComputedStyle(document.body).backgroundColor))).toBeLessThan(80);
    await context.close();
  });
});

test.describe("default and unknown values are light", () => {
  test.use({ colorScheme: "dark" });

  test("no cookie under a dark OS renders light", async ({ page }) => {
    const html = await (await page.request.get("/login")).text();
    expect(html).toMatch(/<html[^>]*data-theme="light"/);
    expect(html).toMatch(/<meta name="color-scheme" content="light"/);
    expect(await firstPaintBody(page)).toBeGreaterThan(200);
  });

  test("ss-theme=garbage under a dark OS renders light", async ({ page, context, baseURL }) => {
    await setTheme(context, baseURL, "garbage");
    const html = await (await page.request.get("/login")).text();
    expect(html).toMatch(/<html[^>]*data-theme="light"/);
    expect(await firstPaintBody(page)).toBeGreaterThan(200);
    await page.waitForLoadState("load");
    expect(brightness(await page.evaluate(() => getComputedStyle(document.body).backgroundColor))).toBeGreaterThan(200);
  });
});
