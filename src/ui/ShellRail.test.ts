import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createElement, type ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/app/providers";

let pathname = "/app";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => createElement("a", { href, ...rest }, children),
}));
vi.mock("@/features/library/actions", () => ({ createQuickPageAction: async () => null, createFolderPageAction: async () => null }));

import { ShellRail, railSection } from "./ShellRail";

afterEach(cleanup);

describe("railSection", () => {
  it("maps each app route to its rail item", () => {
    expect(railSection("/app")).toBe("home");
    expect(railSection("/app/s/abc")).toBe("folders");
    expect(railSection("/app/n/abc")).toBe("folders");
    expect(railSection("/app/timetable")).toBe("timetable");
    expect(railSection("/app/flashcards/d1/study")).toBe("flashcards");
    expect(railSection("/app/quiz/r1")).toBe("quiz");
    expect(railSection("/app/settings")).toBe("settings");
    expect(railSection("/app/settings/admin")).toBe("settings");
  });
});

// createElement passes children as an argument, so the props object omits the (required) children.
const LightProviders = ({ children }: { children: React.ReactNode }) =>
  createElement(Providers, { mode: "light" } as ComponentProps<typeof Providers>, children);

function renderRail(path: string) {
  pathname = path;
  return render(createElement(ShellRail, { account: { email: "a@b.co", signOut: async () => {} } }), { wrapper: LightProviders });
}

describe("ShellRail on wide screens", () => {
  it("is an Astryx SideNav: a Main navigation landmark holding every destination", () => {
    const { container } = renderRail("/app/timetable");
    const side = container.querySelector(".astryx-side-nav") as HTMLElement;
    expect(side).toBeTruthy();
    const nav = side.closest("nav") ?? within(side).getByRole("navigation", { name: "Main" });
    expect(nav.getAttribute("aria-label")).toBe("Main");
    const w = within(side);
    expect(w.getByRole("link", { name: "Home" }).getAttribute("href")).toBe("/app");
    expect(w.getByRole("link", { name: "Timetable" }).getAttribute("href")).toBe("/app/timetable");
    expect(w.getByRole("link", { name: "Flashcards" }).getAttribute("href")).toBe("/app/flashcards");
    expect(w.getByRole("link", { name: "Quiz rooms" }).getAttribute("href")).toBe("/app/quiz");
    expect(w.getByRole("button", { name: "New page" })).toBeTruthy();
    expect(w.getByRole("button", { name: "Settings" })).toBeTruthy();
  });

  it("marks only the active route's item aria-current=page", () => {
    const { container } = renderRail("/app/flashcards/d1/study");
    const w = within(container.querySelector(".astryx-side-nav") as HTMLElement);
    expect(w.getByRole("link", { name: "Flashcards" }).getAttribute("aria-current")).toBe("page");
    expect(w.getByRole("link", { name: "Home" }).getAttribute("aria-current")).toBeNull();
    expect(w.getByRole("link", { name: "Quiz rooms" }).getAttribute("aria-current")).toBeNull();
  });

  it("keeps Home current inside a folder", () => {
    const { container } = renderRail("/app/s/abc");
    const w = within(container.querySelector(".astryx-side-nav") as HTMLElement);
    expect(w.getByRole("link", { name: "Home" }).getAttribute("aria-current")).toBe("page");
  });

  it("keeps the Logo as the home link in the header slot", () => {
    const { container } = renderRail("/app");
    const w = within(container.querySelector(".astryx-side-nav") as HTMLElement);
    const logo = w.getByRole("link", { name: "Studiesphere home" });
    expect(logo.getAttribute("href")).toBe("/app");
    expect(logo.querySelector("svg")).toBeTruthy();
  });

  it("shows the studiesphere name next to the logo", () => {
    const { container } = renderRail("/app");
    const w = within(container.querySelector(".astryx-side-nav") as HTMLElement);
    const logo = w.getByRole("link", { name: "Studiesphere home" });
    expect(logo.textContent).toBe("studiesphere");
  });
});

describe("ShellRail on settings", () => {
  it("marks no destination current and offers Settings above Sign out in the account popover", async () => {
    const { container } = renderRail("/app/settings");
    const side = container.querySelector(".astryx-side-nav") as HTMLElement;
    const w = within(side);
    for (const name of ["Home", "Timetable", "Flashcards", "Quiz rooms"]) expect(w.getByRole("link", { name }).getAttribute("aria-current")).toBeNull();
    await userEvent.click(w.getByRole("button", { name: "Settings" }));
    // Both menus (side nav and phone bar) hold the same panel; check each.
    const panels = (await screen.findAllByText("a@b.co")).map((email) => email.parentElement as HTMLElement);
    expect(panels).toHaveLength(2);
    for (const panel of panels) {
      const settings = within(panel).getByRole("link", { name: "Settings", hidden: true });
      expect(settings.getAttribute("href")).toBe("/app/settings");
      const signOut = within(panel).getByRole("button", { name: "Sign out", hidden: true });
      expect(settings.compareDocumentPosition(signOut) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });
});

describe("ShellRail on phones", () => {
  it("has a bottom bar with every primary destination, current one marked", () => {
    const { container } = renderRail("/app/quiz");
    const bar = container.querySelector('nav[data-shell-bar]') as HTMLElement;
    expect(bar.getAttribute("aria-label")).toBe("Main");
    // jsdom ignores the media query, so it treats the bar as hidden: query with hidden.
    const w = within(bar);
    expect(w.getByRole("button", { name: "New page", hidden: true })).toBeTruthy();
    expect(w.getByRole("link", { name: "Home", hidden: true }).getAttribute("href")).toBe("/app");
    expect(w.getByRole("link", { name: "Timetable", hidden: true })).toBeTruthy();
    expect(w.getByRole("link", { name: "Flashcards", hidden: true })).toBeTruthy();
    expect(w.getByRole("link", { name: "Quiz rooms", hidden: true }).getAttribute("aria-current")).toBe("page");
    expect(w.getByRole("button", { name: "Settings", hidden: true })).toBeTruthy();
  });
});
