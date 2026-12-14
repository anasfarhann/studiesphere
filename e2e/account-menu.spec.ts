import { expect, test } from "@playwright/test";

// The account panel's Settings and Sign out buttons share one width, at phone and desktop sizes.
for (const width of [390, 1280]) {
  test(`account panel buttons are the same width at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/dev/admin");
    // From 1024px the sidebar is docked beside the page; narrower screens open it from the menu button.
    if (width < 1024) await page.getByRole("button", { name: "Open menu" }).click();
    await expect(async () => {
      await page.getByRole("button", { name: "Settings" }).first().click();
      await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible({ timeout: 1000 });
    }).toPass();
    const settings = await page.getByRole("link", { name: "Settings" }).last().boundingBox();
    const signOut = await page.getByRole("button", { name: "Sign out" }).boundingBox();
    expect(settings && signOut).toBeTruthy();
    expect(Math.abs(settings!.width - signOut!.width)).toBeLessThan(1);
    expect(Math.abs(settings!.x - signOut!.x)).toBeLessThan(1);
    await page.screenshot({ path: `/tmp/account-menu-${width}.png` });
  });
}
