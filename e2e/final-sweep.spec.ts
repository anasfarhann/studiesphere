import { expect, test, type Page } from "@playwright/test";

const ROUTES = ["/", "/login", "/signup", "/dev/dashboard", "/dev/folder", "/dev/timetable", "/dev/flashcards", "/dev/quiz", "/dev/canvas", "/dev/settings", "/dev/settings?admin=1", "/dev/admin", "/dev/welcome", "/dev/welcome?details=1", "/terms", "/privacy"];
const WIDTHS = [320, 390, 768, 1280];

/** Elements whose right edge sticks out of the viewport and are not inside a deliberate scroller or clip. */
async function overflowing(page: Page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const clipped = (el: Element) => {
      for (let p = el.parentElement; p; p = p.parentElement) {
        const o = getComputedStyle(p).overflowX;
        if (p !== document.documentElement && p !== document.body && o !== "visible") return true;
      }
      return false;
    };
    const bad: string[] = [];
    for (const el of document.body.querySelectorAll("*")) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (getComputedStyle(el).position === "fixed" ? r.right > vw + 1 : r.right > vw + 1 && !clipped(el)) {
        bad.push(`${el.tagName.toLowerCase()}.${String((el as HTMLElement).className).slice(0, 40)} right=${Math.round(r.right)}`);
      }
    }
    return { scroll: document.documentElement.scrollWidth - vw, bad: bad.slice(0, 5) };
  });
}

for (const width of WIDTHS) {
  test.describe(`no horizontal overflow at ${width}px`, () => {
    test.use({ viewport: { width, height: 800 } });
    for (const route of ROUTES) {
      for (const theme of ["light", "dark"] as const) {
        test(`${route} (${theme})`, async ({ page, context, baseURL }) => {
          if (theme === "dark") await context.addCookies([{ name: "ss-theme", value: "dark", url: baseURL ?? "http://localhost:3100" }]);
          await page.goto(route);
          await page.waitForLoadState("networkidle");
          const r = await overflowing(page);
          expect(r.scroll, `document scrolls sideways: ${r.bad.join("; ")}`).toBeLessThanOrEqual(0);
          expect(r.bad, "elements past the right edge").toEqual([]);
        });
      }
    }
  });
}

for (const width of [320, 390]) {
  test.describe(`buttons are at least 44px at ${width}px`, () => {
    test.use({ viewport: { width, height: 800 }, hasTouch: true });
    for (const route of ["/login", "/signup", "/dev/dashboard", "/dev/folder", "/dev/timetable", "/dev/flashcards", "/dev/quiz", "/dev/settings", "/dev/settings?admin=1", "/dev/admin", "/dev/welcome", "/dev/welcome?details=1", "/terms", "/privacy"]) {
      for (const theme of ["light", "dark"] as const) {
      test(`${route} (${theme})`, async ({ page, context, baseURL }) => {
        if (theme === "dark") await context.addCookies([{ name: "ss-theme", value: "dark", url: baseURL ?? "http://localhost:3100" }]);
        await page.goto(route);
        await page.waitForLoadState("networkidle");
        const small = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>("button, [role=button], a[href], input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select")]
            .filter((el) => {
              const r = el.getBoundingClientRect();
              if (r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === "hidden" || (el as HTMLButtonElement).disabled) return false;
              // Inline text links inside a paragraph (display inline or inline-flex, as Astryx Link renders) are exempt (WCAG 2.5.8 inline exception); ButtonLink, card links and nav links are
              // block or flex boxes and are measured. The week grid's notes link is size="sm" but that grid only renders from 48em up.
              if (el.matches("a") && el.closest("p") && /^inline/.test(getComputedStyle(el).display)) return false;
              // The dashboard calendar is read-only: its one enabled day (today) is a label, not an action, and seven 44px columns do not fit 320px.
              if (el.matches(".astryx-calendar-day")) return false;
              // A field's tap target is its Astryx wrapper (text input, selector or date input), not the inner input or the date input's small calendar button. A ClickableCard link is a
              // visually hidden stretched link and a ListItem link sits inside a padded pressable row: the card or row is the target.
              const box = (el.closest(".astryx-text-input, .astryx-selector, .astryx-date-input") ?? (el.matches("a") ? el.closest(".astryx-card, .astryx-item") : null) ?? el).getBoundingClientRect();
              return box.width < 44 || box.height < 44;
            })
            .map((el) => `${el.tagName.toLowerCase()}[${el.getAttribute("aria-label") ?? el.textContent?.trim().slice(0, 20)}] ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`),
        );
        expect(small).toEqual([]);
      });
      }
    }
  });
}
