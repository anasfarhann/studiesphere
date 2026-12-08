import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { en } from "@/i18n/en";
import { TERMS_VERSION } from "@/lib/site";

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

const birth = () => screen.getByLabelText(en.birthDateLabel, { selector: "input:not([type=hidden])" });
async function replaceBirth(text: string) {
  await userEvent.click(birth());
  await userEvent.keyboard("{Control>}a{/Control}");
  await userEvent.keyboard(text);
  await userEvent.tab();
}
async function typeBirth(text: string) {
  await userEvent.type(birth(), text);
  await userEvent.tab();
}
async function fillDetails({ terms = true }: { terms?: boolean } = {}) {
  await userEvent.type(screen.getByLabelText(en.nameLabel), "Aina Rahman");
  await userEvent.type(screen.getByLabelText(en.email), "aina@school.edu");
  await userEvent.type(screen.getByLabelText(en.password, { selector: "input" }), "correct-horse-1");
  await typeBirth("15/03/2010");
  await userEvent.click(screen.getByRole("radio", { name: en.roleStudent }));
  if (terms) await userEvent.click(screen.getByRole("checkbox"));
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
    await fillDetails();
    await userEvent.click(screen.getByRole("button", { name: en.createAccountButton }));
    expect(signUp).toHaveBeenCalled();
    expect(await screen.findByText(en.checkYourEmail)).toBeInTheDocument();
  });

  it("is an Astryx form: one h1, no utility classes on the shell", () => {
    const { container } = render(<AuthForm mode="login" />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(container.querySelector(".astryx-text-input")).not.toBeNull();
    expect(container.querySelector("main")?.className ?? "").not.toMatch(/\b(flex|bg-ground|p-4)\b/);
  });
});

