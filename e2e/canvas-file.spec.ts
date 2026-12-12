import { expect, test } from "@playwright/test";

type EditorHook = { __editor?: { scene: { all(): { type: string; fileName?: string; mime?: string; bytes?: number }[] } } };

test("the toolbar no longer offers a File button; files already on a page keep their cards", async ({ page }) => {
  await page.goto("/dev/canvas?demo=thumb");
  await page.waitForFunction(() => (window as unknown as EditorHook).__editor !== undefined);
  await expect(page.getByRole("button", { name: "File", exact: true })).toHaveCount(0);
  await expect(page.getByTestId("file-input")).toHaveCount(0);
  await page.waitForFunction(() => (window as unknown as EditorHook).__editor!.scene.all().some((e) => e.type === "file"));
  await expect(page.getByRole("button", { name: "Open demo.pdf" })).toBeVisible();
});

test("a PDF card with a thumbnail shows the first-page image above the card", async ({ page }) => {
  await page.goto("/dev/canvas?demo=thumb");
  const img = page.getByTestId("file-thumb");
  await expect(img).toBeVisible();
  await expect.poll(() => img.evaluate((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0)).toBe(true);
  await expect(page.getByRole("button", { name: "Open demo.pdf" })).toBeVisible();
});
