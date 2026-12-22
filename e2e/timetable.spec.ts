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
  // This week's Saturday exam (a one-off) brings in Saturday; no Sunday class, so no Sunday.
  await expect(grid.getByRole("list", { name: "Saturday 12 December" })).toBeVisible();
  await expect(grid.getByRole("list", { name: /Sunday/ })).toHaveCount(0);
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
  await expect(day.getByRole("button", { name: "Wednesday 9 December, Today" })).toHaveAttribute("aria-pressed", "true");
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
    for (const label of ["Title", "Starts", "Ends", "Location"]) await expect(dlg.getByLabel(label, { exact: true })).toBeVisible();
    // Astryx Selector: the trigger is the labelled combobox (its list carries the same label).
    await expect(dlg.getByRole("combobox", { name: "Notes folder", exact: true })).toBeVisible();
    // Seven day chips in one row, each a finger tall; the add button is in view without scrolling.
    const chips = dlg.getByRole("group", { name: "Days" }).locator("label");
    await expect(chips).toHaveCount(7);
    const tops = await chips.evaluateAll((els) => els.map((el) => [Math.round(el.getBoundingClientRect().y), el.getBoundingClientRect().height]));
    expect(new Set(tops.map(([y]) => y)).size).toBe(1);
    for (const [, height] of tops) expect(height).toBeGreaterThanOrEqual(44);
    await expect(dlg.getByRole("button", { name: "Add class", exact: true })).toBeInViewport({ ratio: 1 });
    await expect(dlg.getByRole("radiogroup", { name: "Colour" }).getByRole("radio")).toHaveCount(6);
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

test("phone: Add class is a 44px target and the dialog keeps unsaved text when the backdrop is tapped", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url);
  const add = page.getByRole("button", { name: "Add class" });
  const box = await add.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  expect(box!.width).toBeGreaterThanOrEqual(44);
  await add.click();
  const dlg = page.getByRole("dialog", { name: "Add class" });
  await page.waitForTimeout(500); // the dialog scales in; measure it at rest
  // Each colour option (a direct child of the radio group) is a 44px target.
  for (const o of await dlg.getByRole("radiogroup", { name: "Colour" }).locator(":scope > *").all()) {
    expect((await o.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await dlg.getByLabel("Title").fill("Drama");
  // A form dialog does not close from a backdrop tap (purpose="form"), so typed text is not lost.
  await page.mouse.click(2, 2);
  await expect(dlg).toBeVisible();
  await expect(dlg.getByLabel("Title")).toHaveValue("Drama");
});

test("the now line is the Astryx error red", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 820 });
  await page.goto(url);
  const line = page.getByTestId("week-grid").locator("[data-now-line]");
  await expect(line).toHaveCount(1);
  const [lineColour, errorColour] = await line.evaluate((el) => {
    // The probe sits inside the page's themed tree, where --color-error resolves as it does for the line.
    const probe = document.createElement("span");
    probe.style.color = "var(--color-error)";
    el.append(probe);
    const error = getComputedStyle(probe).color;
    probe.remove();
    const painted = [el, ...el.querySelectorAll("*")].map((n) => getComputedStyle(n).backgroundColor);
    return [painted.find((c) => c === error) ?? painted.join("|"), error];
  });
  expect(lineColour).toBe(errorColour);
});

