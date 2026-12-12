import { expect, test, type Locator, type Page } from "@playwright/test";

const email = process.env.E2E_USER_EMAIL;
const password = process.env.E2E_USER_PASSWORD;

const overflowX = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function expectTouchTargets(targets: Locator[]) {
  let i = 0;
  for (const target of targets) {
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    i += 1;
    expect(box, `target ${i} has a box`).not.toBeNull();
    expect(box!.height, `target ${i} height`).toBeGreaterThanOrEqual(44);
    expect(box!.width, `target ${i} width`).toBeGreaterThanOrEqual(44);
  }
}

for (const width of [320, 1280]) {
  test.describe(`admin at ${width}px`, () => {
    test.use({ viewport: { width, height: 800 } });

    test("no page-level horizontal scroll, targets at least 44px, table scrolls in its own container", async ({ page }) => {
      await page.goto("/dev/admin");
      await expect(page.getByRole("heading", { level: 1, name: "Admin" })).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      const m = page.getByRole("main");
      const users = m.getByRole("table").first();
      await expect(users.getByRole("columnheader")).toHaveCount(7);
      await expect(users.getByRole("row")).toHaveCount(51);
      await expectTouchTargets([
        m.locator(".astryx-text-input").filter({ has: page.getByLabel("Search name or email") }),
        m.locator(".astryx-selector").filter({ has: page.getByRole("combobox", { name: "Role", exact: true }) }),
        m.locator(".astryx-selector").filter({ has: page.getByRole("combobox", { name: "Plan", exact: true }) }),
        m.getByRole("button", { name: "Apply" }),
        m.getByRole("link", { name: "Next" }),
        ...["How many codes", "Months of Pro"].map((name) => m.locator(".astryx-selector").filter({ has: page.getByRole("combobox", { name, exact: true }) })),
        m.locator(".astryx-text-input").filter({ has: page.getByLabel("Note (optional)") }),
        m.getByRole("button", { name: "Make codes" }),
      ]);
      expect(await overflowX(page)).toBeLessThanOrEqual(0);
      if (width === 320) {
        // The table is wider than the screen, so it scrolls inside its own region.
        const scrolls = await users.evaluate((table) => {
          for (let el: HTMLElement | null = table.parentElement; el; el = el.parentElement) {
            if (el.scrollWidth > el.clientWidth && getComputedStyle(el).overflowX !== "visible") return true;
          }
          return false;
        });
        expect(scrolls).toBe(true);
      }
    });

    test("search and paging live in the URL", async ({ page }) => {
      await page.goto("/dev/admin");
      await page.getByRole("main").getByRole("link", { name: "Next" }).click();
      await expect(page).toHaveURL(/\/dev\/admin\?page=2$/);
      await expect(page.getByText("Showing 51 to 100 of 120 users")).toBeVisible();
      await page.getByLabel("Search name or email").fill("user11");
      await page.getByRole("button", { name: "Apply" }).click();
      await expect(page).toHaveURL(/q=user11/);
      await expect(page.getByRole("cell", { name: "user11@example.com" })).toBeVisible();
    });

    test("a page past the end offers the first page", async ({ page }) => {
      await page.goto("/dev/admin?page=9");
      await expect(page.getByText("No users on this page.")).toBeVisible();
      await page.getByRole("link", { name: "Go to the first page" }).click();
      await expect(page).toHaveURL(/\/dev\/admin$/);
      await expect(page.getByRole("table").first().getByRole("row")).toHaveCount(51);
    });
  });
}

test("admin makes promo codes and sees who used the recent ones", async ({ page }) => {
  await page.goto("/dev/admin");
  const promo = page.getByRole("region", { name: "Pro promo codes" });
  await expect(promo.getByRole("cell", { name: "7KQM-X3PA-9DTW" })).toBeVisible();
  await expect(promo.getByText("Not used yet")).toHaveCount(2);
  await promo.getByRole("button", { name: "Make codes" }).click();
  await expect(promo.getByText("10 new codes")).toBeVisible();
  await expect(promo.getByRole("button", { name: "Copy codes" })).toBeVisible();
});

test("a signed-in non-admin gets a 404 at /app/settings/admin", async ({ page }) => {
  test.skip(!email || !password, "needs E2E_USER_EMAIL and E2E_USER_PASSWORD (a confirmed, non-admin user)");
  await page.goto("/login");
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password", { exact: true }).fill(password!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/app$/);
  const res = await page.goto("/app/settings/admin");
  expect(res?.status()).toBe(404);
});
