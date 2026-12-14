import { expect, test, type Page } from "@playwright/test";
import { showSettings } from "./tool-settings";

type EditorHook = { __editor?: unknown };

const TOOLS = ["Pen", "Highlighter", "Eraser", "Text"] as const;

async function open(page: Page, width: number, theme: "light" | "dark") {
  await page.context().addCookies([{ name: "ss-theme", value: theme, url: "http://localhost:3100" }]);
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/dev/canvas");
  await page.waitForFunction(() => (window as unknown as EditorHook).__editor !== undefined);
}

const box = async (page: Page, sel: string) => (await page.locator(sel).boundingBox())!;

/*
 * Opening a tool's settings keeps the tool box (the pill) the width of its tools and only grows it downward: the
 * settings sit under the tools, no wider than them, wrapped to fit.
 */
for (const theme of ["light", "dark"] as const) {
  for (const width of [320, 390, 820, 1180]) {
    test(`tool settings extend the pill downward only, never wider (${width}px, ${theme})`, async ({ page }) => {
      await open(page, width, theme);
      for (const tool of TOOLS) {
        // The tool row alone: settings closed.
        await page.getByRole("button", { name: tool, exact: true }).click();
        if ((await page.getByRole("button", { name: tool, exact: true }).getAttribute("aria-expanded")) === "true") {
          await page.getByRole("button", { name: tool, exact: true }).click();
        }
        await expect(page.locator("[data-tool-settings]")).toHaveCount(0);
        const closed = await box(page, '[data-testid="tool-box"]');
        const tools = await box(page, '[data-testid="tool-box"] [role="toolbar"]');

        await showSettings(page, tool);
        const settings = page.locator("[data-tool-settings]");
        await expect(settings).toBeVisible();
        const opened = await box(page, '[data-testid="tool-box"]');
        const panel = (await settings.boundingBox())!;

        expect(Math.abs(opened.width - closed.width), `${tool}: pill width ${closed.width} -> ${opened.width}`).toBeLessThanOrEqual(1);
        expect(Math.abs(opened.x - closed.x), `${tool}: pill moved sideways`).toBeLessThanOrEqual(1);
        expect(opened.height, `${tool}: pill grows downward`).toBeGreaterThan(closed.height);
        expect(panel.y, `${tool}: settings under the tools`).toBeGreaterThanOrEqual(tools.y + tools.height - 1);
        expect(panel.x).toBeGreaterThanOrEqual(opened.x - 1);
        expect(panel.x + panel.width, `${tool}: settings no wider than the pill`).toBeLessThanOrEqual(opened.x + opened.width + 1);
        // Nothing inside the settings spills past them, and the page never scrolls sideways.
        const spill = await settings.evaluate((el) => {
          const r = el.getBoundingClientRect();
          // Every control a finger can reach (visually hidden labels and closed tooltips are left out).
          const controls = [...el.querySelectorAll<HTMLElement>("button, input, [role=slider], [role=switch], [role=radio], [role=img]")];
          return controls
            .filter((c) => c.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
            .filter((c) => {
              const b = c.getBoundingClientRect();
              return b.width > 1 && (b.left < r.left - 1 || b.right > r.right + 1);
            })
            .map((c) => c.getAttribute("aria-label") ?? c.textContent);
        });
        expect(spill, `${tool}: controls overflow the settings`).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

        if (width === 390 && theme === "light" && tool === "Pen") {
          await page.screenshot({ path: ".superpowers/polish/dec14-toolbar-390-light.png" });
        }
      }
    });
  }
}
