import { expect, test, type Locator, type Page } from "@playwright/test";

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
  test.describe(`welcome at ${width}px`, () => {
    test.use({ viewport: { width, height: 800 } });

    test("optional part: no horizontal scroll, targets at least 44px", async ({ page }) => {
      await page.goto("/dev/welcome");
      await expect(page.getByRole("heading", { level: 1, name: "Welcome to Studiesphere" })).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      // Add a long subject and open "Other" so the chips and the extra field are measured too.
      const subject = page.getByLabel("Add a subject");
      await subject.fill("Additional Mathematics and Further Stats");
      await subject.press("Enter");
      await page.getByRole("radio", { name: "Other" }).check();
      await expectTouchTargets([
        page.locator(".astryx-text-input").filter({ has: page.getByLabel("School, college or university") }),
        page.locator(".astryx-text-input").filter({ has: page.getByLabel("Level") }),
        page.locator(".astryx-text-input").filter({ has: page.getByLabel("Add a subject") }),
        page.getByRole("button", { name: "Add", exact: true }),
        page.getByRole("button", { name: /^Remove / }),
        ...["Friend or classmate", "Teacher", "Social media", "Search", "Other"].map((n) =>
          page.locator('[role="radiogroup"] > *').filter({ has: page.getByRole("radio", { name: n }) }),
        ),
        page.locator(".astryx-text-input").filter({ has: page.getByLabel("Where did you hear about us?") }),
        page.locator("label").filter({ hasText: "Email me now and then about new features" }),
        page.getByRole("button", { name: "Save and continue" }),
        page.getByRole("button", { name: "Skip for now" }),
      ]);
      expect(await overflowX(page)).toBeLessThanOrEqual(0);
    });

    test("details part: no horizontal scroll, targets at least 44px", async ({ page }) => {
      await page.goto("/dev/welcome?details=1");
      await expect(page.getByRole("heading", { level: 1, name: "A few details first" })).toBeVisible();
      await expectTouchTargets([
        page.locator(".astryx-date-input").filter({ has: page.getByLabel("Date of birth") }),
        page.getByRole("radio", { name: "Student" }),
        page.getByRole("radio", { name: "Teacher" }),
        page.getByRole("radio", { name: "Parent" }),
        page.locator('[data-touch-target="terms"]'),
        page.getByRole("button", { name: "Continue" }),
      ]);
      // With every inline error showing, it still fits.
      await page.getByRole("button", { name: "Continue" }).click();
      await expect(page.getByText("Agree to the Terms and Privacy Policy to continue").first()).toBeVisible();
      expect(await overflowX(page)).toBeLessThanOrEqual(0);
    });
  });
}

test("?details=1 hides Skip for now until the details are filled", async ({ page }) => {
  await page.goto("/dev/welcome?details=1");
  await expect(page.getByRole("heading", { level: 1, name: "A few details first" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Skip for now" })).toHaveCount(0);

  const birth = page.getByLabel("Date of birth");
  await birth.click();
  await birth.pressSequentially("03/04/2001");
  await birth.press("Tab");
  await page.getByRole("radio", { name: "Student" }).click();
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await expect(page.getByRole("button", { name: "Skip for now" })).toHaveCount(0);
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Welcome to Studiesphere" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Welcome to Studiesphere" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Skip for now" })).toBeVisible();
});
