import { expect, test, type Locator, type Page } from "@playwright/test";

/*
 * Motion opts back in here: playwright.config.ts runs every other spec with reduced motion, so they never wait on an
 * animation.
 */
test.use({ reducedMotion: "no-preference" });

const wrapperOf = (page: Page, heading: string) =>
  page.locator("[data-page-arrival]").filter({ has: page.getByRole("heading", { level: 1, name: heading }) });

/** The wrapper's arrival: its animation name, its keyframes' properties, and its resting style once it has finished. */
async function arrival(wrapper: Locator) {
  return wrapper.evaluate(async (el) => {
    const animations = el.getAnimations();
    const props = animations.flatMap((a) => (a.effect as KeyframeEffect).getKeyframes().flatMap((k) => Object.keys(k)));
    const duration = animations.map((a) => Number((a.effect as KeyframeEffect).getComputedTiming().duration));
    await Promise.all(animations.map((a) => a.finished));
    const cs = getComputedStyle(el);
    return { name: cs.animationName, props, duration, opacity: cs.opacity, transform: cs.transform };
  });
}

test.describe("page arrival", () => {
  test("a legal page fades and rises in after client navigation, then rests exactly static", async ({ page }) => {
    await page.goto("/terms");
    const terms = wrapperOf(page, "Terms of use");
    await expect(terms).toHaveCount(1);
    await terms.evaluate((el) => el.setAttribute("data-old", ""));
    await page.getByRole("navigation", { name: "Legal pages" }).getByRole("link", { name: "Privacy" }).click();
    const privacy = wrapperOf(page, "Privacy policy");
    await expect(privacy).toBeVisible();
    await expect(page.locator("[data-old]")).toHaveCount(0); // a fresh wrapper, the old page gone (no stacking)
    await expect(page.locator("[data-page-arrival]")).toHaveCount(1);
    const a = await arrival(privacy);
    expect(a.name).toMatch(/riseIn/);
    expect(a.opacity).toBe("1");
    expect(a.transform).toBe("none");
  });

  test("auth pages arrive the same way (sign in -> create account)", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("link", { name: "Create a free account" }).click();
    const wrapper = wrapperOf(page, "Create your account");
    await expect(wrapper).toBeVisible();
    const a = await arrival(wrapper);
    expect(a.name).toMatch(/riseIn/);
    expect(a.opacity).toBe("1");
    expect(a.transform).toBe("none");
  });

  test("rapid navigation (terms -> privacy -> terms) leaves exactly one page, fully shown and static", async ({ page }) => {
    await page.goto("/terms");
    await page.waitForLoadState("networkidle");
    const legal = page.getByRole("navigation", { name: "Legal pages" });
    await legal.getByRole("link", { name: "Privacy" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Privacy policy" })).toBeVisible();
    await legal.getByRole("link", { name: "Terms" }).click(); // well inside the 300ms arrival
    const terms = wrapperOf(page, "Terms of use");
    await expect(terms).toBeVisible();
    await expect(page.locator("[data-page-arrival]")).toHaveCount(1);
    const a = await arrival(terms);
    expect(a.opacity).toBe("1");
    expect(a.transform).toBe("none");
    await expect(page.locator("[data-page-arrival]")).toHaveCount(1);
  });

  test("the wrapper adds no box of its own: the page fills the viewport as before", async ({ page }) => {
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/login");
      const wrapper = page.locator("[data-page-arrival]");
      await arrival(wrapper);
      const [w, main] = await Promise.all([wrapper.boundingBox(), page.getByRole("main").boundingBox()]);
      expect(w).toEqual(main);
      expect(main!.width).toBe(width);
    }
  });

  test.describe("with reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("nothing moves and the page shows at once", async ({ page }) => {
      await page.goto("/terms");
      await page.getByRole("navigation", { name: "Legal pages" }).getByRole("link", { name: "Privacy" }).click();
      const wrapper = wrapperOf(page, "Privacy policy");
      await expect(wrapper).toBeVisible();
      const a = await arrival(wrapper);
      expect(a.name).toMatch(/fadeIn/);
      expect(a.props).not.toContain("transform");
      for (const d of a.duration) expect(d).toBeLessThan(1);
      expect(a.opacity).toBe("1");
      expect(a.transform).toBe("none");
    });
  });
});

