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

function brightness(rgb: string): number {
  const m = rgb.match(/\d+(\.\d+)?/g);
  if (!m) throw new Error(`unparseable colour ${rgb}`);
  const [r, g, b] = m.map(Number);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

const main = (page: Page) => page.getByRole("main");

for (const width of [320, 1280]) {
  test.describe(`settings at ${width}px`, () => {
    test.use({ viewport: { width, height: 800 } });

    test("no horizontal scroll, targets at least 44px", async ({ page }) => {
      await page.goto("/dev/settings?admin=1");
      await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      const m = main(page);
      const role = m.getByRole("radiogroup", { name: "I am a" });
      const theme = m.getByRole("radiogroup", { name: "Theme" });
      await expectTouchTargets([
        m.locator(".astryx-text-input").filter({ has: page.getByLabel("Name", { exact: true }) }),
        ...["Student", "Teacher", "Parent"].map((n) => role.getByRole("radio", { name: n })),
        m.getByRole("checkbox", { name: "Email me now and then about new features" }).locator("xpath=ancestor::*[contains(@class,'astryx-checkbox')][1]"),
        m.getByRole("button", { name: "Save profile" }),
        ...["Light", "Dark", "Match device"].map((n) => theme.locator("> *").filter({ has: page.getByRole("radio", { name: n }) })),
        m.getByRole("link", { name: "Terms of Service" }),
        m.getByRole("link", { name: "Privacy Policy" }),
        m.getByRole("link", { name: /^Email us at / }),
        m.getByRole("link", { name: "Open admin" }),
      ]);
      expect(await overflowX(page)).toBeLessThanOrEqual(0);
      // The long email wraps inside its card instead of being cut off.
      const card = m.locator("section").filter({ has: page.getByRole("heading", { name: "Profile" }) });
      const email = card.getByText("aisyah.abdulrahman.longaddress@example.com");
      const [e, c] = [await email.boundingBox(), await card.boundingBox()];
      expect(e!.x + e!.width).toBeLessThanOrEqual(c!.x + c!.width);
      await expect(theme.getByText("Match device")).toBeVisible();
      // The other welcome questions are asked once, at sign-up, and not again here; the email-updates opt-in stays so it can be withdrawn.
      for (const label of ["School, college or university", "Level", "Add a subject"]) await expect(m.getByLabel(label)).toHaveCount(0);
      await expect(m.getByText("How did you hear about Studiesphere?")).toHaveCount(0);
      await expect(m.getByRole("checkbox", { name: "Email me now and then about new features" })).toHaveCount(1);
    });

    test("the account menu has a 44px Settings link", async ({ page }) => {
      await page.goto("/dev/settings");
      // From 1024px the sidebar is docked; narrower screens open it from the menu button.
      if ((page.viewportSize()?.width ?? 0) < 1024) await page.getByRole("button", { name: "Open menu" }).click();
      await page.getByRole("button", { name: "Settings" }).filter({ visible: true }).click();
      const link = page.getByRole("link", { name: "Settings" }).filter({ visible: true });
      await expect(link).toHaveAttribute("href", "/app/settings");
      await expectTouchTargets([link]);
    });

    test("account and security: 44px targets, the delete dialog fits and warns about hosted rooms", async ({ page }) => {
      await page.goto("/dev/settings");
      const m = main(page);
      const account = m.locator("section").filter({ has: page.getByRole("heading", { level: 2, name: "Account and security" }) });
      await expectTouchTargets([
        account.getByRole("button", { name: "Change email" }),
        account.getByRole("button", { name: "Change password" }),
        account.getByRole("button", { name: "Sign out everywhere" }),
        account.getByRole("link", { name: "Download my data" }),
        account.getByRole("button", { name: "Delete my account" }),
      ]);
      await expect(account.getByRole("link", { name: "Download my data" })).toHaveAttribute("download", "");
      expect(await overflowX(page)).toBeLessThanOrEqual(0);

      await account.getByRole("button", { name: "Delete my account" }).click();
      const dialog = page.getByRole("dialog", { name: "Delete your account" });
      await expect(dialog.getByText("You host 2 quiz rooms. They will be deleted for everyone who joined them.")).toBeVisible();
      await expectTouchTargets([
        dialog.locator(".astryx-text-input").filter({ has: page.getByLabel(/^Type .* to confirm$/) }),
        dialog.getByRole("button", { name: "Show password" }),
        dialog.getByRole("button", { name: "Cancel" }),
        dialog.getByRole("button", { name: "Delete my account" }),
      ]);
      const box = await dialog.boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      expect(await overflowX(page)).toBeLessThanOrEqual(0);
    });
  });
}

test("choosing Dark sets the ss-theme cookie and the page is dark after a reload", async ({ page, context }) => {
  await context.clearCookies();
  await page.goto("/dev/settings");
  const theme = main(page).getByRole("radiogroup", { name: "Theme" });
  await expect(theme.getByRole("radio", { name: "Light" })).toBeChecked();
  await theme.getByRole("radio", { name: "Dark" }).click();
  await expect(page.getByText("Appearance saved").first()).toBeVisible();
  await expect.poll(async () => (await context.cookies()).find((c) => c.name === "ss-theme")?.value).toBe("dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(brightness(await page.evaluate(() => getComputedStyle(document.body).backgroundColor))).toBeLessThan(80);
  await expect(main(page).getByRole("radiogroup", { name: "Theme" }).getByRole("radio", { name: "Dark" })).toBeChecked();
});

test("?admin=1 shows the Admin link; without it there is none", async ({ page }) => {
  await page.goto("/dev/settings");
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Admin" })).toHaveCount(0);
  await page.goto("/dev/settings?admin=1");
  await expect(page.getByRole("heading", { level: 2, name: "Admin" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open admin" })).toHaveAttribute("href", "/app/settings/admin");
});

test("the plan section shows usage, the two plans, and redeems a code", async ({ page }) => {
  await page.goto("/dev/settings");
  const m = main(page);
  await expect(m.getByText("You're on the Free plan")).toBeVisible();
  const usage = m.getByRole("list", { name: "What you're using" });
  await expect(usage.getByRole("listitem")).toHaveText(["4 of 5 pages", "3 of 3 flashcard decks", "1 of 3 quiz decks", "1.2 GB of 2 GB storage"]);
  const plans = m.getByRole("list", { name: "Plans" });
  const pro = plans.getByRole("article", { name: "Pro" });
  await expect(pro.getByText("RM19.90")).toBeVisible();
  await expect(pro.locator("s")).toHaveText("RM29");
  await expect(pro.getByText("Buying Pro is coming soon. Redeem a promo code below.")).toBeVisible();
  await expect(pro.getByRole("button")).toHaveCount(0);
  await expect(plans.getByRole("article", { name: "Free" }).getByText("Your current plan")).toBeVisible();
  await expect(m.getByText("Buying Pro in the app is coming soon. For now, Pro comes with a promo code.")).toBeVisible();
  await expectTouchTargets([m.locator(".astryx-text-input").filter({ has: page.getByLabel("Promo code") }), m.getByRole("button", { name: "Redeem" })]);

  await m.getByLabel("Promo code").fill("nope-nope-nope");
  await m.getByRole("button", { name: "Redeem" }).click();
  await expect(m.getByText("That code doesn't exist. Check it and try again.")).toBeVisible();
  await m.getByLabel("Promo code").fill("test-test-test");
  await m.getByRole("button", { name: "Redeem" }).click();
  await expect(m.getByText("Code redeemed. You're on Pro until 12 March 2027.")).toBeVisible();

  await page.goto("/dev/settings?plan=pro");
  await expect(main(page).getByText("You're on Pro", { exact: true })).toBeVisible();
  await expect(main(page).getByText("until 12 March 2027", { exact: false }).first()).toBeVisible();
  await expect(main(page).getByRole("list", { name: "What you're using" }).getByRole("listitem").first()).toHaveText("42 pages");
  await expect(main(page).getByRole("article", { name: "Pro" }).getByText("Active until 12 March 2027")).toBeVisible();
});

test("on a phone the plan section puts Pro first and fits 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/dev/settings?plan=pro");
  const plans = main(page).getByRole("list", { name: "Plans" });
  const pro = await plans.getByRole("article", { name: "Pro" }).boundingBox();
  const free = await plans.getByRole("article", { name: "Free" }).boundingBox();
  expect(pro!.y).toBeLessThan(free!.y);
  expect(await overflowX(page)).toBeLessThanOrEqual(0);
});

test.describe("section links", () => {
  test("on a wide screen they sit left of the settings and mark the section you are on", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/dev/settings?admin=1");
    const nav = page.getByRole("navigation", { name: "Settings sections" });
    await expect(nav).toBeVisible();
    const links = nav.getByRole("link");
    await expect(links).toHaveText(["Profile", "Account and security", "Appearance", "Shortcuts", "Plan", "Help and legal", "Admin"]);
    await expectTouchTargets(await links.all());
    // The links are left of the settings column.
    const navBox = (await nav.boundingBox())!;
    const profile = (await page.getByRole("heading", { level: 2, name: "Profile" }).boundingBox())!;
    expect(navBox.x + navBox.width).toBeLessThanOrEqual(profile.x);
    await expect(links.first()).toHaveAttribute("aria-current", "location");

    // A section with enough below it to reach the top of the screen.
    await nav.getByRole("link", { name: "Account and security" }).click();
    await expect(nav.getByRole("link", { name: "Account and security" })).toHaveAttribute("aria-current", "location");
    await expect(links.first()).not.toHaveAttribute("aria-current", "location");
    await expect.poll(async () => (await page.getByRole("heading", { level: 2, name: "Account and security" }).boundingBox())!.y).toBeLessThan(200);
    // The links stay in view while the page scrolls.
    await expect(nav).toBeInViewport();
    expect(await overflowX(page)).toBeLessThanOrEqual(0);
  });

  test("on a phone they are hidden and the settings fill the width", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto("/dev/settings?admin=1");
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Settings sections" })).toBeHidden();
  });
});

test("?buy=1 puts a Pro buy button on the Pro card; ?pro= shows how a payment went", async ({ page }) => {
  await page.goto("/dev/settings?buy=1");
  await page.waitForLoadState("networkidle"); // a click before hydration does nothing
  const m = main(page);
  const pro = m.getByRole("list", { name: "Plans" }).getByRole("article", { name: "Pro" });
  const buy = pro.getByRole("button", { name: "Get Pro for RM19.90" });
  await expect(buy).toBeVisible();
  await expect(pro.getByText("Buying Pro is coming soon. Redeem a promo code below.")).toHaveCount(0);
  await expectTouchTargets([buy]);
  await buy.click();
  await expect(pro.getByText("Couldn't open checkout. Try again in a moment.")).toBeVisible();

  await page.goto("/dev/settings?pro=failed");
  await expect(main(page).getByText("The payment didn't go through. You can try again.")).toBeVisible();
});