test("touch targets on the phone day list: rows and notes links are 44px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url);
  const list = page.getByTestId("day-list").getByRole("list", { name: "Wednesday" });
  for (const el of await list.getByRole("button").all()) expect((await el.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  for (const el of await list.getByRole("link").all()) {
    const b = (await el.boundingBox())!;
    expect(b.height).toBeGreaterThanOrEqual(44);
    expect(b.width).toBeGreaterThanOrEqual(44);
  }
});

test.describe("weeks", () => {
  const nav = (page: Page) => page.getByRole("navigation", { name: "Choose week" });

  test("laptop: next and previous change the dated headers; a one-off shows only in its week", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 820 });
    await page.goto(url);
    const grid = page.getByTestId("week-grid");
    await expect(page.getByTestId("week-range")).toHaveText("7 – 13 Dec 2026");
    await expect(grid).toContainText("Wed 9 Dec");
    await expect(nav(page).getByRole("button", { name: "Today" })).toHaveAttribute("aria-disabled", "true");
    const exam = grid.getByRole("button", { name: /Edit Maths exam, 09:00 to 11:00, one-off on Saturday 12 December/ });
    await expect(exam).toBeVisible();
    await expect(grid.locator("[data-now-line]")).toHaveCount(1);

    await nav(page).getByRole("link", { name: "Next week" }).click();
    await expect(page).toHaveURL(/week=2026-12-14/);
    await expect(page).toHaveURL(/at=2026-12-09T10%3A40/);
    await expect(page.getByTestId("week-range")).toHaveText("14 – 20 Dec 2026");
    await expect(grid).toContainText("Mon 14 Dec");
    await expect(grid.getByRole("button", { name: /Maths exam/ })).toHaveCount(0);
    await expect(grid.getByRole("list", { name: /Saturday/ })).toHaveCount(0);
    await expect(grid.getByRole("list", { name: "Tuesday 15 December" }).getByRole("button", { name: /Extra history.*one-off/ })).toBeVisible();
    await expect(grid.locator("[data-now-line]")).toHaveCount(0); // not the current week
    await expect(grid.getByText("Today", { exact: true })).toHaveCount(0);

    await nav(page).getByRole("link", { name: "Previous week" }).click();
    await expect(page.getByTestId("week-range")).toHaveText("7 – 13 Dec 2026");
    await nav(page).getByRole("link", { name: "Previous week" }).click();
    await expect(page.getByTestId("week-range")).toHaveText("30 Nov – 6 Dec 2026");
    await expect(grid.getByRole("button", { name: /one-off/ })).toHaveCount(0);
    await nav(page).getByRole("link", { name: "Today" }).click();
    await expect(page.getByTestId("week-range")).toHaveText("7 – 13 Dec 2026");
    await expect(page).not.toHaveURL(/week=/);
  });

  test("the week across the new year shows the right dates", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 820 });
    await page.goto(`${url}&week=2026-12-31`); // any day snaps to its Monday
    await expect(page.getByTestId("week-range")).toHaveText("28 Dec 2026 – 3 Jan 2027");
    const grid = page.getByTestId("week-grid");
    for (const h of ["Mon 28 Dec", "Thu 31 Dec", "Fri 1 Jan"]) await expect(grid).toContainText(h);
    await nav(page).getByRole("link", { name: "Next week" }).click();
    await expect(page.getByTestId("week-range")).toHaveText("4 – 10 Jan 2027");
  });

  for (const junk of ["banana", "2026-02-30", "99999-01-01", "3026-01-05", "%00", "2026-12-14&week=2027-01-01"]) {
    test(`?week=${junk} does not crash and shows this week (or the first value)`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 820 });
      const res = await page.goto(`${url}&week=${junk}`);
      expect(res!.status()).toBe(200);
      await expect(page.getByTestId("week-range")).toHaveText(junk.startsWith("2026-12-14") ? "14 – 20 Dec 2026" : "7 – 13 Dec 2026");
    });
  }

  for (const scheme of ["light", "dark"] as const) {
    test(`phone 320px ${scheme}: dated day chips, week navigation at 44px, one-off on its date, no overflow`, async ({ page, context, baseURL }) => {
      await context.addCookies([{ name: "ss-theme", value: scheme, url: baseURL ?? "http://localhost:3100" }]);
      await page.setViewportSize({ width: 320, height: 800 });
      await page.goto(url);
      await expect(page.locator("html")).toHaveAttribute("data-theme", scheme);
      const day = page.getByTestId("day-list");
      await expect(day.getByRole("button", { name: "Wednesday 9 December, Today" })).toHaveAttribute("aria-pressed", "true");
      await day.getByRole("button", { name: "Saturday 12 December" }).click();
      await expect(day.getByRole("heading", { name: "Saturday 12 December" })).toBeVisible();
      const list = day.getByRole("list", { name: "Saturday 12 December" });
      await expect(list.getByRole("button", { name: /Maths exam.*one-off/ })).toBeVisible();
      await expect(list.getByText("One-off")).toBeVisible();
      for (const b of await nav(page).locator("a, button").all()) {
        const box = (await b.boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.width).toBeGreaterThanOrEqual(44);
      }
      for (const b of await day.getByRole("group", { name: "Day" }).getByRole("button").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(await noOverflow(page)).toBe(true);
      await nav(page).getByRole("link", { name: "Next week" }).click();
      await expect(page.getByTestId("week-range")).toHaveText("14 – 20 Dec 2026");
      // The picked weekday is kept: next Saturday has no exam.
      await expect(day.getByRole("heading", { name: "Saturday 19 December" })).toBeVisible();
      await expect(day.getByText("No classes on Saturday 19 December")).toBeVisible();
      expect(await noOverflow(page)).toBe(true);
      await page.goto(`${url}&week=2026-12-28`);
      await expect(page.getByTestId("week-range")).toHaveText("28 Dec 2026 – 3 Jan 2027");
      expect(await noOverflow(page)).toBe(true);
    });
  }
});

test("the New menu's Add class link opens the dialog, and closing it clears the address", async ({ page }) => {
  await page.goto(`${url}&add=1`);
  const dlg = page.getByRole("dialog", { name: "Add class" });
  await expect(dlg).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dlg).toHaveCount(0);
  await expect(page).not.toHaveURL(/add=1/);
});
