import { act, cleanup, fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/app/providers";
import { CLIPBOARD_KEY } from "@/canvas/clipboard";
import { en } from "@/i18n/en";
import { nextRedirectError, RedirectCatcher } from "../../../tests/helpers/redirect";
import { accountCopy } from "./copy";
import { AccountSection, type AccountActions } from "./AccountSection";

const EMAIL = "aisyah@example.com";
const Wrapper = ({ children }: { children: React.ReactNode }) => <Providers mode="light">{children}</Providers>;

function fakes(): { [K in keyof AccountActions]: ReturnType<typeof vi.fn<AccountActions[K]>> } {
  return {
    changeEmail: vi.fn<AccountActions["changeEmail"]>(async () => ({})),
    changePassword: vi.fn<AccountActions["changePassword"]>(async () => ({})),
    signOutEverywhere: vi.fn<AccountActions["signOutEverywhere"]>(async () => ({})),
    deleteAccount: vi.fn<AccountActions["deleteAccount"]>(async () => ({})),
  };
}

function renderSection(hostedRooms: number | null = 0) {
  const actions = fakes();
  render(<AccountSection email={EMAIL} hostedRooms={hostedRooms} actions={actions} />, { wrapper: Wrapper });
  return actions;
}

async function openDelete() {
  await userEvent.click(screen.getByRole("button", { name: accountCopy.deleteButton }));
  return screen.getByRole("dialog", { name: accountCopy.deleteDialogTitle });
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("AccountSection", () => {
  it("warns about hosted quiz rooms in the delete dialog only when the person hosts some", async () => {
    renderSection(3);
    const dialog = await openDelete();
    expect(within(dialog).getByText(accountCopy.deleteRoomsWarningMany.replace("{count}", "3"))).toBeInTheDocument();
    cleanup();
    renderSection(1);
    expect(within(await openDelete()).getByText(accountCopy.deleteRoomsWarningOne)).toBeInTheDocument();
    cleanup();
    renderSection(0);
    const none = await openDelete();
    expect(within(none).queryByText(/quiz room/)).toBeNull();
    expect(within(none).getByText(accountCopy.deleteWarning)).toBeInTheDocument();
  });

  it("warns in general terms when the hosted-room count is unknown", async () => {
    renderSection(null);
    expect(within(await openDelete()).getByText(accountCopy.deleteRoomsWarningUnknown)).toBeInTheDocument();
  });

  it("labels the delete button as the legal text does", () => {
    renderSection();
    expect(screen.getByRole("button", { name: "Delete my account" })).toBeInTheDocument();
  });

  it("keeps Delete disabled until the account email is typed, then sends email and password and clears the device clipboard and tool settings", async () => {
    localStorage.setItem(CLIPBOARD_KEY, "{}");
    localStorage.setItem("ss.tools.v1:u1", "{}");
    const actions = renderSection();
    const dialog = await openDelete();
    const confirm = within(dialog).getByRole("button", { name: accountCopy.deleteConfirm });
    expect(confirm).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(confirm);
    expect(actions.deleteAccount).not.toHaveBeenCalled();
    await userEvent.type(within(dialog).getByLabelText(accountCopy.confirmEmailLabel.replace("{email}", EMAIL)), " AISYAH@example.com ");
    await userEvent.type(within(dialog).getByLabelText(accountCopy.currentPassword), "hunter22");
    expect(confirm).not.toHaveAttribute("aria-disabled", "true");
    await act(async () => {
      fireEvent.click(confirm);
    });
    expect(actions.deleteAccount).toHaveBeenCalledTimes(1);
    const sent = actions.deleteAccount.mock.calls[0][0];
    expect(sent.get("confirm_email")).toBe("AISYAH@example.com");
    expect(sent.get("current_password")).toBe("hunter22");
    expect(localStorage.getItem(CLIPBOARD_KEY)).toBeNull();
    expect(localStorage.getItem("ss.tools.v1:u1")).toBeNull();
  });

  it("shows a failed deletion and lets the person retry", async () => {
    const actions = renderSection();
    actions.deleteAccount.mockResolvedValueOnce({ error: accountCopy.deleteStorageFailed });
    const dialog = await openDelete();
    await userEvent.type(within(dialog).getByLabelText(accountCopy.confirmEmailLabel.replace("{email}", EMAIL)), EMAIL);
    await userEvent.type(within(dialog).getByLabelText(accountCopy.currentPassword), "hunter22");
    await userEvent.click(within(dialog).getByRole("button", { name: accountCopy.deleteConfirm }));
    expect(await within(dialog).findByText(accountCopy.deleteStorageFailed)).toBeInTheDocument();
    // The button gets its label back when the action settles, which can land just after the error shows.
    await waitFor(() => expect(within(dialog).getByRole("button", { name: accountCopy.deleteConfirm })).not.toHaveAttribute("aria-disabled", "true"));
  });

  it("changes the email and tells the person to check both inboxes", async () => {
    const actions = renderSection();
    await userEvent.click(screen.getByRole("button", { name: accountCopy.changeEmail }));
    const dialog = screen.getByRole("dialog", { name: accountCopy.changeEmailTitle });
    await userEvent.type(within(dialog).getByLabelText(accountCopy.newEmail), "new@example.com");
    await userEvent.type(within(dialog).getByLabelText(accountCopy.currentPassword), "hunter22");
    await userEvent.click(within(dialog).getByRole("button", { name: accountCopy.sendConfirmation }));
    const sent = actions.changeEmail.mock.calls[0][0];
    expect(sent.get("email")).toBe("new@example.com");
    expect(sent.get("current_password")).toBe("hunter22");
    expect(await screen.findByText(accountCopy.emailNotice)).toBeInTheDocument();
  });

  it("checks the new password on the client before changing it", async () => {
    const actions = renderSection();
    await userEvent.click(screen.getByRole("button", { name: accountCopy.changePassword }));
    const dialog = screen.getByRole("dialog", { name: accountCopy.changePasswordTitle });
    await userEvent.type(within(dialog).getByLabelText(accountCopy.currentPassword), "hunter22");
    await userEvent.type(within(dialog).getByLabelText("New password"), "correct horse");
    await userEvent.type(within(dialog).getByLabelText("Confirm password"), "correct hose");
    await userEvent.click(within(dialog).getByRole("button", { name: accountCopy.savePassword }));
    expect(actions.changePassword).not.toHaveBeenCalled();
    expect(within(dialog).getByText("Passwords don't match")).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText("Confirm password"), "{Backspace}{Backspace}rse");
    await userEvent.click(within(dialog).getByRole("button", { name: accountCopy.savePassword }));
    expect(actions.changePassword).toHaveBeenCalledTimes(1);
    expect((await screen.findAllByText(accountCopy.passwordChanged)).length).toBeGreaterThan(0);
  });

  it("says to sign in again when the action could not keep this device signed in", async () => {
    const actions = renderSection();
    actions.changePassword.mockResolvedValueOnce({ notice: accountCopy.passwordChangedSignInAgain });
    await userEvent.click(screen.getByRole("button", { name: accountCopy.changePassword }));
    const dialog = screen.getByRole("dialog", { name: accountCopy.changePasswordTitle });
    await userEvent.type(within(dialog).getByLabelText(accountCopy.currentPassword), "hunter22");
    await userEvent.type(within(dialog).getByLabelText("New password"), "correct horse");
    await userEvent.type(within(dialog).getByLabelText("Confirm password"), "correct horse");
    await userEvent.click(within(dialog).getByRole("button", { name: accountCopy.savePassword }));
    expect((await screen.findAllByText(accountCopy.passwordChangedSignInAgain)).length).toBeGreaterThan(0);
    expect(screen.queryByText(accountCopy.passwordChanged)).toBeNull();
  });

  it("signs out everywhere after a confirmation, clearing the device clipboard and tool settings", async () => {
    localStorage.setItem(CLIPBOARD_KEY, "{}");
    localStorage.setItem("ss.tools.v1:u1", "{}");
    const actions = renderSection();
    await userEvent.click(screen.getByRole("button", { name: accountCopy.signOutEverywhere }));
    const dialog = screen.getByRole("dialog", { name: accountCopy.sessionsHeading });
    await userEvent.click(within(dialog).getByRole("button", { name: accountCopy.signOutEverywhere }));
    expect(actions.signOutEverywhere).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(CLIPBOARD_KEY)).toBeNull();
    expect(localStorage.getItem("ss.tools.v1:u1")).toBeNull();
  });

  it("after a successful deletion, leaves the redirect to Next.js and shows no error", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const onCatch = vi.fn();
    const actions = fakes();
    actions.deleteAccount.mockRejectedValueOnce(nextRedirectError("/?notice=account-deleted"));
    render(
      <RedirectCatcher onCatch={onCatch}>
        <AccountSection email={EMAIL} hostedRooms={0} actions={actions} />
      </RedirectCatcher>,
      { wrapper: Wrapper },
    );
    const dialog = await openDelete();
    await userEvent.type(within(dialog).getByLabelText(accountCopy.confirmEmailLabel.replace("{email}", EMAIL)), EMAIL);
    await userEvent.type(within(dialog).getByLabelText(accountCopy.currentPassword), "hunter22");
    await userEvent.click(within(dialog).getByRole("button", { name: accountCopy.deleteConfirm }));
    await vi.waitFor(() => expect(onCatch).toHaveBeenCalledWith(expect.objectContaining({ digest: "NEXT_REDIRECT;push;/?notice=account-deleted;307;" })));
    expect(screen.queryByText(en.networkError)).toBeNull();
    consoleError.mockRestore();
  });

  it("after signing out everywhere, leaves the redirect to Next.js and shows no error", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const onCatch = vi.fn();
    const actions = fakes();
    actions.signOutEverywhere.mockRejectedValueOnce(nextRedirectError("/"));
    render(
      <RedirectCatcher onCatch={onCatch}>
        <AccountSection email={EMAIL} hostedRooms={0} actions={actions} />
      </RedirectCatcher>,
      { wrapper: Wrapper },
    );
    await userEvent.click(screen.getByRole("button", { name: accountCopy.signOutEverywhere }));
    const dialog = screen.getByRole("dialog", { name: accountCopy.sessionsHeading });
    await userEvent.click(within(dialog).getByRole("button", { name: accountCopy.signOutEverywhere }));
    await vi.waitFor(() => expect(onCatch).toHaveBeenCalledWith(expect.objectContaining({ digest: "NEXT_REDIRECT;push;/;307;" })));
    expect(screen.queryByText(en.networkError)).toBeNull();
    consoleError.mockRestore();
  });

  it("still shows the network error when an action throws for another reason", async () => {
    const actions = renderSection();
    actions.signOutEverywhere.mockRejectedValueOnce(new Error("Failed to fetch"));
    await userEvent.click(screen.getByRole("button", { name: accountCopy.signOutEverywhere }));
    const dialog = screen.getByRole("dialog", { name: accountCopy.sessionsHeading });
    await userEvent.click(within(dialog).getByRole("button", { name: accountCopy.signOutEverywhere }));
    expect(await within(dialog).findByText(en.networkError)).toBeInTheDocument();
  });

  it("downloads the data export from a plain link", () => {
    renderSection();
    const link = screen.getByRole("link", { name: accountCopy.exportLink });
    expect(link).toHaveAttribute("href", "/app/settings/export");
    expect(link).toHaveAttribute("download");
  });
});
