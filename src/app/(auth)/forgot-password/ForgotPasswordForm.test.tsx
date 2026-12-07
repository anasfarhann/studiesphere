import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { en } from "@/i18n/en";

const resetPasswordForEmail = vi.fn();
const pkceResetPasswordForEmail = vi.fn();
vi.mock("@/lib/supabase/client", () => ({
  // The default (PKCE) client must not be used: its link only works in this browser.
  createBrowserClient: () => ({ auth: { resetPasswordForEmail: pkceResetPasswordForEmail } }),
  createImplicitFlowClient: () => ({ auth: { resetPasswordForEmail } }),
}));

import { ForgotPasswordForm } from "./ForgotPasswordForm";

/** Astryx keeps its own empty live regions, so the message is found by its text and checked for its live role. */
async function message(text: string, role: "status" | "alert") {
  const el = await screen.findByText(text);
  expect(el.closest(`[role="${role}"]`)).not.toBeNull();
}

async function submit(email = "a@b.co") {
  render(<ForgotPasswordForm />);
  await userEvent.type(screen.getByLabelText("Email"), email);
  await userEvent.click(screen.getByRole("button", { name: en.sendResetLink }));
}

afterEach(cleanup);

describe("ForgotPasswordForm", () => {
  beforeEach(() => resetPasswordForEmail.mockReset());

  it("asks Supabase (implicit flow) for a reset link that returns to /auth/recovery", async () => {
    resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
    await submit("me@school.edu");
    expect(resetPasswordForEmail).toHaveBeenCalledWith("me@school.edu", {
      redirectTo: `${window.location.origin}/auth/recovery`,
    });
    expect(pkceResetPasswordForEmail).not.toHaveBeenCalled();
    await message(en.resetLinkSent, "status");
  });

  it("shows the same neutral message when the account does not exist", async () => {
    resetPasswordForEmail.mockResolvedValue({ data: null, error: { code: "user_not_found", status: 400, message: "x" } });
    await submit();
    await message(en.resetLinkSent, "status");
    expect(screen.queryByText(en.rateLimited)).toBeNull();
  });

  it("shows an error for rate limits", async () => {
    resetPasswordForEmail.mockResolvedValue({ data: null, error: { code: "over_email_send_rate_limit", status: 429, message: "x" } });
    await submit();
    await message(en.rateLimited, "alert");
    expect(screen.queryByText(en.resetLinkSent)).toBeNull();
  });

  it("shows an error when the network fails", async () => {
    // supabase-js reports fetch failures as an AuthRetryableFetchError result rather than throwing.
    resetPasswordForEmail.mockResolvedValue({ data: null, error: { name: "AuthRetryableFetchError", status: 0, message: "Failed to fetch" } });
    await submit();
    await message(en.networkError, "alert");
  });

  it("links back to sign in", () => {
    render(<ForgotPasswordForm />);
    expect(screen.getByRole("link", { name: en.signIn })).toHaveAttribute("href", "/login");
  });
});
