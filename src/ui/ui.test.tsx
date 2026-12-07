import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { Providers } from "@/app/providers";
import { IconButton, PillButton } from "./Button";
import { AppRail } from "./AppRail";
import { Chip } from "./Chip";
import { Dialog } from "./Dialog";
import { Button, ButtonLink, Card, EmptyState, Field, Meta, PageHeader, SectionHeading, buttonClass, cx, inputClass, textareaClass } from "./kit";
import { Icon } from "./icons";

const renderIn = (ui: React.ReactElement) => render(ui, { wrapper: Providers });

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
  it("renders an Astryx button: dark is primary, light is secondary", () => {
    renderIn(
      <>
        <PillButton icon="plus">New folder</PillButton>
        <PillButton variant="light">Cancel</PillButton>
      </>,
    );
    expect(screen.getByRole("button", { name: "New folder" })).toHaveAttribute("data-variant", "primary");
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveAttribute("data-variant", "secondary");
  });
});

describe("kit on Astryx", () => {
  it("Button maps danger to destructive and keeps its label as the name", async () => {
    const onClick = vi.fn();
    renderIn(
      <>
        <Button variant="danger" onClick={onClick}>Delete</Button>
        <Button>Save</Button>
        <Button variant="ghost" size="lg" icon="plus">Add</Button>
      </>,
    );
    const del = screen.getByRole("button", { name: "Delete" });
    expect(del).toHaveAttribute("data-variant", "destructive");
    expect(screen.getByRole("button", { name: "Save" })).toHaveAttribute("data-variant", "primary");
    expect(screen.getByRole("button", { name: "Add" })).toHaveAttribute("data-size", "lg");
    fireEvent.click(del);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
  it("Button keeps submit type, form, disabled and aria props", () => {
    renderIn(<Button type="submit" form="f" disabled aria-describedby="h">Go</Button>);
    const b = screen.getByRole("button", { name: "Go" });
    expect(b).toHaveAttribute("type", "submit");
    expect(b).toHaveAttribute("form", "f");
    expect(b).toHaveAttribute("aria-describedby", "h");
    expect(b).toHaveAttribute("aria-disabled", "true");
  });
  it("Button with only an aria-label (icon-style) is named by it", () => {
    renderIn(<Button variant="ghost" aria-label="Edit card" icon="pen" />);
    expect(screen.getByRole("button", { name: "Edit card" })).toBeInTheDocument();
  });
  it("ButtonLink is a link to its href", () => {
    renderIn(<ButtonLink href="/app" variant="secondary">Open</ButtonLink>);
    const a = screen.getByRole("link", { name: "Open" });
    expect(a).toHaveAttribute("href", "/app");
    expect(a).toHaveAttribute("data-variant", "secondary");
  });
  it("Card renders an Astryx card, and a section or li wrapper when asked", () => {
    const { container } = renderIn(
      <>
        <Card>plain</Card>
        <ul>
          <Card as="li">item</Card>
        </ul>
        <Card as="section" aria-label="Group">section</Card>
      </>,
    );
    expect(container.querySelectorAll(".astryx-card")).toHaveLength(3);
    expect(screen.getByRole("listitem")).toHaveTextContent("item");
    expect(screen.getByRole("region", { name: "Group" })).toHaveTextContent("section");
  });
  it("PageHeader puts the title in the h1 with its description and actions", () => {
    renderIn(<PageHeader title="Library" description="Your pages." actions={<Button>New</Button>} />);
    expect(screen.getByRole("heading", { level: 1, name: "Library" })).toBeInTheDocument();
    expect(screen.getByText("Your pages.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New" })).toBeInTheDocument();
  });
  it("SectionHeading is an h2 with an optional id and action", () => {
    renderIn(<SectionHeading id="s" action={<Button>More</Button>}>Recent</SectionHeading>);
    const h = screen.getByRole("heading", { level: 2, name: "Recent" });
    expect(h).toHaveAttribute("id", "s");
    expect(screen.getByRole("button", { name: "More" })).toBeInTheDocument();
  });
  it("Field labels its control and shows a hint, or an error instead of the hint", () => {
    const { rerender } = render(
      <Field label="Name" htmlFor="n" hint="As on your ID">
        <input id="n" />
      </Field>,
      { wrapper: Providers },
    );
    expect(screen.getByLabelText("Name")).toHaveAttribute("id", "n");
    expect(screen.getByText("As on your ID")).toBeInTheDocument();
    rerender(
      <Field label="Name" htmlFor="n" hint="As on your ID" error="Required">
        <input id="n" />
      </Field>,
    );
    expect(screen.getByText("Required").closest('[role="alert"]')).not.toBeNull();
    expect(screen.queryByText("As on your ID")).toBeNull();
  });
  it("EmptyState shows its title, body and action, with the figure in the icon slot", () => {
    const { container } = renderIn(
      <EmptyState figure={<div data-testid="fig" />} title="No decks" body="Make one." action={<Button>New deck</Button>} />,
    );
    expect(screen.getByRole("heading", { level: 3, name: "No decks" })).toBeInTheDocument();
    expect(screen.getByText("Make one.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New deck" })).toBeInTheDocument();
    const fig = screen.getByTestId("fig");
    expect(container.querySelector(".astryx-empty-state")).toContainElement(fig);
    expect(fig.closest('[aria-hidden="true"]')).not.toBeNull();
  });
  it("Meta shows its text with tabular figures", () => {
    renderIn(<Meta className="extra">12 cards</Meta>);
    expect(screen.getByText("12 cards")).toBeInTheDocument();
  });
  it("Icon draws a decorative svg through Astryx Icon", () => {
    const { container } = renderIn(<Icon name="pen" size={20} />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg?.querySelector("path")).not.toBeNull();
  });
  it("keeps the deprecated class helpers for unconverted callers", () => {
    expect(cx("a", false, "b")).toBe("a b");
    expect(buttonClass("primary", "md")).toMatch(/bg-ink/);
    expect(inputClass).toMatch(/rounded-control/);
    expect(textareaClass).toMatch(/min-h-24/);
  });
});

