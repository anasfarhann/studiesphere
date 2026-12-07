import { expect, test } from "@playwright/test";

test("the public home introduces the product and points visitors to signup", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1, name: "Handwritten notes, with the lecture beside them" })).toBeVisible();
  await expect(page.getByText("Notes, timetable, flashcards and quiz rooms for students on iPad and laptop.")).toBeVisible();
  await expect(page.locator("h1")).toHaveCount(1);
  const signupLinks = page.getByRole("link", { name: "Create a free account" });
  await expect(signupLinks).toHaveCount(2);
  await expect(signupLinks.first()).toHaveAttribute("href", "/signup");
  await expect(page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
  await expect(page).toHaveTitle(/Studiesphere/);
});

test("the sign-in route stays available for returning users", async ({ page }) => {
  await page.goto("/login");

  await expect(page.getByRole("heading", { level: 1, name: "Welcome back" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
});

test("the public home does not overflow on phones", async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Handwritten notes, with the lecture beside them" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  }
});

test("the sample study card reveals its answer and takes a rating", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Show answer" }).click();
  await expect(page.getByText("ATP, the cell’s energy", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Good" }).click();
  await expect(page.getByText("Card 2 of 3")).toBeVisible();
});

test("signup explains the password rule before submitting", async ({ page }) => {
  await page.goto("/signup");
  const field = page.getByLabel("Password", { exact: true });
  await expect(field).toHaveAccessibleDescription("At least 8 characters");
  await field.fill("longenough");
  await expect(page.getByText("At least 8 characters")).toHaveAttribute("data-met", "true");
});

test("auth pages put the page heading first and have their own titles", async ({ page }) => {
  for (const [path, title] of [["/login", "Sign in · Studiesphere"], ["/signup", "Create your account · Studiesphere"]]) {
    await page.goto(path);
    await expect(page).toHaveTitle(title);
    const first = await page.locator("h1, h2, h3").first().evaluate((el) => el.tagName);
    expect(first).toBe("H1");
  }
});
