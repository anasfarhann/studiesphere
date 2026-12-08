import { expect, test } from "@playwright/test";

// Astryx's large controls are 36px; the kit lifts them to 44px with token-based min sizes.
test.describe("kit controls are at least 44x44 at 390px wide", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("PillButton, IconButton and Chip on the dashboard fixture", async ({ page }) => {
    await page.goto("/dev/dashboard");
    const targets = [
      page.getByRole("main").getByRole("button", { name: "New page" }).first(),
      page.getByRole("button", { name: /^Actions for / }).first(),
      page.getByRole("group", { name: "Filter folders" }).getByRole("button").first(),
    ];
    for (const t of targets) {
      await t.scrollIntoViewIfNeeded();
      const b = await t.boundingBox();
      expect(b!.width).toBeGreaterThanOrEqual(44);
      expect(b!.height).toBeGreaterThanOrEqual(44);
    }
  });

  test("a long folder chip truncates its label inside the phone width", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto("/dev/dashboard");
    const chip = page.getByRole("group", { name: "Filter folders" }).getByRole("button", { name: /A very long folder name/ });
    const b = await chip.boundingBox();
    expect(b!.x + b!.width).toBeLessThanOrEqual(320);
    // The visible label: the deepest non-aria-hidden element holding the whole text.
    const label = await chip.evaluate((el) => {
      const full = el.getAttribute("aria-label") ?? "";
      const holders = [...el.querySelectorAll("*")].filter((n) => n.textContent === full && !n.closest('[aria-hidden="true"]') && ![...n.children].some((c) => c.textContent === full));
      const n = holders[0] as HTMLElement | undefined;
      if (!n) return null;
      const cs = getComputedStyle(n);
      return { textOverflow: cs.textOverflow, overflow: cs.overflow, whiteSpace: cs.whiteSpace, scrollWidth: n.scrollWidth, clientWidth: n.clientWidth };
    });
    expect(label).not.toBeNull();
    expect(label!.textOverflow).toBe("ellipsis");
    expect(["hidden", "clip"]).toContain(label!.overflow);
    expect(label!.whiteSpace).toBe("nowrap");
    expect(label!.scrollWidth).toBeGreaterThan(label!.clientWidth);
  });
});