describe("touch sizes and disabled buttons", () => {
  // Astryx's large control is 36px; the kit lifts it with min-size module classes (44px checked in e2e/touch-targets.spec.ts).
  it("carries the 44px min-size classes", () => {
    renderIn(
      <>
        <Button>Md</Button>
        <Button size="lg">Lg</Button>
        <PillButton>Pill</PillButton>
        <IconButton icon="pen" label="Pen" />
        <IconButton icon="pen" label="Big pen" size={52} />
        <Chip>Chip</Chip>
      </>,
    );
    expect(screen.getByRole("button", { name: "Md" }).className).toMatch(/\bmd\b/);
    expect(screen.getByRole("button", { name: "Lg" }).className).toMatch(/\blg\b/);
    expect(screen.getByRole("button", { name: "Pill" }).className).toMatch(/pill/);
    expect(screen.getByRole("button", { name: "Pen" }).className).toMatch(/icon44/);
    expect(screen.getByRole("button", { name: "Big pen" }).className).toMatch(/icon52/);
    expect(screen.getByRole("button", { name: "Chip" }).className).toMatch(/chip/);
  });
  it("a disabled button does not fire onClick (kit Button, PillButton, IconButton)", () => {
    const a = vi.fn(), b = vi.fn(), c = vi.fn(), d = vi.fn();
    renderIn(
      <>
        <Button disabled onClick={a}>One</Button>
        <PillButton disabled onClick={b}>Two</PillButton>
        <IconButton disabled icon="pen" label="Three" onClick={c} />
        <Chip disabled onClick={d}>Four</Chip>
      </>,
    );
    for (const name of ["One", "Two", "Three", "Four"]) {
      const el = screen.getByRole("button", { name });
      expect(el).toHaveAttribute("aria-disabled", "true");
      fireEvent.click(el);
    }
    expect(a).not.toHaveBeenCalled();
    expect(b).not.toHaveBeenCalled();
    expect(c).not.toHaveBeenCalled();
    expect(d).not.toHaveBeenCalled();
  });
});

describe("Dialog", () => {
  function Harness({ onClose }: { onClose: () => void }) {
    const [open, setOpen] = useState(true);
    return (
      <>
        <button onClick={() => setOpen(true)}>Open</button>
        {open && (
          <Dialog title="Rename folder" onClose={() => { onClose(); setOpen(false); }}>
            <input aria-label="Name" />
          </Dialog>
        )}
      </>
    );
  }
  it("shows a labelled dialog with its content and closes on Escape", async () => {
    const onClose = vi.fn();
    renderIn(<Harness onClose={onClose} />);
    const dialog = await screen.findByRole("dialog", { name: "Rename folder" });
    expect(dialog).toContainElement(screen.getByLabelText("Name"));
    fireEvent.keyDown(dialog, { key: "Escape" });
    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    expect(onClose).toHaveBeenCalled();
  });
  it("has a Close button that calls onClose", async () => {
    const onClose = vi.fn();
    renderIn(<Dialog title="T" onClose={onClose}><p>body</p></Dialog>);
    fireEvent.click(await screen.findByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalled();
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
  it("is a toggle button exposing its pressed state and firing onClick", () => {
    const onClick = vi.fn();
    renderIn(<Chip selected dot="rebeccapurple" onClick={onClick}>Biology</Chip>);
    const b = screen.getByRole("button", { name: "Biology" });
    expect(b.getAttribute("aria-pressed")).toBe("true");
    expect(b.getAttribute("role")).toBeNull();
    fireEvent.click(b);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
  it("is not pressed unless selected", () => {
    renderIn(<Chip>Chemistry</Chip>);
    expect(screen.getByRole("button", { name: "Chemistry" }).getAttribute("aria-pressed")).toBe("false");
  });
});
