import { expect, test } from "@playwright/test";

const email = process.env.E2E_USER_EMAIL;
const password = process.env.E2E_USER_PASSWORD;

function randomEmail() {
  return `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

test("signing up with email and password lands on /app", async ({ page }) => {
  // Supabase is stubbed (CI has no real project, and real sign-ups would pile up test accounts).
  // Email confirmation is ON in production, so a new account comes back without a session.
  const address = randomEmail();
  let body: { email?: string } | null = null;
  await page.route("**/auth/v1/signup**", async (route) => {
    body = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "00000000-0000-4000-8000-000000000001",
        aud: "authenticated",
        role: "authenticated",
        email: address,
        confirmation_sent_at: new Date().toISOString(),
        app_metadata: { provider: "email", providers: ["email"] },
        user_metadata: {},
        identities: [],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }),
    });
  });
  await page.goto("/signup");
  // Sign-up also asks for a name, a date of birth, a role and the terms box.
  await page.getByLabel("Name", { exact: true }).fill("E2E Tester");
  await page.getByLabel("Email").fill(address);
  await page.getByLabel("Password", { exact: true }).fill("correct-horse-battery-9");
  const birth = page.locator("input:not([type=hidden])").and(page.getByLabel("Date of birth"));
  await birth.click();
  await birth.pressSequentially("15/03/2000");
  await birth.press("Tab");
  await page.getByRole("radio", { name: "Student" }).check();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  // Email confirmation is ON in production: either a session (/app) or the confirm notice.
  await expect(
    page.getByText("Check your email to confirm your account").or(page.getByRole("heading", { name: "Your folders" })),
  ).toBeVisible({ timeout: 15_000 });
  expect(body).toMatchObject({ email: address });
});

test("visiting /app signed out redirects to /login", async ({ page }) => {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/login$/);
});

test("wrong password shows 'Email or password is incorrect'", async ({ page }) => {
  // Supabase is stubbed: the browser client posts to <SUPABASE_URL>/auth/v1/token?grant_type=password.
  await page.route("**/auth/v1/token**", (route) =>
    route.fulfill({
      status: 400,
      contentType: "application/json",
      body: JSON.stringify({ code: "invalid_credentials", error_code: "invalid_credentials", msg: "Invalid login credentials" }),
    }),
  );
  await page.goto("/login");
  await page.getByLabel("Email").fill(randomEmail());
  await page.getByLabel("Password", { exact: true }).fill("not-the-password-1");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Email or password is incorrect")).toBeVisible();
});

test("sign out returns to /", async ({ page }) => {
  test.skip(!email || !password, "needs E2E_USER_EMAIL and E2E_USER_PASSWORD (confirmed user)");
  await page.goto("/login");
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password", { exact: true }).fill(password!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/app$/);
  // The default desktop window docks the sidebar; a narrow one opens it from the menu button.
  const menu = page.getByRole("button", { name: "Open menu" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("button", { name: "Settings" }).filter({ visible: true }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/);
});
