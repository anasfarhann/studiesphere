import { expect, test, type Locator, type Page } from "@playwright/test";

/*
 * Safari 17 to 25 has no CSS anchor positioning, and WebKit cannot be downloaded in every environment, so these tests
 * run in Chromium with feature detection reporting "unsupported" and check the polyfill's work on the opened layer.
 */
test.use({ viewport: { width: 1180, height: 820 } });

test.beforeEach(async ({ page }) => {
  // Report what Safari 17 to 25 reports. Shipped Chromium cannot switch the feature off, so the native rules stay
  // active underneath; the markers asserted below (set only by the polyfill) show the polyfill did the placing.
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS);
    CSS.supports = ((...a: string[]) => (String(a[0]).includes("anchor-name") || String(a[0]).includes("position-anchor") ? false : supports(...(a as [string, string]))) ) as typeof CSS.supports;
  });
});

const GAP = 12; // the layer may sit this far (menu offset plus rounding) from the trigger edge

async function expectNextTo(layer: Locator, trigger: Locator) {
  const l = (await layer.boundingBox())!;
  const t = (await trigger.boundingBox())!;
  expect(l && t).toBeTruthy();
  const below = l.y - (t.y + t.height);
  const above = t.y - (l.y + l.height);
  const near = (below >= -GAP && below <= GAP) || (above >= -GAP && above <= GAP);
  expect(near, `layer ${JSON.stringify(l)} should touch trigger ${JSON.stringify(t)}`).toBe(true);
  // And overlap its trigger horizontally, rather than being centred on the page.
  expect(l.x < t.x + t.width && l.x + l.width > t.x).toBe(true);
}

/** The polyfill rewrites a layer's inline anchor styles and marks it; nothing else sets data-has-inline-styles. */
async function expectPolyfilled(layer: Locator) {
  await expect(layer.locator("xpath=ancestor-or-self::*[@data-layer-anchored][1]")).toHaveAttribute("data-has-inline-styles", /.*/);
}

async function ready(page: Page, url: string) {
  await page.goto(url);
  await page.waitForLoadState("networkidle");
  await expect(page.locator("html")).toHaveAttribute("data-anchor-polyfill", "on");
}

test("page actions menu opens next to its trigger when feature detection reports no support", async ({ page }) => {
  await ready(page, "/dev/folder");
  const trigger = page.getByRole("button", { name: "Actions for Mitosis" });
  await trigger.click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await expect.poll(async () => {
    const l = (await menu.boundingBox())!;
    const t = (await trigger.boundingBox())!;
    return Math.min(Math.abs(l.y - (t.y + t.height)), Math.abs(t.y - (l.y + l.height)));
  }).toBeLessThanOrEqual(GAP);
  await expectPolyfilled(menu);
  await expectNextTo(menu, trigger);
});

test("a Selector list opens over its trigger when feature detection reports no support", async ({ page }) => {
  await ready(page, "/dev/timetable");
  await page.getByRole("button", { name: "Add class" }).click();
  const dlg = page.getByRole("dialog", { name: "Add class" });
  await expect(dlg).toBeVisible();
  await page.waitForTimeout(500); // the dialog scales in; measure it at rest
  const trigger = dlg.getByRole("combobox", { name: "Notes folder" });
  await trigger.click();
  const list = page.getByRole("listbox");
  await expect(list).toBeVisible();
  // Astryx opens a Selector list over its trigger (like a native select): aligned with its start edge and covering it.
  const l = (await list.boundingBox())!;
  const t = (await trigger.boundingBox())!;
  expect(Math.abs(l.x - t.x)).toBeLessThanOrEqual(16);
  expect(t.y).toBeGreaterThanOrEqual(l.y - 1);
  expect(t.y + t.height).toBeLessThanOrEqual(l.y + l.height + 1);
  await expectPolyfilled(list);
});

test("the polyfill is not loaded where anchor positioning is supported", async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 1180, height: 820 } })).newPage();
  await page.goto("/dev/folder");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("html")).not.toHaveAttribute("data-anchor-polyfill", /.*/);
});
