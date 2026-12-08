import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { BirthDateField, EmailField, NameField, PasswordField, RoleField, TermsField, UnderAgeNotice } from "./fields";

afterEach(cleanup);

describe("PasswordField", () => {
  it("toggles between hidden and shown", async () => {
    render(<PasswordField id="pw" name="password" label="Password" autoComplete="current-password" />);
    const input = screen.getByLabelText("Password", { selector: "input" });
    expect(input).toHaveAttribute("type", "password");
    const toggle = screen.getByRole("button", { name: "Show password" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(toggle);
    expect(input).toHaveAttribute("type", "text");
    expect(toggle).toHaveAccessibleName("Show password");
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(toggle);
    expect(input).toHaveAttribute("type", "password");
  });

  it("describes the password rule and ticks it once met", async () => {
    render(
      <PasswordField id="pw" name="password" label="Password" autoComplete="new-password" minLength={8} hint="At least 8 characters" />,
    );
    const input = screen.getByLabelText("Password", { selector: "input" });
    expect(input).toHaveAccessibleDescription("At least 8 characters");
    const field = input.closest(".astryx-text-input");
    expect(field).not.toHaveAttribute("data-status");
    await userEvent.type(input, "short");
    expect(field).not.toHaveAttribute("data-status");
    await userEvent.type(input, "er-pass");
    expect(field).toHaveAttribute("data-status", "success");
    expect(input).toHaveAccessibleDescription("At least 8 characters");
  });

  it("keeps the 8-character rule as a native minlength and the field name for the form", () => {
    render(<PasswordField id="pw" name="password" label="Password" autoComplete="new-password" minLength={8} />);
    const input = screen.getByLabelText("Password", { selector: "input" });
    expect(input).toHaveAttribute("minlength", "8");
    expect(input).toHaveAttribute("name", "password");
    expect(input).toBeRequired();
  });

  it("gives the show/hide control the 44px touch size", () => {
    render(<PasswordField id="pw" name="password" label="Password" autoComplete="current-password" />);
    expect(screen.getByRole("button", { name: "Show password" })).toHaveClass("icon44");
  });

  it("shows no hint unless asked", () => {
    render(<PasswordField id="pw" name="password" label="Password" autoComplete="current-password" />);
    expect(screen.getByLabelText("Password", { selector: "input" })).not.toHaveAttribute("aria-describedby");
  });
});

describe("EmailField", () => {
  it("is an Astryx email input found by its label, named email", () => {
    render(<EmailField />);
    const input = screen.getByLabelText("Email");
    expect(input).toHaveAttribute("type", "email");
    expect(input).toHaveAttribute("name", "email");
    expect(input).toHaveAttribute("autocomplete", "email");
    expect(input).toBeRequired();
    expect(input.closest(".astryx-text-input")).not.toBeNull();
  });
});

describe("sign-up detail fields in a plain form", () => {
  it("post display_name, birth_date, role and accept_terms as FormData", async () => {
    let data: FormData | undefined;
    const { container } = render(
      <form onSubmit={(e) => { e.preventDefault(); data = new FormData(e.currentTarget); }}>
        <NameField defaultValue="Aina" />
        <BirthDateField value="2010-03-15" onChange={() => {}} />
        <RoleField value="parent" onChange={() => {}} />
        <TermsField checked onChange={() => {}} />
        <button type="submit">go</button>
      </form>,
    );
    await userEvent.click(screen.getByRole("button", { name: "go" }));
    expect(data?.get("display_name")).toBe("Aina");
    expect(data?.get("birth_date")).toBe("2010-03-15");
    expect(data?.get("role")).toBe("parent");
    expect(data?.get("accept_terms")).toBe("on");
    expect(container.querySelector('input[name="display_name"]')).toHaveAttribute("maxlength", "80");
  });

  it("report changes and show their error text", async () => {
    const roles: string[] = [];
    render(
      <>
        <RoleField value="" onChange={(r) => roles.push(r)} error="Pick one" />
        <TermsField checked={false} onChange={() => {}} error="Agree first" />
      </>,
    );
    await userEvent.click(screen.getByRole("radio", { name: "Teacher" }));
    expect(roles).toEqual(["teacher"]);
    expect(screen.getByText("Pick one")).toBeInTheDocument();
    expect(screen.getAllByText("Agree first").length).toBeGreaterThan(0);
  });

  it("UnderAgeNotice links to the privacy page", () => {
    render(<UnderAgeNotice />);
    expect(screen.getByRole("link", { name: "How we use your information" })).toHaveAttribute("href", "/privacy");
  });
});
