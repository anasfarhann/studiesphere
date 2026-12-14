import { expect, test, type Page } from "@playwright/test";

/*
 * Loading placeholders. The real routes need a sign-in, so /dev/loading?page=... renders each route's own loading.tsx
 * inside the shell frame, and each is laid against the matching dev fixture of the real page.
 */
const PAGES = [
  { page: "home", label: "Loading home", real: "/dev/home", header: "h1" },
  { page: "notes", label: "Loading your notes", real: "/dev/dashboard", header: "h1" },
  {
    page: "folder",
    label: "Loading folder",
    real: "/dev/folder",
    header: "a.astryx-button",
  },
  {
    page: "timetable",
    label: "Loading timetable",
    // Pinned to a Wednesday: on a day with no classes the phone day list has no card to measure.
    real: "/dev/timetable?at=2026-12-09T10:40",
    header: "h1",
  },
  {
    page: "flashcards",
    label: "Loading flashcards",
    real: "/dev/flashcards",
    header: "h1",
  },
  {
    page: "settings",
    label: "Loading settings",
    real: "/dev/settings",
    header: "h1",
  },
] as const;

async function theme(page: Page, value: "light" | "dark") {
  await page
    .context()
    .addCookies([{ name: "ss-theme", value, url: "http://localhost:3100" }]);
}

for (const width of [320, 1280]) {
  for (const scheme of ["light", "dark"] as const) {
    test.describe(`skeletons at ${width}px, ${scheme}`, () => {
      test.beforeEach(async ({ page }) => {
        await theme(page, scheme);
        await page.setViewportSize({ width, height: 800 });
      });

      for (const { page: name, label } of PAGES) {
        test(`${name}: busy region, no overflow, nothing interactive, soft but visible blocks`, async ({
          page,
        }) => {
          await page.goto(`/dev/loading?page=${name}`);
          const region = page.getByRole("main", { name: label });
          await expect(region).toHaveAttribute("aria-busy", "true");
          await expect(page.locator("html")).toHaveAttribute(
            "data-theme",
            scheme,
          );
          const overflow = await page.evaluate(
            () =>
              document.documentElement.scrollWidth -
              document.documentElement.clientWidth,
          );
          expect(overflow).toBeLessThanOrEqual(0);
          // The skeleton region holds no control, so the 44px rule has nothing to apply to; it must also be unreachable.
          await expect(
            region.locator("a, button, input, select, textarea, [tabindex]"),
          ).toHaveCount(0);
          expect(
            await region.locator(".astryx-skeleton").count(),
          ).toBeGreaterThan(3);
          // Every block sits inside the viewport width (no block pushes the page wider).
          const wide = await region
            .locator(".astryx-skeleton")
            .evaluateAll(
              (els, vw) =>
                els.filter((e) => e.getBoundingClientRect().right > vw + 1)
                  .length,
              width,
            );
          expect(wide).toBe(0);
          // Soft but visible: the block's colour against what it sits on is 1.15..3:1.
          const ratio = await region
            .locator(".astryx-skeleton")
            .first()
            .evaluate((el) => {
              const lum = (c: number[]) => {
                const [r, g, b] = c.map((v) =>
                  (v /= 255) <= 0.03928
                    ? v / 12.92
                    : ((v + 0.055) / 1.055) ** 2.4,
                );
                return 0.2126 * r + 0.7152 * g + 0.0722 * b;
              };
              const rgba = (s: string) =>
                (s.match(/[\d.]+/g) ?? []).map(Number);
              const cs = getComputedStyle(el);
              const fg = rgba(cs.backgroundColor);
              const opacity = Number(cs.opacity);
              let back = [0, 0, 0];
              for (
                let n: Element | null = el.parentElement;
                n;
                n = n.parentElement
              ) {
                const c = rgba(getComputedStyle(n).backgroundColor);
                if (c.length >= 3 && (c[3] ?? 1) > 0) {
                  back = c;
                  break;
                }
              }
              const mixed = [0, 1, 2].map(
                (i) => fg[i] * opacity + back[i] * (1 - opacity),
              );
              const [hi, lo] = [lum(mixed), lum(back)].sort((a, b) => b - a);
              return (hi + 0.05) / (lo + 0.05);
            });
          expect(ratio).toBeGreaterThan(1.15);
          expect(ratio).toBeLessThan(3);
        });
      }
    });
  }
}

