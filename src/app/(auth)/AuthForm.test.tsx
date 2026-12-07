import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { en } from "@/i18n/en";

const signInWithPassword = vi.fn();
const signUp = vi.fn();
const push = vi.fn();
const refresh = vi.fn();
vi.mock("@/lib/supabase/client", () => ({ createBrowserClient: () => ({ auth: { signInWithPassword, signUp } }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));

import { AuthForm } from "./AuthForm";

async function fill(email: string, password: string, submit: string) {
  await userEvent.type(screen.getByLabelText(en.email), email);
  await userEvent.type(screen.getByLabelText(en.password, { selector: "input" }), password);
  await userEvent.click(screen.getByRole("button", { name: submit }));
}

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

describe("AuthForm", () => {
  beforeEach(() => {
    signInWithPassword.mockReset();
    signUp.mockReset();
    push.mockReset();
    refresh.mockReset();
  });

  it("signs in with the typed email and password and goes to /app", async () => {
    signInWithPassword.mockResolvedValue({ error: null });
    render(<AuthForm mode="login" />);
    expect(screen.getByRole("heading", { level: 1, name: en.signInTitle })).toBeInTheDocument();
    await fill("me@school.edu", "correct-horse-1", en.signIn);
    expect(signInWithPassword).toHaveBeenCalledWith({ email: "me@school.edu", password: "correct-horse-1" });
    expect(push).toHaveBeenCalledWith("/app");
  });

  it("returns to the page that asked for sign-in (next), and carries it to sign-up", async () => {
    window.history.replaceState(null, "", "/login?next=%2Fquiz%2Fjoin");
    signInWithPassword.mockResolvedValue({ error: null });
    render(<AuthForm mode="login" />);
    expect(screen.getByRole("link", { name: en.createFreeAccount })).toHaveAttribute("href", "/signup?next=%2Fquiz%2Fjoin");
    await fill("a@b.co", "correct-horse-1", en.signIn);
    expect(push).toHaveBeenCalledWith("/quiz/join");
  });

  it("ignores an unsafe next", async () => {
    window.history.replaceState(null, "", "/login?next=https%3A%2F%2Fevil.example");
    signInWithPassword.mockResolvedValue({ error: null });
    render(<AuthForm mode="login" />);
    await fill("a@b.co", "correct-horse-1", en.signIn);
    expect(push).toHaveBeenCalledWith("/app");
  });

  it("shows a failed sign-in as an error message", async () => {
    signInWithPassword.mockResolvedValue({ error: { code: "invalid_credentials", status: 400, message: "x" } });
    render(<AuthForm mode="login" />);
    await fill("a@b.co", "wrong-password", en.signIn);
    expect(await screen.findByText(en.invalidCredentials)).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("offers Forgot password on sign-in only", () => {
    const { unmount } = render(<AuthForm mode="login" />);
    expect(screen.getByRole("link", { name: en.forgotPasswordLink })).toHaveAttribute("href", "/forgot-password");
    unmount();
    render(<AuthForm mode="signup" />);
    expect(screen.queryByRole("link", { name: en.forgotPasswordLink })).toBeNull();
  });

  it("sign-up shows the 8-character rule and the check-your-email notice", async () => {
    signUp.mockResolvedValue({ data: { session: null }, error: null });
    render(<AuthForm mode="signup" />);
    const pw = screen.getByLabelText(en.password, { selector: "input" });
    expect(pw).toHaveAttribute("minlength", "8");
    expect(pw).toHaveAccessibleDescription(en.passwordRule);
    await fill("new@school.edu", "correct-horse-1", en.createAccountButton);
    expect(signUp).toHaveBeenCalled();
    expect(await screen.findByText(en.checkYourEmail)).toBeInTheDocument();
  });

  it("is an Astryx form: one h1, no Tailwind classes on the shell", () => {
    const { container } = render(<AuthForm mode="login" />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(container.querySelector(".astryx-text-input")).not.toBeNull();
    expect(container.querySelector("main")?.className ?? "").not.toMatch(/\b(flex|bg-ground|p-4)\b/);
  });
});
