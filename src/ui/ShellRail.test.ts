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
  it("maps each app route to its nav item", () => {
    expect(railSection("/app")).toBe("home");
    expect(railSection("/app/notes")).toBe("notes");
    expect(railSection("/app/s/abc")).toBe("notes");
    expect(railSection("/app/n/abc")).toBe("notes");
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

async function openMenu() {
  await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
  await screen.findByRole("link", { name: "Home" });
  return within(document.querySelector(".astryx-side-nav") as HTMLElement);
}

describe("ShellRail", () => {
  it("is a top bar with the menu button and the logo as the home link", () => {
    const { container } = renderRail("/app");
    const bar = container.querySelector("header[data-shell-bar]") as HTMLElement;
    expect(bar).toBeTruthy();
    const w = within(bar);
    expect(w.getByRole("button", { name: "Open menu" })).toBeTruthy();
    const logo = w.getByRole("link", { name: "Studiesphere home" });
    expect(logo.getAttribute("href")).toBe("/app");
    expect(logo.querySelector("svg")).toBeTruthy();
    expect(logo.textContent).toBe("studiesphere");
  });

  it("opens the sidebar: an Astryx SideNav, a Main navigation landmark holding every destination", async () => {
    renderRail("/app/timetable");
    const w = await openMenu();
    const side = document.querySelector(".astryx-side-nav") as HTMLElement;
    const nav = side.closest("nav") ?? within(side).getByRole("navigation", { name: "Main" });
    expect(nav.getAttribute("aria-label")).toBe("Main");
    expect(w.getByRole("link", { name: "Home" }).getAttribute("href")).toBe("/app");
    expect(w.getByRole("link", { name: "My Notes" }).getAttribute("href")).toBe("/app/notes");
    expect(w.getByRole("link", { name: "Timetable" }).getAttribute("aria-current")).toBe("page");
    expect(w.getByRole("link", { name: "Flashcards" }).getAttribute("href")).toBe("/app/flashcards");
    expect(w.getByRole("link", { name: "Quiz rooms" }).getAttribute("href")).toBe("/app/quiz");
    expect(w.getByRole("button", { name: "New page" })).toBeTruthy();
    expect(w.getByRole("button", { name: "Settings" })).toBeTruthy();
  });

  it("keeps My Notes current inside a folder", async () => {
    renderRail("/app/s/abc");
    const w = await openMenu();
    expect(w.getByRole("link", { name: "My Notes" }).getAttribute("aria-current")).toBe("page");
    expect(w.getByRole("link", { name: "Home" }).getAttribute("aria-current")).toBeNull();
  });

  it("on settings marks no destination current and offers Settings above Sign out in the account popover", async () => {
    renderRail("/app/settings");
    const w = await openMenu();
    for (const name of ["Home", "My Notes", "Timetable", "Flashcards", "Quiz rooms"]) expect(w.getByRole("link", { name }).getAttribute("aria-current")).toBeNull();
    await userEvent.click(w.getByRole("button", { name: "Settings" }));
    const panel = (await screen.findByText("a@b.co")).parentElement as HTMLElement;
    const settings = within(panel).getByRole("link", { name: "Settings", hidden: true });
    expect(settings.getAttribute("href")).toBe("/app/settings");
    const signOut = within(panel).getByRole("button", { name: "Sign out", hidden: true });
    expect(settings.compareDocumentPosition(signOut) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