describe("AuthForm sign-up details", () => {
  beforeEach(() => {
    signUp.mockReset();
    push.mockReset();
  });

  it("asks for name, email, password, birth date, role and terms in that order", () => {
    const { container } = render(<AuthForm mode="signup" />);
    const order = [
      screen.getByLabelText(en.nameLabel),
      screen.getByLabelText(en.email),
      screen.getByLabelText(en.password, { selector: "input" }),
      birth(),
      screen.getByRole("radiogroup", { name: en.roleLabel }),
      screen.getByRole("checkbox"),
    ];
    for (let i = 1; i < order.length; i++) {
      expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    expect(screen.getByLabelText(en.nameLabel)).toHaveAttribute("maxlength", "80");
    expect(screen.getByLabelText(en.nameLabel)).toHaveAttribute("autocomplete", "name");
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    expect(screen.getAllByRole("radio").filter((r) => (r as HTMLInputElement).checked)).toHaveLength(0);
    expect(container.querySelector('input[name="display_name"]')).not.toBeNull();
    expect(container.querySelector('input[name="birth_date"]')).not.toBeNull();
    expect(container.querySelector('input[name="role"]')).not.toBeNull();
    expect(container.querySelector('input[name="accept_terms"]')).not.toBeNull();
  });

  it("links the terms and privacy pages in a new tab", () => {
    render(<AuthForm mode="signup" />);
    const terms = screen.getByRole("link", { name: new RegExp(en.termsLink) });
    const privacy = screen.getByRole("link", { name: new RegExp(en.privacyLink) });
    expect(terms).toHaveAttribute("href", "/terms");
    expect(terms).toHaveAttribute("target", "_blank");
    expect(privacy).toHaveAttribute("href", "/privacy");
    expect(privacy).toHaveAttribute("target", "_blank");
  });

  it("does not sign up without agreeing to the terms, and says why on that field", async () => {
    render(<AuthForm mode="signup" />);
    await fillDetails({ terms: false });
    await userEvent.click(screen.getByRole("button", { name: en.createAccountButton }));
    expect((await screen.findAllByText(en.termsRequired)).length).toBeGreaterThan(0);
    expect(signUp).not.toHaveBeenCalled();
  });

  it("does not sign up without a role", async () => {
    render(<AuthForm mode="signup" />);
    await userEvent.type(screen.getByLabelText(en.nameLabel), "Aina");
    await userEvent.type(screen.getByLabelText(en.email), "aina@school.edu");
    await userEvent.type(screen.getByLabelText(en.password, { selector: "input" }), "correct-horse-1");
    await typeBirth("15/03/2010");
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: en.createAccountButton }));
    expect(await screen.findByText(en.roleRequired)).toBeInTheDocument();
    expect(signUp).not.toHaveBeenCalled();
  });

  it("does not sign up without a birth date", async () => {
    render(<AuthForm mode="signup" />);
    await userEvent.type(screen.getByLabelText(en.nameLabel), "Aina");
    await userEvent.type(screen.getByLabelText(en.email), "aina@school.edu");
    await userEvent.type(screen.getByLabelText(en.password, { selector: "input" }), "correct-horse-1");
    await userEvent.click(screen.getByRole("radio", { name: en.roleStudent }));
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: en.createAccountButton }));
    expect((await screen.findAllByText(en.birthDateRequired)).length).toBeGreaterThan(0);
    expect(signUp).not.toHaveBeenCalled();
  });

  it("shows the under-18 notice (with a privacy link) for a minor and hides it for an adult", async () => {
    render(<AuthForm mode="signup" />);
    expect(screen.queryByText(en.underAgeTitle)).toBeNull();
    const year = new Date().getFullYear() - 10;
    await typeBirth(`15/01/${year}`);
    expect(await screen.findByText(en.underAgeTitle)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: en.underAgePrivacyLink })).toHaveAttribute("href", "/privacy");
    await replaceBirth("15/01/1990");
    expect(screen.queryByText(en.underAgeTitle)).toBeNull();
  });

  it("shows the future error on the birth date and does not sign up", async () => {
    render(<AuthForm mode="signup" />);
    await fillDetails();
    await replaceBirth(`15/01/${new Date().getFullYear() + 2}`);
    await userEvent.click(screen.getByRole("button", { name: en.createAccountButton }));
    expect((await screen.findAllByText(en.birthDateFuture)).length).toBeGreaterThan(0);
    expect(signUp).not.toHaveBeenCalled();
  });

  async function expectRefused(date: string, message: string) {
    render(<AuthForm mode="signup" />);
    await fillDetails();
    await replaceBirth(date);
    await userEvent.click(screen.getByRole("button", { name: en.createAccountButton }));
    expect((await screen.findAllByText(message)).length).toBeGreaterThan(0);
    expect(signUp).not.toHaveBeenCalled();
  }

  it("refuses a half-typed birth date", () => expectRefused("15/03/201", en.birthDateInvalid));
  it("refuses 29 February in a non-leap year", () => expectRefused("29/02/2011", en.birthDateInvalid));
  it("refuses a birth date in 1899", () => expectRefused("15/03/1899", en.birthDateTooOld));

  it("does not keep an earlier valid date once the typed text becomes unreadable", async () => {
    render(<AuthForm mode="signup" />);
    await fillDetails();
    await replaceBirth("30/02/2010");
    await userEvent.click(screen.getByRole("button", { name: en.createAccountButton }));
    expect(signUp).not.toHaveBeenCalled();
    expect(document.querySelector('input[name="birth_date"]')).toHaveValue("");
  });

  it("reads typed dates day-first: 03/04/2010 is 3 April", async () => {
    signUp.mockResolvedValue({ data: { session: null }, error: null });
    render(<AuthForm mode="signup" />);
    await fillDetails();
    await replaceBirth("03/04/2010");
    await userEvent.click(screen.getByRole("button", { name: en.createAccountButton }));
    expect(signUp.mock.calls[0][0].options.data.birth_date).toBe("2010-04-03");
  });

  it("shows every inline error at once for an empty sign-up, terms error beside no checkbox box", async () => {
    render(<AuthForm mode="signup" />);
    await userEvent.type(screen.getByLabelText(en.email), "a@b.co");
    await userEvent.type(screen.getByLabelText(en.password, { selector: "input" }), "correct-horse-1");
    await userEvent.click(screen.getByRole("button", { name: en.createAccountButton }));
    expect(await screen.findByText(en.nameRequired)).toBeInTheDocument();
    expect(screen.getByText(en.roleRequired)).toBeInTheDocument();
    const terms = screen.getByText(en.termsRequired);
    expect(terms.closest("[data-touch-target]")).toBeNull();
    expect(screen.getByRole("checkbox")).toHaveAttribute("aria-describedby", terms.id);
    expect(signUp).not.toHaveBeenCalled();
  });

  it("signs up with the details as user metadata the database trigger reads", async () => {
    signUp.mockResolvedValue({ data: { session: null }, error: null });
    render(<AuthForm mode="signup" />);
    await fillDetails();
    await userEvent.click(screen.getByRole("button", { name: en.createAccountButton }));
    expect(signUp).toHaveBeenCalledTimes(1);
    const arg = signUp.mock.calls[0][0];
    expect(arg.email).toBe("aina@school.edu");
    expect(arg.options.data).toEqual({
      display_name: "Aina Rahman",
      birth_date: "2010-03-15",
      role: "student",
      accept_terms: true,
      terms_version: TERMS_VERSION,
    });
    expect(await screen.findByText(en.checkYourEmail)).toBeInTheDocument();
  });

  it("sign-in shows none of the new fields", () => {
    render(<AuthForm mode="login" />);
    expect(screen.queryByLabelText(en.nameLabel)).toBeNull();
    expect(screen.queryByLabelText(en.birthDateLabel)).toBeNull();
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });
});
