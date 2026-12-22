import { expect, test } from "@playwright/test";

test("an address with no page says so and leads back into the app", async ({ page }) => {
  const res = await page.goto("/no-such-page");
  expect(res!.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "This page isn't here" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Go to Home" })).toHaveAttribute("href", "/app");
  await expect(page.getByRole("link", { name: "My notes" })).toHaveAttribute("href", "/app/notes");
});
