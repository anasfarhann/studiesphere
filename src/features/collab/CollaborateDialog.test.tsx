import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CollaborateDialog, type CollabApi } from "./CollaborateDialog";
import type { Person } from "./api";

vi.mock("qrcode", () => ({ default: { toDataURL: vi.fn(async () => "data:image/png;base64,AAAA") } }));

const tok = "f".repeat(64);
const people: Person[] = [
  { userId: "o", name: "Anas", role: "owner", isOwner: true },
  { userId: "m1", name: "Mia", role: "editor", isOwner: false },
  { userId: "m2", name: null, role: "viewer", isOwner: false },
];

function fakeApi(over: Partial<CollabApi> = {}): CollabApi {
  return {
    share: vi.fn(async () => tok),
    reset: vi.fn(async () => "e".repeat(64)),
    people: vi.fn(async () => people),
    setRole: vi.fn(async () => {}),
    remove: vi.fn(async () => {}),
    ...over,
  };
}

afterEach(cleanup);

describe("CollaborateDialog", () => {
  it("shows the owner the QR code, the link and everyone with their role", async () => {
    const api = fakeApi();
    render(<CollaborateDialog targetId="p" meId="o" isOwner api={api} origin="https://app.test" onClose={() => {}} />);
    expect(await screen.findByAltText("QR code to join this page")).toBeInTheDocument();
    expect(screen.getByText(`https://app.test/app/join/${tok}`)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "People (3 of 5)" })).toBeInTheDocument();
    expect(screen.getByText("Anas (you)")).toBeInTheDocument();
    expect(screen.getByText("Admin")).toBeInTheDocument();
    expect(screen.getByText("Someone")).toBeInTheDocument();
    expect(api.share).toHaveBeenCalledWith("p");
  });

  it("lets the owner change a role, remove someone and make a new link", async () => {
    const api = fakeApi();
    render(<CollaborateDialog targetId="p" meId="o" isOwner api={api} origin="https://app.test" onClose={() => {}} />);
    const roles = await screen.findByRole("radiogroup", { name: "Role for Mia" });
    await userEvent.click(within(roles).getByRole("radio", { name: "Viewer" }));
    await waitFor(() => expect(api.setRole).toHaveBeenCalledWith("p", "m1", "viewer"));
    await userEvent.click(screen.getByRole("button", { name: "Remove Mia" }));
    await waitFor(() => expect(screen.queryByText("Mia")).toBeNull());
    expect(api.remove).toHaveBeenCalledWith("p", "m1");
    await userEvent.click(screen.getByRole("button", { name: "Make a new link" }));
    expect(await screen.findByText(`https://app.test/app/join/${"e".repeat(64)}`)).toBeInTheDocument();
  });

  it("shows a member the people, no link, and lets them leave", async () => {
    const api = fakeApi();
    const onLeft = vi.fn();
    render(<CollaborateDialog targetId="p" meId="m1" isOwner={false} api={api} origin="https://app.test" onClose={() => {}} onLeft={onLeft} />);
    expect(await screen.findByText("Mia (you)")).toBeInTheDocument();
    expect(screen.queryByAltText("QR code to join this page")).toBeNull();
    expect(api.share).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Remove Anas" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Leave page" }));
    await waitFor(() => expect(onLeft).toHaveBeenCalled());
    expect(api.remove).toHaveBeenCalledWith("p", "m1");
  });

  it("says so when sharing can't load", async () => {
    render(<CollaborateDialog targetId="p" meId="o" isOwner api={fakeApi({ people: vi.fn(async () => { throw new Error("x"); }) })} origin="https://app.test" onClose={() => {}} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load sharing. Try again.");
  });
});
