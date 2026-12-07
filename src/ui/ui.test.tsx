import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IconButton, PillButton } from "./Button";
import { AppRail } from "./AppRail";
import { Chip } from "./Chip";

afterEach(cleanup);

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

describe("IconButton", () => {
  it("renders aria-label and hides the icon", () => {
    render(<IconButton icon="pen" label="Pen" active />);
    const b = screen.getByRole("button", { name: "Pen" });
    expect(b.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("PillButton", () => {
  it("renders children with the control radius", () => {
    render(<PillButton icon="plus">New folder</PillButton>);
    expect(screen.getByRole("button", { name: "New folder" }).className).toMatch(/rounded-control/);
  });
});

vi.mock("@/features/library/actions", () => ({ createQuickPageAction: async () => null }));

describe("AppRail", () => {
  it("marks Home current for both home and folders", () => {
    const { unmount } = render(<AppRail active="folders" />);
    expect(screen.getByRole("link", { name: "Home" }).getAttribute("aria-current")).toBe("page");
    expect(screen.queryByRole("link", { name: "Folders" })).toBeNull();
    unmount();
    render(<AppRail active="home" />);
    expect(screen.getByRole("link", { name: "Home" }).getAttribute("aria-current")).toBe("page");
  });
  it("has a New page submit button as the first nav control", () => {
    render(<AppRail active="home" />);
    const nav = screen.getByRole("navigation", { name: "Main" });
    const first = nav.querySelector("button, a[href]:not(.hidden)") as HTMLElement;
    expect(first.getAttribute("aria-label")).toBe("New page");
    expect((first as HTMLButtonElement).type).toBe("submit");
  });
  it("links to the timetable, flashcards and quiz rooms, marking the active one", () => {
    render(<AppRail active="flashcards" />);
    expect(screen.getByRole("link", { name: "Timetable" }).getAttribute("href")).toBe("/app/timetable");
    const cards = screen.getByRole("link", { name: "Flashcards" });
    expect(cards.getAttribute("href")).toBe("/app/flashcards");
    expect(cards.getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Quiz rooms" }).getAttribute("href")).toBe("/app/quiz");
    expect(screen.getByRole("link", { name: "Home", exact: true } as never).getAttribute("aria-current")).toBeNull();
  });
  it("offers sign out when an account is given", () => {
    render(<AppRail active="home" account={{ email: "a@b.co", signOut: async () => {} }} />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy();
    expect(screen.getByText("a@b.co")).toBeTruthy();
  });
  it("signing out clears the device canvas clipboard first", () => {
    localStorage.setItem("ss.clipboard.v1", "{}");
    render(<AppRail active="home" account={{ email: "a@b.co", signOut: async () => {} }} />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.submit(screen.getByRole("button", { name: "Sign out" }).closest("form")!);
    expect(localStorage.getItem("ss.clipboard.v1")).toBeNull();
  });
  it("toggles aria-expanded, focuses the popover, closes on Escape and refocuses the trigger", () => {
    render(<AppRail active="home" account={{ email: "a@b.co", signOut: async () => {} }} />);
    const trigger = screen.getByRole("button", { name: "Settings" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(trigger.getAttribute("aria-controls")).toBe(screen.getByRole("group", { name: "Account" }).id);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Sign out" }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("group", { name: "Account" })).toBeNull();
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(trigger);
  });
  it("closes on pointerdown outside but not inside", () => {
    render(<AppRail active="home" account={{ email: "a@b.co", signOut: async () => {} }} />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.pointerDown(screen.getByText("a@b.co"));
    expect(screen.getByRole("group", { name: "Account" })).toBeTruthy();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("group", { name: "Account" })).toBeNull();
  });
});

describe("Chip", () => {
  it("is a toggle button exposing its pressed state", () => {
    render(<Chip selected dot="#fff">Biology</Chip>);
    const b = screen.getByRole("button", { name: "Biology" });
    expect(b.getAttribute("aria-pressed")).toBe("true");
    expect(b.getAttribute("role")).toBeNull();
  });
});
