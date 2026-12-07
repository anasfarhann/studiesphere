import { expect, test, type Page } from "@playwright/test";

const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
// Wednesday 10:40: inside the hour axis, on the day with the overlapping classes.
const url = "/dev/timetable?at=2026-12-09T10:40";

for (const w of [320, 390, 834, 1280]) {
  test(`timetable fits ${w}px with no horizontal overflow`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1, name: "Timetable" })).toBeVisible();
    expect(await noOverflow(page)).toBe(true);
    await page.goto("/dev/timetable?empty=1");
    await expect(page.getByRole("heading", { name: "Your week is empty" })).toBeVisible();
    expect(await noOverflow(page)).toBe(true);
  });
}

test("laptop: the week grid shows Monday to Friday with the now line in today's column", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 820 });
  await page.goto(url);
  const grid = page.getByTestId("week-grid");
  await expect(grid).toBeVisible();
  await expect(page.getByTestId("day-list")).toBeHidden();
  await expect(grid.getByRole("list", { name: "Friday" })).toBeVisible();
  await expect(grid.getByRole("list", { name: "Saturday" })).toHaveCount(0);
  await expect(grid.locator("[data-now-line]")).toHaveCount(1);
  // The overlapping Wednesday classes sit side by side.
  const bio = await grid.getByRole("button", { name: /Edit Biology lab/ }).boundingBox();
  const chem = await grid.getByRole("button", { name: /Edit Chemistry, 10:00/ }).boundingBox();
  expect(chem!.x).toBeGreaterThanOrEqual(bio!.x + bio!.width - 1);
});

test("phone: the day picker preselects today and lists its classes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url);
  const day = page.getByTestId("day-list");
  await expect(day).toBeVisible();
  await expect(page.getByTestId("week-grid")).toBeHidden();
  await expect(day.getByRole("button", { name: "Wednesday, Today" })).toHaveAttribute("aria-pressed", "true");
  await expect(day.getByRole("list", { name: "Wednesday" }).getByRole("button")).toHaveCount(3);
  await day.getByRole("button", { name: "Tuesday" }).click();
  await expect(day.getByRole("list", { name: "Tuesday" }).getByRole("button", { name: /Edit History/ })).toBeVisible();
  for (const b of await day.getByRole("group", { name: "Day" }).getByRole("button").all()) {
    expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});

for (const w of [390, 1280]) {
  test(`Add class opens a dialog with labelled fields at ${w}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 844 });
    await page.goto(url);
    await page.getByRole("button", { name: "Add class" }).click();
    const dlg = page.getByRole("dialog", { name: "Add class" });
    await expect(dlg).toBeVisible();
    for (const label of ["Title", "Day", "Starts", "Ends", "Location", "Folder"]) await expect(dlg.getByLabel(label, { exact: true })).toBeVisible();
    await expect(dlg.getByRole("group", { name: "Colour" }).getByRole("radio")).toHaveCount(6);
    const box = await dlg.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(w);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(844);
    await page.keyboard.press("Escape");
    await expect(dlg).toHaveCount(0);
  });
}

test("clicking a class opens it for editing with Delete and Open notes", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 820 });
  await page.goto(url);
  await page.getByTestId("week-grid").getByRole("button", { name: /Edit History/ }).click();
  const dlg = page.getByRole("dialog", { name: "Edit class" });
  await expect(dlg.getByLabel("Title")).toHaveValue("History");
  await expect(dlg.getByRole("button", { name: "Delete" })).toBeVisible();
  await expect(dlg.getByRole("link", { name: "Open notes" })).toHaveAttribute("href", "/app/s/s3");
});
