import { expect, test } from "@playwright/test";

const nav = (page: import("@playwright/test").Page) => page.getByRole("navigation", { name: "Main navigation" });

test("landing: the top bar marks the section you are reading", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 820 });
  await page.goto("/");
  const how = nav(page).getByRole("link", { name: "How it works" });
  const pricing = nav(page).getByRole("link", { name: "Pricing" });
  await expect(how).toBeVisible();
  // At the top, in the hero, none is marked.
  await expect(nav(page).locator('[aria-current="location"]')).toHaveCount(0);

  await pricing.click();
  await expect(pricing).toHaveAttribute("aria-current", "location");
  await expect(how).not.toHaveAttribute("aria-current", "location");
  // It looks different from the others, not only to a screen reader.
  const deco = (l: typeof how) => l.evaluate((el) => getComputedStyle(el).textDecorationLine);
  expect(await deco(pricing)).toContain("underline");
  expect(await deco(how)).not.toContain("underline");

  await page.evaluate(() => document.getElementById("how")!.scrollIntoView());
  await expect(how).toHaveAttribute("aria-current", "location");
  await expect(pricing).not.toHaveAttribute("aria-current", "location");

  await page.evaluate(() => scrollTo(0, 0));
  await expect(nav(page).locator('[aria-current="location"]')).toHaveCount(0);
});