test.describe("a slow route shows its skeleton laid out like the real page", () => {
  for (const width of [390, 1280]) {
    for (const { page: name, label, real, header } of PAGES) {
      test(`${name} at ${width}px: header and first card are within a few px of the real page`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 900 });
        const box = async (
          url: string,
          headerSel: string,
          skeleton: boolean,
        ) => {
          await page.goto(url);
          const main = skeleton
            ? page.getByRole("main", { name: label })
            : page.locator("main").first();
          await expect(main).toBeVisible();
          // Recent page cards fill in their "edited" line once the page hydrates.
          if (!skeleton && (name === "home" || name === "notes"))
            await expect(main.getByText(/edited/).first()).toBeVisible();
          const head = skeleton
            ? main.locator(".astryx-skeleton").first()
            : main.locator(headerSel).first();
          // The first card whose box is laid out (the phone day list hides the week grid's card).
          const card = main
            .locator(".astryx-card")
            .filter({ visible: true })
            .first();
          const [h, c] = await Promise.all([
            head.boundingBox(),
            card.boundingBox(),
          ]);
          return { h: h!, c: c! };
        };
        const skel = await box(`/dev/loading?page=${name}`, header, true);
        const real_ = await box(real, header, false);
        const near = (a: number, b: number) =>
          expect(Math.abs(a - b)).toBeLessThanOrEqual(6);
        near(skel.h.x, real_.h.x);
        near(skel.h.y, real_.h.y);
        near(skel.c.x, real_.c.x);
        near(skel.c.y, real_.c.y);
        near(skel.c.width, real_.c.width);
        // Only the dashboard/folder/flashcards/timetable cards are comparable in height: a settings card grows with its form,
        // and Home's week card with the week's classes.
        if (
          name !== "settings" &&
          name !== "home" &&
          name !== "flashcards" &&
          name !== "timetable"
        )
          near(skel.c.height, real_.c.height);
      });
    }
  }

  test("a slow client navigation shows the skeleton, then the page fades in (opacity only, fast duration)", async ({
    page,
  }) => {
    await page.goto("/dev/folder");
    await expect(
      page.getByRole("heading", { level: 1, name: "Biology" }),
    ).toBeVisible();
    await page.waitForLoadState("networkidle"); // hydrated, so the push is a client navigation
    // Opt in to motion for this check only, and record the page's own animation as it starts.
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.evaluate(() => {
      const w = window as unknown as {
        __fade?: unknown;
        next: { router: { push(href: string): void } };
      };
      document.addEventListener(
        "animationstart",
        (e) => {
          const el = e.target as HTMLElement;
          if (el.dataset.testid !== "slow-page") return;
          const a = el.getAnimations()[0];
          const effect = a.effect as KeyframeEffect;
          w.__fade = {
            marked: el
              .closest("[data-page-arrival]")
              ?.hasAttribute("data-after-skeleton"),
            name: e.animationName,
            props: [
              ...new Set(effect.getKeyframes().flatMap((k) => Object.keys(k))),
            ].filter(
              (p) =>
                !["offset", "easing", "composite", "computedOffset"].includes(
                  p,
                ),
            ),
            duration: Number(effect.getComputedTiming().duration),
          };
        },
        true,
      );
      w.next.router.push("/dev/slow");
    });
    await expect(
      page.getByRole("main", { name: "Loading settings" }),
    ).toHaveAttribute("aria-busy", "true");
    await expect(page.getByTestId("slow-page")).toBeVisible();
    await expect(page.locator("[aria-busy]")).toHaveCount(0);
    const fade = (await page.evaluate(
      () => (window as unknown as { __fade: unknown }).__fade,
    )) as { marked: boolean; name: string; props: string[]; duration: number };
    expect(fade.marked).toBe(true);
    expect(fade.name).toMatch(/fadeIn/);
    expect(fade.props).toEqual(["opacity"]);
    expect(fade.duration).toBeLessThanOrEqual(200);
    await page
      .getByTestId("slow-page")
      .evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    expect(
      await page
        .getByTestId("slow-page")
        .evaluate((el) => getComputedStyle(el).opacity),
    ).toBe("1");
  });
});