test.describe("press", () => {
  const scaleOf = (l: Locator) => l.evaluate((el) => getComputedStyle(el).scale);

  test("a card scales to 0.98 while pressed and returns on release", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/dev/dashboard");
    const card = page.locator("[data-press]").first();
    await expect(card).toBeVisible();
    // Stop the click from navigating away: this test is about the press, not the link.
    await page.evaluate(() => document.addEventListener("click", (e) => e.preventDefault(), true));
    const box = (await card.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    // The press eases: our transition list wins over ClickableCard's own (border-color only).
    const timing = await card.evaluate((el) => {
      const c = getComputedStyle(el);
      return { property: c.transitionProperty, duration: c.transitionDuration };
    });
    expect(timing.property.split(", ")).toEqual(expect.arrayContaining(["border-color", "scale"]));
    expect(parseFloat(timing.duration)).toBeGreaterThan(0);
    await page.mouse.down();
    await expect.poll(() => scaleOf(card)).toBe("0.98");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height + 200);
    await page.mouse.up();
    // Straight after release a CSS transition on `scale` is running (no snap back).
    const easing = await card.evaluate((el) =>
      el.getAnimations().some((a) => a instanceof CSSTransition && a.transitionProperty === "scale"),
    );
    expect(easing).toBe(true);
    await expect.poll(() => scaleOf(card)).toBe("none");
  });

  test.describe("on a touch screen", () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
    test("a touch press that is cancelled (the finger starts a scroll) does not leave the card scaled down", async ({ page }) => {
      await page.goto("/dev/dashboard");
      await page.waitForLoadState("networkidle"); // hydrated: Astryx's press controller installs on mount
      const card = page.locator("[data-press]").first();
      await expect(card).toBeVisible();
      const box = (await card.boundingBox())!;
      const cdp = await page.context().newCDPSession(page);
      const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
      await expect.poll(() => scaleOf(card)).toBe("0.98");
      await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
      await expect.poll(() => scaleOf(card)).toBe("none");
    });
  });

  test("nothing presses inside the canvas", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/dev/canvas");
    const root = page.locator("[data-canvas-root]").first();
    await expect(root).toBeVisible();
    // The same pressable, once inside the drawing view and once outside it: only the outside one scales.
    await root.evaluate((el) => {
      for (const [id, parent] of [["inside", el], ["outside", document.body]] as const) {
        const b = document.createElement("button");
        b.setAttribute("data-press", "");
        b.id = id;
        b.textContent = id;
        b.style.position = "relative";
        parent.prepend(b);
      }
    });
    for (const [id, expected] of [["inside", "none"], ["outside", "0.98"]] as const) {
      const probe = page.locator(`#${id}`);
      const box = (await probe.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(250);
      expect(await scaleOf(probe), id).toBe(expected);
      await page.mouse.up();
    }
  });

  test.describe("with reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("a pressed card does not scale", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto("/dev/dashboard");
      const card = page.locator("[data-press]").first();
      await page.evaluate(() => document.addEventListener("click", (e) => e.preventDefault(), true));
      const box = (await card.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(100);
      expect(await scaleOf(card)).toBe("none");
      await page.mouse.move(box.x + box.width / 2, box.y + box.height + 200);
      await page.mouse.up();
    });
  });

  test("Astryx buttons keep their own press (not doubled by ours)", async ({ page }) => {
    await page.goto("/login");
    const button = page.getByRole("button", { name: "Sign in", exact: true });
    const box = (await button.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await expect.poll(() => button.evaluate((el) => getComputedStyle(el).transform)).toMatch(/^matrix\(0\.98, 0, 0, 0\.98/);
    expect(await scaleOf(button)).toBe("none");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height + 200);
    await page.mouse.up();
    await expect.poll(() => button.evaluate((el) => getComputedStyle(el).transform)).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
  });
});
