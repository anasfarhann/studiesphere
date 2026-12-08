import { expect, test } from "@playwright/test";

// The New folder dialog's colour choices: every name is fully visible and no two options overlap
// (regression: a horizontal RadioList squeezed the labels under the next option's dot).
for (const width of [320, 390, 1280]) {
  test(`new folder colour names don't overlap at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/dev/dashboard", { waitUntil: "networkidle" });
    const open = page.getByRole("button", { name: "New folder" });
    // Retry until hydrated: a click before React attaches its handler does nothing.
    await expect(async () => {
      await open.click();
      await expect(page.getByRole("dialog")).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15000 });
    const radios = page.getByRole("dialog").getByRole("radio");
    await expect(radios).toHaveCount(6);
    const rows = await radios.evaluateAll((els) =>
      els.map((el) => {
        const row = el.closest(".astryx-item") as HTMLElement;
        const r = row.getBoundingClientRect();
        // The painted extent of the row's text, which can spill past a squeezed row box.
        const range = document.createRange();
        range.selectNodeContents(row);
        const t = range.getBoundingClientRect();
        const x = Math.min(r.x, t.x), right = Math.max(r.right, t.right);
        return {
          box: { x, y: r.y, w: right - x, h: r.height },
          clipped: row.scrollWidth > row.clientWidth + 1 || t.right > r.right + 1,
          text: (row.textContent ?? "").trim(),
        };
      }),
    );
    for (const row of rows) expect(row.clipped, `"${row.text}" is cut off`).toBe(false);
    for (let i = 0; i < rows.length; i++)
      for (let j = i + 1; j < rows.length; j++) {
        const a = rows[i].box, b = rows[j].box;
        const overlap = a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
        expect(overlap, `"${rows[i].text}" overlaps "${rows[j].text}"`).toBe(false);
      }
    const dialog = await page.getByRole("dialog").boundingBox();
    for (const row of rows) expect(row.box.x + row.box.w).toBeLessThanOrEqual(dialog!.x + dialog!.width);
  });
}
