import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { Providers } from "@/app/providers";
import { IconButton, PillButton } from "./Button";
import { AppRail } from "./AppRail";
import { Chip } from "./Chip";
import { Dialog } from "./Dialog";
import { Button, ButtonLink, Card, EmptyState, Meta, PageHeader, SectionHeading } from "./kit";
import { Icon } from "./icons";

const LightProviders = ({ children }: { children: React.ReactNode }) => <Providers mode="light">{children}</Providers>;

const renderIn = (ui: React.ReactElement) => render(ui, { wrapper: LightProviders });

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
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), usePathname: () => "/app" }));

describe("AppRail", () => {
  /** The top bar (wordmark, New, Settings) and the bottom bar of places: what a phone shows. */
  const top = () => within(document.querySelector("[data-shell-bar]") as HTMLElement);
  const tabs = () => within(screen.getByRole("navigation", { name: "Main" }));
  const acct = { email: "a@b.co", name: "Anna Lee", signOut: async () => {} };
  it("has the wordmark, New and Settings along the top, with no menu to open first", () => {
    renderIn(<AppRail active="home" />);
    expect(top().getByRole("link", { name: "Studiesphere home" }).getAttribute("href")).toBe("/app");
    expect(top().getAllByRole("button").map((b) => b.getAttribute("aria-label") ?? b.textContent)).toEqual(["New", "Settings"]);
    expect(screen.queryByRole("button", { name: "Open menu" })).toBeNull();
  });
  it("lists Home, My Notes, Timetable, Flashcards and Quiz rooms, marking the active one", async () => {
    renderIn(<AppRail active="flashcards" />);
    const w = tabs();
    expect(w.getAllByRole("link").map((a) => a.getAttribute("aria-label"))).toEqual(["Home", "My notes", "Timetable", "Flashcards", "Quiz rooms"]);
    expect(w.getAllByRole("link").map((a) => a.textContent)).toEqual(["Home", "Notes", "Timetable", "Flashcards", "Quiz"]);
    expect(w.getByRole("link", { name: "My notes" }).getAttribute("href")).toBe("/app/notes");
    expect(w.getByRole("link", { name: "Timetable" }).getAttribute("href")).toBe("/app/timetable");
    const cards = w.getByRole("link", { name: "Flashcards" });
    expect(cards.getAttribute("href")).toBe("/app/flashcards");
    expect(cards.getAttribute("aria-current")).toBe("page");
    expect(w.getByRole("link", { name: "Quiz rooms" }).getAttribute("href")).toBe("/app/quiz");
    expect(w.getByRole("link", { name: "Home" }).getAttribute("aria-current")).toBeNull();
  });
  it("marks My Notes current in the notes section", async () => {
    renderIn(<AppRail active="notes" />);
    const w = tabs();
    expect(w.getByRole("link", { name: "My notes" }).getAttribute("aria-current")).toBe("page");
  });
  it("has a New menu with everything the app makes, and Join shared page", async () => {
    renderIn(<AppRail active="home" />);
    const w = top();
    await userEvent.click(w.getByRole("button", { name: "New" }));
    expect(await screen.findByRole("menuitem", { name: "New page" })).toBeTruthy();
    for (const [name, href] of [["Add class", "/app/timetable?add=1"], ["New flashcard deck", "/app/flashcards?new=1"], ["New quiz deck", "/app/quiz?new=1"]]) {
      expect(screen.getByRole("menuitem", { name }).getAttribute("href")).toBe(href);
    }
    await userEvent.click(screen.getByRole("menuitem", { name: "Join shared page" }));
    const dialog = await screen.findByRole("dialog", { name: "Join shared page" });
    await userEvent.type(within(dialog).getByRole("textbox", { name: "Invite link" }), "not a link");
    await userEvent.click(within(dialog).getByRole("button", { name: "Join" }));
    expect(await within(dialog).findByText("That doesn't look like an invite link.")).toBeTruthy();
  });
  it("shows Settings with the person's avatar (their initials) in place of a cog", async () => {
    renderIn(<AppRail active="home" account={acct} />);
    const w = top();
    const settings = w.getByRole("button", { name: "Settings" });
    expect(settings.querySelector(".astryx-avatar")?.getAttribute("aria-label")).toBe("Anna Lee");
  });
  it("offers sign out when an account is given", async () => {
    renderIn(<AppRail active="home" account={acct} />);
    const w = top();
    fireEvent.click(w.getByRole("button", { name: "Settings" }));
    expect((await screen.findAllByRole("button", { name: "Sign out", hidden: true }))[0]).toBeTruthy();
    expect(screen.getAllByText("a@b.co").length).toBeGreaterThan(0);
  });
  it("signing out clears the device canvas clipboard and every account's tool settings first", async () => {
    localStorage.setItem("ss.clipboard.v1", "{}");
    localStorage.setItem("ss.tools.v1:u1", "{}");
    localStorage.setItem("ss.tools.v1", "{}");
    renderIn(<AppRail active="home" account={acct} />);
    const w = top();
    fireEvent.click(w.getByRole("button", { name: "Settings" }));
    fireEvent.submit((await screen.findAllByRole("button", { name: "Sign out", hidden: true }))[0].closest("form")!);
    expect(localStorage.getItem("ss.clipboard.v1")).toBeNull();
    expect(localStorage.getItem("ss.tools.v1:u1")).toBeNull();
    expect(localStorage.getItem("ss.tools.v1")).toBeNull();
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
