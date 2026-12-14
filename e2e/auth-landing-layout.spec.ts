import { expect, test } from "@playwright/test";

const viewports = [
  { name: "small phone", width: 320, height: 640, panel: false },
  { name: "phone", width: 390, height: 844, panel: false },
  { name: "iPad", width: 834, height: 1194, panel: true },
  { name: "laptop", width: 1280, height: 820, panel: true },
];

async function overflowX(page: import("@playwright/test").Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

for (const vp of viewports) {
  for (const path of ["/login", "/signup", "/forgot-password", "/reset-password"]) {
    test(`${path} has no horizontal overflow at ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      // The headline shows at every size; the lead and the notebook page only where there is room.
      await expect(page.getByText("Your notes, classes and revision in one notebook")).toBeVisible();
      const lead = page.getByText("Write with Apple Pencil, record the lecture on the same page", { exact: false });
      if (vp.panel) await expect(lead).toBeVisible();
      else await expect(lead).toBeHidden();
      const sketch = page.getByText("Mitochondria = powerhouse");
      if (vp.width >= 1024) await expect(sketch).toBeVisible();
      else await expect(sketch).toBeHidden();
      expect(await overflowX(page)).toBeLessThanOrEqual(0);
    });
  }

  test(`sign-in layout at ${vp.name}: heading, Forgot link and form fit`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Welcome back", level: 1 })).toBeInViewport();
    await expect(page.getByRole("link", { name: "Forgot password?" })).toHaveAttribute("href", "/forgot-password");
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    // The brand header is compact: the form starts without scrolling.
    await expect(page.getByRole("button", { name: "Sign in" })).toBeInViewport();
    // Touch targets on the form are at least 44 px tall.
    for (const target of [
      page.getByRole("link", { name: "Forgot password?" }),
      page.getByRole("button", { name: "Show password" }),
      page.getByRole("button", { name: "Sign in" }),
      page.getByRole("link", { name: "Create a free account" }),
    ]) {
      const box = await target.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }
    expect(await overflowX(page)).toBeLessThanOrEqual(0);
  });
}

test("sign-up at 320px: no horizontal scroll and every new control is at least 44px tall", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/signup");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // The visual control box is the tap target; the native input inside it is smaller.
  const controls = [
    page.locator(".astryx-text-input").filter({ has: page.getByLabel("Name", { exact: true }) }),
    page.locator(".astryx-date-input").filter({ has: page.getByLabel("Date of birth") }),
    page.getByRole("radio", { name: "Student" }),
    page.getByRole("radio", { name: "Teacher" }),
    page.getByRole("radio", { name: "Parent" }),
    page.locator('[data-touch-target="terms"]'),
    page.getByRole("link", { name: "Terms of Service" }),
    page.getByRole("link", { name: "Privacy Policy" }),
  ];
  for (const control of controls) {
    await control.scrollIntoViewIfNeeded();
    const box = await control.boundingBox();
    expect(box, "control has a box").not.toBeNull();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
  expect(await overflowX(page)).toBeLessThanOrEqual(0);

  // With every inline error showing, the form still fits.
  await page.getByLabel("Email").fill("a@b.co");
  await page.getByLabel("Password", { exact: true }).fill("correct-horse-1");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Agree to the Terms and Privacy Policy to continue").first()).toBeVisible();
  expect(await overflowX(page)).toBeLessThanOrEqual(0);
});

test("in dark mode the desk is dark paper and the notebook page stays light paper", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "ss-theme", value: "dark", url: baseURL! }]);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/login");
  const luminance = (rgb: string) => {
    const [r, g, b] = rgb.match(/\d+(\.\d+)?/g)!.map(Number);
    return (r + g + b) / 3;
  };
  const desk = page.getByRole("region", { name: "About Studiesphere" });
  const sheet = page.getByText("Mitochondria = powerhouse").locator("xpath=ancestor::*[contains(@class, 'page')][1]");
  expect(luminance(await desk.evaluate((el) => getComputedStyle(el).backgroundColor))).toBeLessThan(60);
  expect(luminance(await sheet.evaluate((el) => getComputedStyle(el).backgroundColor))).toBeGreaterThan(230);
  // Decorative: the page is hidden from assistive tech; the headline is not.
  await expect(page.getByText("Mitochondria = powerhouse").locator("xpath=ancestor::*[@aria-hidden='true']")).toHaveCount(1);
});
